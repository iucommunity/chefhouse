/**
 * Firebase Cloud Functions for ChefHouse
 * Authentication functions: register, magic link, email verification
 * Chef Profile functions: create, update, get, publish
 */

import {setGlobalOptions} from "firebase-functions/v2";
import {onCall, HttpsError} from "firebase-functions/v2/https";
import {onRequest} from "firebase-functions/v2/https";
import {onSchedule} from "firebase-functions/v2/scheduler";
import * as logger from "firebase-functions/logger";
import * as admin from "firebase-admin";
import Stripe from "stripe";
import emailService from "./services/emailService";

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const auth = admin.auth();

// Lazy initialization of Stripe (only when needed)
let stripeInstance: Stripe | null = null;
function getStripe(): Stripe {
  if (!stripeInstance) {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      throw new Error("STRIPE_SECRET_KEY environment variable is not set");
    }
    stripeInstance = new Stripe(secretKey, {
      apiVersion: "2025-02-24.acacia",
    });
  }
  return stripeInstance;
}

// Platform fee percentage (e.g., 10% = 0.10)
const PLATFORM_FEE_PERCENTAGE = 0.10;

// Payout configuration
const MINIMUM_PAYOUT_THRESHOLD = 50; // Minimum $50 to process payout
const PAYOUT_DELAY_HOURS = 48; // Payout 48 hours after session completion

// Set global options for all functions
setGlobalOptions({
  maxInstances: 10,
  region: "us-central1",
});

// Types
interface UserData {
  email: string;
  emailVerified: boolean;
  role: "chef" | "fan" | "restaurant_admin" | "admin";
  status: "active" | "suspended" | "deleted";
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
  lastLoginAt?: admin.firestore.Timestamp;
  authProvider: "email" | "google" | "apple";
  onboardingCompleted: boolean;
  emailVerificationToken?: string;
  magicLinkToken?: string;
  magicLinkExpires?: admin.firestore.Timestamp;
}

interface SessionData {
  chefId: string;
  status: "draft" | "published" | "completed" | "canceled";
  // Identity
  title: string;
  purposeStatement: string;
  category: "dinner" | "workshop" | "tasting" | "pop-up" | "other";
  skillLevel: "beginner" | "intermediate" | "advanced" | "all";
  // Time & Space
  startDate: admin.firestore.Timestamp;
  duration: number; // in minutes
  locationType: "restaurant" | "private_venue" | "outdoor" | "chef_provided";
  address?: {
    street?: string;
    city: string;
    state?: string;
    country: string;
    zipCode?: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
  };
  // Venue Association (infrastructure, not user)
  venueId?: string; // Optional venue ID if session is hosted at a venue
  venueSnapshot?: { // Snapshot of venue data at session creation (for historical integrity)
    name: string;
    city: string;
    capacity: number;
    amenities?: string[];
  };
  venueShare?: number; // Percentage of revenue after platform fee (0-100), overrides venue default
  // Capacity
  maxGuests: number;
  minGuests?: number;
  isInviteOnly: boolean;
  // Pricing
  price: number;
  currency: string;
  isFree: boolean;
  // Narrative
  description: string;
  whatMakesItUnique: string;
  whatGuestsWillLearn: string;
  // Metadata
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
  publishedAt?: admin.firestore.Timestamp;
  imageUrl?: string;
}

interface ChefProfileData {
  userId: string;
  fullName: string;
  status: "draft" | "published" | "suspended";
  // Identity
  chefTitle: string | null;
  primaryLocation: {
    city: string;
    country: string;
  } | null;
  // Expertise
  sessionLevel: "0-2" | "3-5" | "6-10" | "10+" | null;
  cuisineFocus: string[];
  signatureTechniques: string[];
  // Philosophy
  cookingValues: string | null;
  ingredientPhilosophy: string | null;
  sustainabilityStance: string | null;
  // Credibility
  pastRestaurants: string[];
  certifications: string[];
  awards: string[];
  // Presence
  avatarUrl: string | null;
  coverImageUrl: string | null;
  introStatement: string | null;
  // Metadata
  verified: boolean;
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
  // Stripe Connect
  stripeConnectAccountId?: string;
  stripeConnectAccountStatus?: "pending" | "active" | "restricted";
  stripeConnectChargesEnabled?: boolean;
  stripeConnectPayoutsEnabled?: boolean;
}

interface FanProfileData {
  userId: string;
  // Identity
  displayName: string;
  photoURL?: string;
  location?: {
    city: string;
    country?: string;
  };
  joinedDate: admin.firestore.Timestamp;
  // Food Preferences
  cuisineInterests: string[]; // e.g., ["Italian", "Japanese", "Mexican"]
  dietaryPreferences: string[]; // e.g., ["Vegetarian", "Gluten-Free", "Halal"]
  experienceTypeInterests: string[]; // e.g., ["Tasting", "Learning", "Social"]
  // Participation Context (Platform-managed)
  sessionsAttended: number;
  upcomingSessions: number;
  reviewsWritten: number;
  // Trust Signals (visible to chefs)
  attendanceCount: number; // Number of sessions actually attended (not just joined)
  reviewCompletionRate: number; // Percentage of attended sessions reviewed (0-100)
  // Optional Bio
  bio?: string; // Max 200 characters
  // Metadata
  profileCompleted: boolean; // Has user filled out all recommended fields
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
}

interface VenueData {
  // Identity
  name: string;
  type: "restaurant" | "private_venue" | "event_space" | "cooking_studio" | "other";
  // Location
  address: {
    street?: string;
    city: string;
    state?: string;
    country: string;
    zipCode?: string;
  };
  location?: {
    lat: number;
    lng: number;
  };
  // Capacity & Facilities
  capacity: number; // Maximum guests
  amenities: string[]; // e.g., ["kitchen", "wine cellar", "private room", "parking"]
  // Description
  description?: string;
  // Images
  images?: string[]; // Array of image URLs
  // Status (admin-controlled)
  status: "approved" | "suspended"; // Only approved venues can be used in sessions
  // Revenue Split (default, can be overridden per session)
  defaultVenueShare?: number; // Percentage (0-100), e.g., 15 = 15% of revenue after platform fee
  // Metadata
  createdAt: admin.firestore.Timestamp;
  createdBy?: string; // Admin user ID who created (optional, for audit)
  updatedAt: admin.firestore.Timestamp;
}

// Connection Types
interface ConnectionData {
  fromUserId: string;
  toUserId: string;
  fromRole: "chef" | "fan";
  toRole: "chef" | "fan";
  connectionType: "fan_connection" | "fan_chef" | "chef_connection";
  status: "requested" | "accepted" | "blocked";
  createdAt: admin.firestore.Timestamp;
  acceptedAt?: admin.firestore.Timestamp;
  blockedAt?: admin.firestore.Timestamp;
}

// Chat Types
interface ChatData {
  participants: string[]; // [userId1, userId2] sorted
  connectionId: string;
  lastMessage?: {
    text: string;
    senderId: string;
    createdAt: admin.firestore.Timestamp;
  };
  updatedAt: admin.firestore.Timestamp;
  createdAt: admin.firestore.Timestamp;
  typing?: {
    [userId: string]: admin.firestore.Timestamp; // Track who is typing and when
  };
}

interface MessageData {
  senderId: string;
  text: string;
  createdAt: admin.firestore.Timestamp;
  readBy: string[]; // Array of user IDs who have read this message
}

// Register user (creates Firebase Auth user + Firestore user doc)
export const register = onCall(async (request) => {
  try {
    const {email, name, role = "fan", cookingLocation, yearsSession, purpose} =
      request.data;

    if (!email || !name) {
      throw new HttpsError("invalid-argument", "Email and name are required");
    }

    // Check if user already exists in Firestore
    const usersRef = db.collection("users");
    const existingUserQuery = await usersRef
      .where("email", "==", email.toLowerCase())
      .limit(1)
      .get();

    if (!existingUserQuery.empty) {
      throw new HttpsError(
        "already-exists",
        "User already exists. Please sign in instead."
      );
    }

    // Create Firebase Auth user (temporary, will be verified via email)
    const userRecord = await auth.createUser({
      email: email.toLowerCase(),
      emailVerified: false,
      disabled: false,
    });

    // Generate verification token
    const verificationToken = db.collection("_").doc().id;

    // Create user document in Firestore
    const now = admin.firestore.Timestamp.now();
    const userData: UserData = {
      email: email.toLowerCase(),
      emailVerified: false,
      role: role === "chef" ? "chef" : "fan",
      status: "active",
      createdAt: now,
      updatedAt: now,
      authProvider: "email",
      onboardingCompleted: false,
      emailVerificationToken: verificationToken,
    };

    await db.collection("users").doc(userRecord.uid).set(userData);

    // Create profile based on role
    if (role === "chef") {
      await db.collection("chefProfiles").doc(userRecord.uid).set({
        userId: userRecord.uid,
        fullName: name,
        // Profile state: draft (invisible, editable) → published (discoverable) → suspended
        status: "draft",
        // Identity
        chefTitle: null,
        primaryLocation: cookingLocation
          ? {
              city: cookingLocation,
              country: "",
            }
          : null,
        // Expertise
        sessionLevel: yearsSession || null,
        cuisineFocus: [],
        signatureTechniques: [],
        // Philosophy
        cookingValues: null,
        ingredientPhilosophy: null,
        sustainabilityStance: null,
        // Credibility
        pastRestaurants: [],
        certifications: [],
        awards: [],
        // Presence
        avatarUrl: null,
        coverImageUrl: null,
        introStatement: null,
        // Metadata
        verified: false,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      await db.collection("fanProfiles").doc(userRecord.uid).set({
        userId: userRecord.uid,
        fullName: name,
        preferences: purpose ? [purpose] : [],
        createdAt: now,
        updatedAt: now,
      });
    }

    // Send verification email
    await emailService.sendVerificationEmail(email, verificationToken, userRecord.uid);

    logger.info(`User registered: ${userRecord.uid}`, {email, role});

    return {
      message: "Verification email sent",
      email: userData.email,
      role: userData.role,
    };
  } catch (error: any) {
    logger.error("Registration error", {
      message: error.message,
      stack: error.stack,
      code: error.code,
    });
    if (error instanceof HttpsError) {
      throw error;
    }
    // Log full error details for debugging
    console.error("Full error:", error);
    throw new HttpsError(
      "internal",
      error.message || "Registration failed"
    );
  }
});

// Send magic link
export const sendMagicLinkEmail = onCall(async (request) => {
  try {
    const {email} = request.data;

    if (!email) {
      throw new HttpsError("invalid-argument", "Email is required");
    }

    const usersRef = db.collection("users");
    const userQuery = await usersRef
      .where("email", "==", email.toLowerCase())
      .limit(1)
      .get();

    if (userQuery.empty) {
      // Don't reveal if user exists for security
      return {
        message: "If an account exists, a login link has been sent",
        email,
      };
    }

    const userDoc = userQuery.docs[0];

    // Generate magic link token
    const magicLinkToken = db.collection("_").doc().id;
    const magicLinkExpires = admin.firestore.Timestamp.fromMillis(
      Date.now() + 15 * 60 * 1000
    ); // 15 minutes

    await userDoc.ref.update({
      magicLinkToken,
      magicLinkExpires,
      updatedAt: admin.firestore.Timestamp.now(),
    });

    // Send magic link email
    await emailService.sendMagicLink(email, magicLinkToken, userDoc.id);

    logger.info(`Magic link sent to: ${email}`);

    return {
      message: "Login link sent to your email",
      email,
    };
  } catch (error: any) {
    logger.error("Magic link error", {
      message: error.message,
      stack: error.stack,
      code: error.code,
    });
    if (error instanceof HttpsError) {
      throw error;
    }
    // Log full error details for debugging
    console.error("Full error:", error);
    throw new HttpsError(
      "internal",
      error.message || "Failed to send magic link"
    );
  }
});

// Verify magic link token
export const verifyMagicLink = onCall(async (request) => {
  try {
    const {token} = request.data;

    if (!token) {
      throw new HttpsError("invalid-argument", "Token is required");
    }

    const usersRef = db.collection("users");
    const userQuery = await usersRef
      .where("magicLinkToken", "==", token)
      .where("magicLinkExpires", ">", admin.firestore.Timestamp.now())
      .limit(1)
      .get();

    if (userQuery.empty) {
      throw new HttpsError("unauthenticated", "Invalid or expired link");
    }

    const userDoc = userQuery.docs[0];
    const userData = userDoc.data() as UserData;

    // Clear magic link token
    await userDoc.ref.update({
      magicLinkToken: admin.firestore.FieldValue.delete(),
      magicLinkExpires: admin.firestore.FieldValue.delete(),
      lastLoginAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
    });

    // Create custom token for Firebase Auth
    const customToken = await auth.createCustomToken(userDoc.id);

    logger.info(`Magic link verified for user: ${userDoc.id}`);

    return {
      customToken,
      userId: userDoc.id,
      email: userData.email,
      role: userData.role,
      emailVerified: userData.emailVerified,
    };
  } catch (error: any) {
    logger.error("Magic link verification error", {
      message: error.message,
      stack: error.stack,
      code: error.code,
    });
    if (error instanceof HttpsError) {
      throw error;
    }
    // Check if it's an index error
    if (error.code === 9 || error.message?.includes("index")) {
      throw new HttpsError(
        "failed-precondition",
        "Database index is still building. Please try again in a few minutes."
      );
    }
    // Log full error details for debugging
    console.error("Full error:", error);
    throw new HttpsError("internal", error.message || "Verification failed");
  }
});

// Verify email token
export const verifyEmail = onCall(async (request) => {
  try {
    const {token} = request.data;

    if (!token) {
      throw new HttpsError("invalid-argument", "Token is required");
    }

    const usersRef = db.collection("users");
    const userQuery = await usersRef
      .where("emailVerificationToken", "==", token)
      .limit(1)
      .get();

    if (userQuery.empty) {
      throw new HttpsError("unauthenticated", "Invalid verification token");
    }

    const userDoc = userQuery.docs[0];
    const userData = userDoc.data() as UserData;

    // Mark email as verified
    await userDoc.ref.update({
      emailVerified: true,
      emailVerificationToken: admin.firestore.FieldValue.delete(),
      lastLoginAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
    });

    // Also verify in Firebase Auth
    await auth.updateUser(userDoc.id, {
      emailVerified: true,
    });

    // Create custom token for Firebase Auth
    const customToken = await auth.createCustomToken(userDoc.id);

    logger.info(`Email verified for user: ${userDoc.id}`);

    return {
      customToken,
      userId: userDoc.id,
      email: userData.email,
      role: userData.role,
      emailVerified: true,
    };
  } catch (error: any) {
    logger.error("Email verification error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Verification failed");
  }
});

// Resend verification email
export const resendVerification = onCall(async (request) => {
  try {
    const {email} = request.data;

    if (!email) {
      throw new HttpsError("invalid-argument", "Email is required");
    }

    const usersRef = db.collection("users");
    const userQuery = await usersRef
      .where("email", "==", email.toLowerCase())
      .limit(1)
      .get();

    if (userQuery.empty) {
      throw new HttpsError("not-found", "User not found");
    }

    const userDoc = userQuery.docs[0];
    const userData = userDoc.data() as UserData;

    if (userData.emailVerified) {
      return {message: "Email already verified"};
    }

    // Generate new verification token
    const verificationToken = db.collection("_").doc().id;

    await userDoc.ref.update({
      emailVerificationToken: verificationToken,
      updatedAt: admin.firestore.Timestamp.now(),
    });

    // Send verification email
    await emailService.sendVerificationEmail(email, verificationToken, userDoc.id);

    logger.info(`Verification email resent to: ${email}`);

    return {message: "Verification email sent"};
  } catch (error: any) {
    logger.error("Resend verification error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError(
      "internal",
      error.message || "Failed to resend verification"
    );
  }
});

// ==================== CHEF PROFILE FUNCTIONS ====================

// Get chef profile (public or own)
export const getChefProfile = onCall(async (request) => {
  try {
    const {chefId} = request.data;
    const callerId = request.auth?.uid;

    if (!chefId) {
      throw new HttpsError("invalid-argument", "Chef ID is required");
    }

    const profileRef = db.collection("chefProfiles").doc(chefId);
    const profileDoc = await profileRef.get();

    if (!profileDoc.exists) {
      throw new HttpsError("not-found", "Chef profile not found");
    }

    const profileData = profileDoc.data() as ChefProfileData;

    // If viewing own profile, return all data (including draft)
    // If viewing others, only return published profiles
    if (callerId === chefId) {
      return {
        ...profileData,
        id: profileDoc.id,
      };
    }

    // Only return published profiles for others
    if (profileData.status !== "published") {
      throw new HttpsError("not-found", "Chef profile not found");
    }

    return {
      ...profileData,
      id: profileDoc.id,
    };
  } catch (error: any) {
    logger.error("Get chef profile error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get profile");
  }
});

// Update chef profile (only owner can update)
export const updateChefProfile = onCall(async (request) => {
  try {
    const userId = request.auth?.uid;
    const profileData = request.data;

    if (!userId) {
      throw new HttpsError("unauthenticated", "Authentication required");
    }

    // Verify user is a chef
    const userDoc = await db.collection("users").doc(userId).get();
    const userData = userDoc.data() as UserData;

    if (!userData || userData.role !== "chef") {
      throw new HttpsError("permission-denied", "Only chefs can update profiles");
    }

    // Get existing profile
    const profileRef = db.collection("chefProfiles").doc(userId);
    const profileDoc = await profileRef.get();

    if (!profileDoc.exists) {
      throw new HttpsError("not-found", "Profile not found");
    }

    // Prepare update data (only allow updating specific fields)
    const updateData: Partial<ChefProfileData> = {
      updatedAt: admin.firestore.Timestamp.now(),
    };

    // Identity - allow null values for drafts
    if (profileData.fullName !== undefined) updateData.fullName = profileData.fullName || null;
    if (profileData.chefTitle !== undefined) updateData.chefTitle = profileData.chefTitle || null;
    if (profileData.primaryLocation !== undefined) {
      updateData.primaryLocation = profileData.primaryLocation || null;
    }

    // Expertise
    if (profileData.sessionLevel !== undefined) updateData.sessionLevel = profileData.sessionLevel || null;
    if (profileData.cuisineFocus !== undefined) updateData.cuisineFocus = profileData.cuisineFocus || [];
    if (profileData.signatureTechniques !== undefined) updateData.signatureTechniques = profileData.signatureTechniques || [];

    // Philosophy - allow null values for drafts
    if (profileData.cookingValues !== undefined) updateData.cookingValues = profileData.cookingValues || null;
    if (profileData.ingredientPhilosophy !== undefined) updateData.ingredientPhilosophy = profileData.ingredientPhilosophy || null;
    if (profileData.sustainabilityStance !== undefined) updateData.sustainabilityStance = profileData.sustainabilityStance || null;

    // Credibility
    if (profileData.pastRestaurants !== undefined) updateData.pastRestaurants = profileData.pastRestaurants || [];
    if (profileData.certifications !== undefined) updateData.certifications = profileData.certifications || [];
    if (profileData.awards !== undefined) updateData.awards = profileData.awards || [];

    // Presence - allow null values for drafts
    if (profileData.avatarUrl !== undefined) updateData.avatarUrl = profileData.avatarUrl || null;
    if (profileData.coverImageUrl !== undefined) updateData.coverImageUrl = profileData.coverImageUrl || null;
    if (profileData.introStatement !== undefined) updateData.introStatement = profileData.introStatement || null;

    // Allow status to be set to draft (but not to published - use publishChefProfile for that)
    if (profileData.status !== undefined && profileData.status === "draft") {
      updateData.status = "draft";
    }

    await profileRef.update(updateData);

    logger.info(`Chef profile updated: ${userId}`);

    return {message: "Profile updated successfully"};
  } catch (error: any) {
    logger.error("Update chef profile error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to update profile");
  }
});

// Publish chef profile (draft → published)
export const publishChefProfile = onCall(async (request) => {
  try {
    const userId = request.auth?.uid;

    if (!userId) {
      throw new HttpsError("unauthenticated", "Authentication required");
    }

    const profileRef = db.collection("chefProfiles").doc(userId);
    const profileDoc = await profileRef.get();

    if (!profileDoc.exists) {
      throw new HttpsError("not-found", "Profile not found");
    }

    const profileData = profileDoc.data() as ChefProfileData;

    // Validate required fields
    if (!profileData.fullName || !profileData.chefTitle || !profileData.introStatement) {
      throw new HttpsError(
        "failed-precondition",
        "Profile must have name, title, and intro statement to publish"
      );
    }

    // Allow publishing if status is draft, published (for republishing), or if status doesn't exist (new profiles)
    const currentStatus = profileData.status || "draft";
    if (currentStatus !== "draft" && currentStatus !== "published") {
      throw new HttpsError(
        "failed-precondition",
        `Only draft or published profiles can be republished. Current status: ${currentStatus}`
      );
    }

    await profileRef.update({
      status: "published",
      updatedAt: admin.firestore.Timestamp.now(),
    });

    logger.info(`Chef profile published: ${userId}`);

    return {message: "Profile published successfully"};
  } catch (error: any) {
    logger.error("Publish chef profile error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to publish profile");
  }
});

// Check if chef profile is complete (for blocking sessions)
export const checkChefProfileComplete = onCall(async (request) => {
  try {
    const userId = request.auth?.uid;

    if (!userId) {
      throw new HttpsError("unauthenticated", "Authentication required");
    }

    const profileRef = db.collection("chefProfiles").doc(userId);
    const profileDoc = await profileRef.get();

    if (!profileDoc.exists) {
      return {complete: false, published: false, reason: "Profile not found"};
    }

    const profileData = profileDoc.data() as ChefProfileData;

    const isPublished = profileData.status === "published";
    const hasRequiredFields =
      !!profileData.fullName &&
      !!profileData.chefTitle &&
      !!profileData.introStatement;

    return {
      complete: isPublished && hasRequiredFields,
      published: isPublished,
      hasRequiredFields,
    };
  } catch (error: any) {
    logger.error("Check profile complete error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to check profile");
  }
});

// ============================================================================
// FAN PROFILE FUNCTIONS
// ============================================================================

/**
 * Create fan profile (called automatically after registration or manually)
 */
export const createFanProfile = onCall(async (request) => {
  try {
    const userId = request.auth?.uid;
    const {displayName, location, cuisineInterests, dietaryPreferences, experienceTypeInterests, bio, photoURL} = request.data;

    if (!userId) {
      throw new HttpsError("unauthenticated", "Authentication required");
    }

    // Verify user is a fan
    const userDoc = await db.collection("users").doc(userId).get();
    const userData = userDoc.data() as UserData;

    if (!userData || userData.role !== "fan") {
      throw new HttpsError("permission-denied", "Only fans can create fan profiles");
    }

    // Check if profile already exists
    const profileRef = db.collection("fanProfiles").doc(userId);
    const existingProfile = await profileRef.get();

    if (existingProfile.exists) {
      throw new HttpsError("already-exists", "Fan profile already exists");
    }

    // Create new fan profile (only include bio if it has a value)
    const newProfile: any = {
      userId,
      displayName: displayName || userData.email.split("@")[0],
      photoURL: photoURL || null,
      location: location || null,
      cuisineInterests: cuisineInterests || [],
      dietaryPreferences: dietaryPreferences || [],
      experienceTypeInterests: experienceTypeInterests || [],
      sessionsAttended: 0,
      upcomingSessions: 0,
      reviewsWritten: 0,
      attendanceCount: 0,
      reviewCompletionRate: 0,
      profileCompleted: false,
    };

    // Only add bio if it's not empty
    if (bio && bio.trim()) {
      newProfile.bio = bio.substring(0, 200);
    }

    await profileRef.set({
      ...newProfile,
      joinedDate: admin.firestore.Timestamp.now(),
      createdAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
    });

    logger.info(`Fan profile created: ${userId}`);

    return {
      message: "Fan profile created successfully",
      profileId: userId,
    };
  } catch (error: any) {
    logger.error("Create fan profile error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to create fan profile");
  }
});

/**
 * Update fan profile
 */
export const updateFanProfile = onCall(async (request) => {
  try {
    const userId = request.auth?.uid;
    const profileData = request.data;

    if (!userId) {
      throw new HttpsError("unauthenticated", "Authentication required");
    }

    // Verify user is a fan
    const userDoc = await db.collection("users").doc(userId).get();
    const userData = userDoc.data() as UserData;

    if (!userData || userData.role !== "fan") {
      throw new HttpsError("permission-denied", "Only fans can update fan profiles");
    }

    // Get existing profile
    const profileRef = db.collection("fanProfiles").doc(userId);
    const profileDoc = await profileRef.get();

    if (!profileDoc.exists) {
      throw new HttpsError("not-found", "Fan profile not found");
    }

    // Prepare update data (only allow updating specific fields)
    const updateData: Partial<FanProfileData> = {
      updatedAt: admin.firestore.Timestamp.now(),
    };

    // Identity
    if (profileData.displayName !== undefined) updateData.displayName = profileData.displayName;
    if (profileData.photoURL !== undefined) updateData.photoURL = profileData.photoURL || null;
    if (profileData.location !== undefined) updateData.location = profileData.location || null;

    // Food Preferences
    if (profileData.cuisineInterests !== undefined) updateData.cuisineInterests = profileData.cuisineInterests || [];
    if (profileData.dietaryPreferences !== undefined) updateData.dietaryPreferences = profileData.dietaryPreferences || [];
    if (profileData.experienceTypeInterests !== undefined) updateData.experienceTypeInterests = profileData.experienceTypeInterests || [];

    // Bio (max 200 chars) - only include if it has a value, delete if empty
    if (profileData.bio !== undefined) {
      if (profileData.bio && profileData.bio.trim()) {
        updateData.bio = profileData.bio.substring(0, 200);
      } else {
        // Delete the bio field if it's empty
        (updateData as any).bio = admin.firestore.FieldValue.delete();
      }
    }

    // Check if profile is now complete
    const existingData = profileDoc.data() as FanProfileData;
    const updatedData = { ...existingData, ...updateData };
    const isComplete = !!(
      updatedData.displayName &&
      updatedData.location?.city &&
      updatedData.cuisineInterests?.length > 0 &&
      updatedData.experienceTypeInterests?.length > 0
    );
    updateData.profileCompleted = isComplete;

    await profileRef.update(updateData);

    logger.info(`Fan profile updated: ${userId}`);

    return {
      message: "Profile updated successfully",
      profileCompleted: isComplete,
    };
  } catch (error: any) {
    logger.error("Update fan profile error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to update profile");
  }
});

/**
 * Get fan profile
 */
export const getFanProfile = onCall(async (request) => {
  try {
    const {fanId} = request.data;
    const callerId = request.auth?.uid;

    if (!fanId) {
      throw new HttpsError("invalid-argument", "Fan ID is required");
    }

    const profileRef = db.collection("fanProfiles").doc(fanId);
    const profileDoc = await profileRef.get();

    if (!profileDoc.exists) {
      throw new HttpsError("not-found", "Fan profile not found");
    }

    const profileData = profileDoc.data() as FanProfileData;

    // If viewing own profile, return all data
    if (callerId === fanId) {
      return {
        ...profileData,
        id: profileDoc.id,
      };
    }

    // For others (chefs viewing attendees), return limited data
    return {
      id: profileDoc.id,
      userId: profileData.userId,
      displayName: profileData.displayName,
      photoURL: profileData.photoURL,
      location: profileData.location,
      cuisineInterests: profileData.cuisineInterests,
      dietaryPreferences: profileData.dietaryPreferences,
      experienceTypeInterests: profileData.experienceTypeInterests,
      bio: profileData.bio,
      // Trust signals
      attendanceCount: profileData.attendanceCount,
      reviewCompletionRate: profileData.reviewCompletionRate,
      joinedDate: profileData.joinedDate,
    };
  } catch (error: any) {
    logger.error("Get fan profile error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get fan profile");
  }
});

/**
 * Check if fan profile exists and is complete
 */
export const checkFanProfileComplete = onCall(async (request) => {
  try {
    const userId = request.auth?.uid;

    if (!userId) {
      throw new HttpsError("unauthenticated", "Authentication required");
    }

    const profileRef = db.collection("fanProfiles").doc(userId);
    const profileDoc = await profileRef.get();

    if (!profileDoc.exists) {
      return {exists: false, complete: false, reason: "Profile not found"};
    }

    const profileData = profileDoc.data() as FanProfileData;

    return {
      exists: true,
      complete: profileData.profileCompleted,
      fields: {
        displayName: !!profileData.displayName,
        location: !!profileData.location?.city,
        cuisineInterests: profileData.cuisineInterests?.length > 0,
        experienceTypeInterests: profileData.experienceTypeInterests?.length > 0,
      },
    };
  } catch (error: any) {
    logger.error("Check fan profile complete error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to check profile");
  }
});

// ============================================================================
// VENUE FUNCTIONS
// ============================================================================

/**
 * Create a new venue (Admin only - venues are infrastructure, not users)
 */
export const createVenue = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    await requireAdmin(auth.uid);

    const data = request.data as Partial<VenueData>;
    if (!data.name || !data.address?.city || !data.address?.country) {
      throw new HttpsError("invalid-argument", "Venue name, address (city, country) are required");
    }

    // Explicitly remove location from data - UI doesn't have location field
    delete (data as any).location;

    const now = admin.firestore.Timestamp.now();
    const venueId = db.collection("venues").doc().id;

    // Build address object, only including defined fields
    const address: any = {
      city: data.address.city,
      country: data.address.country,
    };
    if (data.address.street) address.street = data.address.street;
    if (data.address.state) address.state = data.address.state;
    if (data.address.zipCode) address.zipCode = data.address.zipCode;

    // Build venue data object - DO NOT include location at all since UI doesn't have it
    const venueData: any = {
      name: data.name,
      type: data.type || "restaurant",
      address,
      capacity: data.capacity || 20,
      amenities: data.amenities || [],
      status: "approved", // Admin-created venues are approved by default
      defaultVenueShare: data.defaultVenueShare || 15, // Default 15% of revenue after platform fee
      createdAt: now,
      createdBy: auth.uid,
      updatedAt: now,
    };

    // DO NOT add location - it's not in the UI form
    // Location can be added later via update if needed
    // Only add description if it's a non-empty string
    if (data.description && typeof data.description === 'string' && data.description.trim().length > 0) {
      venueData.description = data.description.trim();
    }
    // Only add images if array exists and has items
    if (data.images && Array.isArray(data.images) && data.images.length > 0) {
      venueData.images = data.images.filter((img: any) => img && typeof img === 'string');
    }

    // Final safety check: remove any undefined values that might have slipped through
    const finalVenueData: any = {};
    Object.keys(venueData).forEach((key) => {
      // NEVER include location - UI doesn't have location field
      if (key === 'location') {
        return; // Skip location completely
      }
      
      const value = venueData[key];
      if (value !== undefined && value !== null) {
        // Handle nested objects (like address)
        if (typeof value === 'object' && !Array.isArray(value) && !(value instanceof admin.firestore.Timestamp)) {
          const cleanNested: any = {};
          Object.keys(value).forEach((nestedKey) => {
            const nestedValue = value[nestedKey];
            if (nestedValue !== undefined && nestedValue !== null) {
              cleanNested[nestedKey] = nestedValue;
            }
          });
          if (Object.keys(cleanNested).length > 0) {
            finalVenueData[key] = cleanNested;
          }
        } else {
          finalVenueData[key] = value;
        }
      }
    });

    // Final safety: explicitly remove location if it somehow got in
    delete finalVenueData.location;

    await db.collection("venues").doc(venueId).set(finalVenueData);

    return {
      success: true,
      venueId,
      message: "Venue created successfully",
    };
  } catch (error: any) {
    logger.error("Create venue error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to create venue");
  }
});

/**
 * Update venue (Admin only)
 */
export const updateVenue = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    await requireAdmin(auth.uid);

    const {venueId, ...updateData} = request.data as {venueId: string} & Partial<VenueData>;
    if (!venueId) {
      throw new HttpsError("invalid-argument", "Venue ID is required");
    }

    // Verify venue exists
    const venueDoc = await db.collection("venues").doc(venueId).get();
    if (!venueDoc.exists) {
      throw new HttpsError("not-found", "Venue not found");
    }

    // Don't allow updating status directly (use suspendVenue)
    const {status, ...allowedUpdates} = updateData;

    // Remove undefined values from allowedUpdates
    const cleanUpdates: any = {};
    Object.keys(allowedUpdates).forEach((key) => {
      const value = (allowedUpdates as any)[key];
      if (value !== undefined) {
        // Handle nested address object
        if (key === 'address' && typeof value === 'object') {
          const cleanAddress: any = {};
          Object.keys(value).forEach((addrKey) => {
            if (value[addrKey] !== undefined) {
              cleanAddress[addrKey] = value[addrKey];
            }
          });
          if (Object.keys(cleanAddress).length > 0) {
            cleanUpdates.address = cleanAddress;
          }
        } else {
          cleanUpdates[key] = value;
        }
      }
    });

    cleanUpdates.updatedAt = admin.firestore.FieldValue.serverTimestamp();

    await venueDoc.ref.update(cleanUpdates);

    return {
      success: true,
      message: "Venue updated successfully",
    };
  } catch (error: any) {
    logger.error("Update venue error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to update venue");
  }
});

/**
 * Get venue by ID (Public - approved venues only)
 */
export const getVenue = onCall(async (request) => {
  try {
    const {venueId} = request.data as {venueId: string};
    if (!venueId) {
      throw new HttpsError("invalid-argument", "Venue ID is required");
    }

    const venueDoc = await db.collection("venues").doc(venueId).get();
    if (!venueDoc.exists) {
      throw new HttpsError("not-found", "Venue not found");
    }

    const venueData = venueDoc.data() as VenueData;
    
    // Only show approved venues
    if (venueData.status !== "approved") {
      throw new HttpsError("permission-denied", "Venue not available");
    }

    // Build response object, excluding undefined location
    const response: any = {
      id: venueDoc.id,
      name: venueData.name,
      type: venueData.type,
      address: venueData.address,
      capacity: venueData.capacity,
      amenities: venueData.amenities || [],
      status: venueData.status,
    };
    
    // Only include optional fields if they exist
    if (venueData.description) {
      response.description = venueData.description;
    }
    if (venueData.images && venueData.images.length > 0) {
      response.images = venueData.images;
    }
    if (venueData.location && venueData.location.lat && venueData.location.lng) {
      response.location = venueData.location;
    }
    if (venueData.defaultVenueShare) {
      response.defaultVenueShare = venueData.defaultVenueShare;
    }
    
    response.createdAt = venueData.createdAt?.seconds ? {seconds: venueData.createdAt.seconds, nanoseconds: venueData.createdAt.nanoseconds} : venueData.createdAt;
    response.updatedAt = venueData.updatedAt?.seconds ? {seconds: venueData.updatedAt.seconds, nanoseconds: venueData.updatedAt.nanoseconds} : venueData.updatedAt;
    
    return response;
  } catch (error: any) {
    logger.error("Get venue error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get venue");
  }
});

/**
 * Get all approved venues (for session creation dropdown and public browsing)
 */
export const getVenues = onCall(async (request) => {
  try {
    const {city, country} = request.data as {city?: string; country?: string};

    let query = db.collection("venues").where("status", "==", "approved");

    // Optional location filtering
    if (city) {
      query = query.where("address.city", "==", city);
    }
    if (country) {
      query = query.where("address.country", "==", country);
    }

    const venuesSnapshot = await query.get();
    const venues = venuesSnapshot.docs.map((doc) => {
      const data = doc.data() as VenueData;
      const venue: any = {
        id: doc.id,
        name: data.name,
        type: data.type,
        address: data.address,
        capacity: data.capacity,
        amenities: data.amenities || [],
        status: data.status, // Include status
      };
      // Only include optional fields if they exist
      if (data.description) {
        venue.description = data.description;
      }
      if (data.images && data.images.length > 0) {
        venue.images = data.images;
      }
      if (data.location && data.location.lat && data.location.lng) {
        venue.location = data.location;
      }
      if (data.defaultVenueShare) {
        venue.defaultVenueShare = data.defaultVenueShare;
      }
      return venue;
    });

    return venues;
  } catch (error: any) {
    logger.error("Get venues error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get venues");
  }
});

/**
 * Suspend venue (Admin only - removes from active use)
 */
export const suspendVenue = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // TODO: Add admin check in production

    const {venueId} = request.data as {venueId: string};
    if (!venueId) {
      throw new HttpsError("invalid-argument", "Venue ID is required");
    }

    const venueDoc = await db.collection("venues").doc(venueId).get();
    if (!venueDoc.exists) {
      throw new HttpsError("not-found", "Venue not found");
    }

    await venueDoc.ref.update({
      status: "suspended",
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      success: true,
      message: "Venue suspended",
    };
  } catch (error: any) {
    logger.error("Suspend venue error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to suspend venue");
  }
});

// ============================================================================
// ADMIN HELPER FUNCTIONS
// ============================================================================

/**
 * Check if user is admin
 */
async function isAdmin(userId: string): Promise<boolean> {
  try {
    const userDoc = await db.collection("users").doc(userId).get();
    if (!userDoc.exists) {
      return false;
    }
    const userData = userDoc.data() as UserData;
    return userData.role === "admin";
  } catch (error) {
    logger.error("Admin check error", error);
    return false;
  }
}

/**
 * Require admin role or throw error
 */
async function requireAdmin(userId: string): Promise<void> {
  const admin = await isAdmin(userId);
  if (!admin) {
    throw new HttpsError("permission-denied", "Admin access required");
  }
}

// ============================================================================
// SESSION FUNCTIONS
// ============================================================================

// Helper function to serialize Firestore Timestamps in session data
function serializeSessionData(data: any): any {
  const serialized: any = { ...data };
  
  // Convert startDate Timestamp
  if (serialized.startDate && serialized.startDate instanceof admin.firestore.Timestamp) {
    serialized.startDate = {
      seconds: serialized.startDate.seconds,
      nanoseconds: serialized.startDate.nanoseconds,
    };
  }
  
  // Convert other Timestamps
  const timestampFields = ['createdAt', 'updatedAt', 'publishedAt'];
  for (const field of timestampFields) {
    if (serialized[field] && serialized[field] instanceof admin.firestore.Timestamp) {
      serialized[field] = {
        seconds: serialized[field].seconds,
        nanoseconds: serialized[field].nanoseconds,
      };
    }
  }
  
  return serialized;
}

interface SessionData {
  chefId: string;
  status: "draft" | "published" | "completed" | "canceled";
  // Identity
  title: string;
  purposeStatement: string;
  category: "dinner" | "workshop" | "tasting" | "pop-up" | "other";
  skillLevel: "beginner" | "intermediate" | "advanced" | "all";
  // Time & Space
  startDate: admin.firestore.Timestamp;
  duration: number; // in minutes
  locationType: "restaurant" | "private_venue" | "outdoor" | "chef_provided";
  address?: {
    street?: string;
    city: string;
    state?: string;
    country: string;
    zipCode?: string;
    coordinates?: {
      lat: number;
      lng: number;
    };
  };
  // Venue Association (infrastructure, not user)
  venueId?: string; // Optional venue ID if session is hosted at a venue
  venueSnapshot?: { // Snapshot of venue data at session creation (for historical integrity)
    name: string;
    city: string;
    capacity: number;
    amenities?: string[];
  };
  venueShare?: number; // Percentage of revenue after platform fee (0-100), overrides venue default
  // Capacity
  maxGuests: number;
  minGuests?: number;
  isInviteOnly: boolean;
  // Pricing
  price: number;
  currency: string;
  isFree: boolean;
  // Narrative
  description: string;
  whatMakesItUnique: string;
  whatGuestsWillLearn: string;
  // Metadata
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
  publishedAt?: admin.firestore.Timestamp;
  imageUrl?: string;
}

/**
 * Create a new session (always starts as draft)
 */
export const createSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const data = request.data as Partial<SessionData>;
    if (!data.title || !data.purposeStatement || !data.category) {
      throw new HttpsError(
        "invalid-argument",
        "Title, purpose statement, and category are required"
      );
    }

    // Verify user is a chef with published profile
    const userDoc = await db.collection("users").doc(auth.uid).get();
    if (!userDoc.exists) {
      throw new HttpsError("not-found", "User not found");
    }

    const userData = userDoc.data() as UserData;
    if (userData.role !== "chef") {
      throw new HttpsError(
        "permission-denied",
        "Only chefs can create sessions"
      );
    }

    // Check if chef profile is published
    const profileQuery = await db
      .collection("chefProfiles")
      .where("userId", "==", auth.uid)
      .where("status", "==", "published")
      .limit(1)
      .get();

    if (profileQuery.empty) {
      throw new HttpsError(
        "failed-precondition",
        "Chef profile must be published before creating sessions"
      );
    }

    // Convert startDate if it's a string or object
    let startDate = admin.firestore.Timestamp.now();
    if (data.startDate) {
      if (data.startDate instanceof admin.firestore.Timestamp) {
        startDate = data.startDate;
      } else if (typeof data.startDate === "object" && "seconds" in data.startDate) {
        const dateObj = data.startDate as { seconds: number; nanoseconds?: number };
        startDate = admin.firestore.Timestamp.fromMillis(
          dateObj.seconds * 1000 + (dateObj.nanoseconds || 0) / 1000000
        );
      } else if (typeof data.startDate === "string") {
        startDate = admin.firestore.Timestamp.fromDate(new Date(data.startDate));
      } else if (typeof data.startDate === "number") {
        startDate = admin.firestore.Timestamp.fromMillis(data.startDate);
      }
    }

    // Create session document
    const sessionData: Omit<SessionData, "createdAt" | "updatedAt"> = {
      chefId: auth.uid,
      status: "draft",
      title: data.title,
      purposeStatement: data.purposeStatement,
      category: data.category || "other",
      skillLevel: data.skillLevel || "all",
      startDate,
      duration: data.duration || 120, // Default 2 hours
      locationType: data.locationType || "chef_provided",
      address: data.address,
      maxGuests: data.maxGuests || 10,
      minGuests: data.minGuests,
      isInviteOnly: data.isInviteOnly || false,
      price: data.price || 0,
      currency: data.currency || "USD",
      isFree: data.isFree !== undefined ? data.isFree : (data.price === 0 || !data.price),
      description: data.description || "",
      whatMakesItUnique: data.whatMakesItUnique || "",
      whatGuestsWillLearn: data.whatGuestsWillLearn || "",
      imageUrl: data.imageUrl,
      venueId: data.venueId,
      venueShare: data.venueShare,
    };

    // If venue is selected, create snapshot and validate
    if (data.venueId) {
      const venueDoc = await db.collection("venues").doc(data.venueId).get();
      if (!venueDoc.exists) {
        throw new HttpsError("not-found", "Selected venue not found");
      }
      const venueData = venueDoc.data() as VenueData;
      if (venueData.status !== "approved") {
        throw new HttpsError("failed-precondition", "Selected venue is not available");
      }
      // Create venue snapshot for historical integrity
      sessionData.venueSnapshot = {
        name: venueData.name,
        city: venueData.address.city,
        capacity: venueData.capacity,
        amenities: venueData.amenities,
      };
      // Use session-specific venueShare if provided, otherwise use venue default
      if (!sessionData.venueShare && venueData.defaultVenueShare) {
        sessionData.venueShare = venueData.defaultVenueShare;
      }
    }

    const now = admin.firestore.Timestamp.now();
    const sessionRef = await db.collection("sessions").add({
      ...sessionData,
      createdAt: now,
      updatedAt: now,
    });

    logger.info(`Session created: ${sessionRef.id} by chef ${auth.uid}`);

    return serializeSessionData({
      id: sessionRef.id,
      ...sessionData,
      createdAt: now,
      updatedAt: now,
    });
  } catch (error: any) {
    logger.error("Create session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to create session");
  }
});

/**
 * Update an session (only if draft or published)
 */
export const updateSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId, ...updateData} = request.data as {
      sessionId: string;
      [key: string]: any;
    };

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    const sessionRef = db.collection("sessions").doc(sessionId);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;

    // Verify ownership
    if (sessionData.chefId !== auth.uid) {
      throw new HttpsError(
        "permission-denied",
        "You can only update your own sessions"
      );
    }

    // Only allow updates to draft or published sessions
    if (
      sessionData.status !== "draft" &&
      sessionData.status !== "published"
    ) {
      throw new HttpsError(
        "failed-precondition",
        `Cannot update session with status: ${sessionData.status}`
      );
    }

    // Prepare update data (exclude immutable fields)
    const allowedFields = [
      "title",
      "purposeStatement",
      "category",
      "skillLevel",
      "startDate",
      "duration",
      "locationType",
      "address",
      "venueId",
      "venueShare",
      "maxGuests",
      "minGuests",
      "isInviteOnly",
      "price",
      "currency",
      "isFree",
      "description",
      "whatMakesItUnique",
      "whatGuestsWillLearn",
      "imageUrl",
    ];

    const cleanedData: any = {};
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        if (field === "startDate") {
          // Convert startDate if it's a string or object
          let startDate = updateData[field];
          if (startDate instanceof admin.firestore.Timestamp) {
            cleanedData[field] = startDate;
          } else if (typeof startDate === "object" && "seconds" in startDate) {
            cleanedData[field] = admin.firestore.Timestamp.fromMillis(
              startDate.seconds * 1000 + (startDate.nanoseconds || 0) / 1000000
            );
          } else if (typeof startDate === "string") {
            cleanedData[field] = admin.firestore.Timestamp.fromDate(new Date(startDate));
          } else if (typeof startDate === "number") {
            cleanedData[field] = admin.firestore.Timestamp.fromMillis(startDate);
          } else {
            cleanedData[field] = startDate;
          }
        } else {
          cleanedData[field] = updateData[field];
        }
      }
    }

    // Recalculate isFree if price is updated
    if (cleanedData.price !== undefined) {
      cleanedData.isFree = cleanedData.price === 0;
    }

    // If venue is being updated, create/update snapshot
    if (cleanedData.venueId !== undefined) {
      if (cleanedData.venueId) {
        // New venue selected - validate and create snapshot
        const venueDoc = await db.collection("venues").doc(cleanedData.venueId).get();
        if (!venueDoc.exists) {
          throw new HttpsError("not-found", "Selected venue not found");
        }
        const venueData = venueDoc.data() as VenueData;
        if (venueData.status !== "approved") {
          throw new HttpsError("failed-precondition", "Selected venue is not available");
        }
        cleanedData.venueSnapshot = {
          name: venueData.name,
          city: venueData.address.city,
          capacity: venueData.capacity,
          amenities: venueData.amenities,
        };
        // Use session-specific venueShare if provided, otherwise use venue default
        if (!cleanedData.venueShare && venueData.defaultVenueShare) {
          cleanedData.venueShare = venueData.defaultVenueShare;
        }
      } else {
        // Venue removed
        cleanedData.venueSnapshot = admin.firestore.FieldValue.delete();
      }
    }

    // Update document
    cleanedData.updatedAt = admin.firestore.Timestamp.now();

    await sessionRef.update(cleanedData);

    logger.info(`Session updated: ${sessionId} by chef ${auth.uid}`);

    const updatedDoc = await sessionRef.get();
    return serializeSessionData({
      id: updatedDoc.id,
      ...updatedDoc.data(),
    });
  } catch (error: any) {
    logger.error("Update session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to update session");
  }
});

/**
 * Mark a session as completed (chef only)
 */
export const completeSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    const sessionRef = db.collection("sessions").doc(sessionId);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;

    // Verify ownership
    if (sessionData.chefId !== auth.uid) {
      throw new HttpsError(
        "permission-denied",
        "You can only complete your own sessions"
      );
    }

    // Only allow completing published sessions
    if (sessionData.status !== "published") {
      throw new HttpsError(
        "failed-precondition",
        `Only published sessions can be completed. Current status: ${sessionData.status}`
      );
    }

    await sessionRef.update({
      status: "completed",
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    logger.info(`Session completed: ${sessionId} by chef ${auth.uid}`);

    const updatedDoc = await sessionRef.get();
    return serializeSessionData({
      id: updatedDoc.id,
      ...updatedDoc.data(),
    });
  } catch (error: any) {
    logger.error("Complete session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to complete session");
  }
});

/**
 * Publish an session (only if draft)
 */
export const publishSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    const sessionRef = db.collection("sessions").doc(sessionId);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;

    // Verify ownership
    if (sessionData.chefId !== auth.uid) {
      throw new HttpsError(
        "permission-denied",
        "You can only publish your own sessions"
      );
    }

    // Allow publishing if status is draft or published (for republishing)
    const currentStatus = sessionData.status || "draft";
    if (currentStatus !== "draft" && currentStatus !== "published") {
      throw new HttpsError(
        "failed-precondition",
        `Only draft or published sessions can be republished. Current status: ${currentStatus}`
      );
    }

    // Validate required fields for publishing
    const requiredFields = [
      "title",
      "purposeStatement",
      "category",
      "startDate",
      "duration",
      "locationType",
      "maxGuests",
      "description",
    ];

    for (const field of requiredFields) {
      if (!sessionData[field as keyof SessionData]) {
        throw new HttpsError(
          "failed-precondition",
          `Cannot publish: ${field} is required`
        );
      }
    }

    const now = admin.firestore.Timestamp.now();

    await sessionRef.update({
      status: "published",
      publishedAt: now,
      updatedAt: now,
    });

    logger.info(`Session published: ${sessionId} by chef ${auth.uid}`);

    const updatedDoc = await sessionRef.get();
    return serializeSessionData({
      id: updatedDoc.id,
      ...updatedDoc.data(),
    });
  } catch (error: any) {
    logger.error("Publish session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to publish session");
  }
});

/**
 * Unpublish an session (only if published)
 */
export const unpublishSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    const sessionRef = db.collection("sessions").doc(sessionId);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;

    // Verify ownership
    if (sessionData.chefId !== auth.uid) {
      throw new HttpsError(
        "permission-denied",
        "You can only unpublish your own sessions"
      );
    }

    // Only allow unpublishing published sessions
    if (sessionData.status !== "published") {
      throw new HttpsError(
        "failed-precondition",
        `Only published sessions can be unpublished. Current status: ${sessionData.status}`
      );
    }

    await sessionRef.update({
      status: "draft",
      updatedAt: admin.firestore.Timestamp.now(),
    });

    logger.info(`Session unpublished: ${sessionId} by chef ${auth.uid}`);

    const updatedDoc = await sessionRef.get();
    return serializeSessionData({
      id: updatedDoc.id,
      ...updatedDoc.data(),
    });
  } catch (error: any) {
    logger.error("Unpublish session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to unpublish session");
  }
});

/**
 * Cancel an session (only if published)
 */
export const cancelSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    const sessionRef = db.collection("sessions").doc(sessionId);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;

    // Verify ownership
    if (sessionData.chefId !== auth.uid) {
      throw new HttpsError(
        "permission-denied",
        "You can only cancel your own sessions"
      );
    }

    // Only allow canceling published sessions
    if (sessionData.status !== "published") {
      throw new HttpsError(
        "failed-precondition",
        `Only published sessions can be canceled. Current status: ${sessionData.status}`
      );
    }

    await sessionRef.update({
      status: "canceled",
      updatedAt: admin.firestore.Timestamp.now(),
    });

    logger.info(`Session canceled: ${sessionId} by chef ${auth.uid}`);

    // Send cancellation notifications to all attendees
    const canceledSessionData = sessionDoc.data() as SessionData;
    const attendeesQuery = await db
      .collection("sessionAttendees")
      .where("sessionId", "==", sessionId)
      .where("status", "==", "joined")
      .get();

    const chefProfileQuery = await db
      .collection("chefProfiles")
      .where("userId", "==", canceledSessionData.chefId)
      .limit(1)
      .get();
    const chefName = chefProfileQuery.empty
      ? "Chef"
      : (chefProfileQuery.docs[0].data() as any).displayName || "Chef";

    for (const attendeeDoc of attendeesQuery.docs) {
      const attendeeData = attendeeDoc.data();
      const userDoc = await admin.auth().getUser(attendeeData.userId);

      if (userDoc.email) {
        // Check if user has paid
        const paymentQuery = await db
          .collection("payments")
          .where("sessionId", "==", sessionId)
          .where("payerId", "==", attendeeData.userId)
          .where("status", "==", "paid")
          .limit(1)
          .get();

        const refundAmount = paymentQuery.empty
          ? undefined
          : (paymentQuery.docs[0].data() as PaymentData).amount.totalAmount;
        const currency = paymentQuery.empty
          ? undefined
          : (paymentQuery.docs[0].data() as PaymentData).amount.currency;

        await sendNotification(
          attendeeData.userId,
          "session_canceled",
          sessionId,
          async () => {
            await emailService.sendSessionCanceled(
              userDoc.email!,
              canceledSessionData.title,
              canceledSessionData.startDate,
              chefName,
              refundAmount,
              currency
            );
          }
        );
      }
    }

    const updatedDoc = await sessionRef.get();
    return serializeSessionData({
      id: updatedDoc.id,
      ...updatedDoc.data(),
    });
  } catch (error: any) {
    logger.error("Cancel session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to cancel session");
  }
});

/**
 * Get a single session
 */
export const getSession = onCall(async (request) => {
  try {
    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    const sessionDoc = await db
      .collection("sessions")
      .doc(sessionId)
      .get();

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;

    // Only return published sessions to non-owners
    const {auth} = request;
    if (
      !auth ||
      !auth.uid ||
      sessionData.chefId !== auth.uid
    ) {
      if (sessionData.status !== "published") {
        throw new HttpsError("not-found", "Session not found");
      }
    }

    // Get attendee count and user's join status
    const attendeesSnapshot = await db
      .collection("sessionAttendees")
      .where("sessionId", "==", sessionDoc.id)
      .where("status", "==", "joined")
      .get();

    const attendeeCount = attendeesSnapshot.size;
    const remainingSeats = Math.max(0, sessionData.maxGuests - attendeeCount);
    const isFull = remainingSeats === 0;

    // Check if current user has joined and get attendance/payment info
    let userJoined = false;
    let attendanceId: string | undefined;
    let paymentId: string | undefined;
    let paymentStatus: string | undefined;
    
    if (auth && auth.uid) {
      const userAttendee = await db
        .collection("sessionAttendees")
        .where("sessionId", "==", sessionDoc.id)
        .where("userId", "==", auth.uid)
        .where("status", "in", ["joined", "attended"])
        .limit(1)
        .get();
      
      if (!userAttendee.empty) {
        userJoined = true;
        const attendeeData = userAttendee.docs[0].data() as SessionAttendee;
        attendanceId = userAttendee.docs[0].id;
        paymentId = attendeeData.paymentId;
        
        // Get payment status if payment exists
        if (paymentId) {
          const paymentDoc = await db.collection("payments").doc(paymentId).get();
          if (paymentDoc.exists) {
            const paymentData = paymentDoc.data() as PaymentData;
            paymentStatus = paymentData.status;
          }
        }
      }
    }

    return serializeSessionData({
      id: sessionDoc.id,
      ...sessionData,
      attendeeCount,
      remainingSeats,
      isFull,
      userJoined,
      attendanceId,
      paymentId,
      paymentStatus,
    });
  } catch (error: any) {
    logger.error("Get session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get session");
  }
});

/**
 * Get sessions for a chef
 */
export const getChefSessions = onCall(async (request) => {
  try {
    const {chefId, status} = request.data as {
      chefId: string;
      status?: "draft" | "published" | "completed" | "canceled";
    };

    if (!chefId) {
      throw new HttpsError("invalid-argument", "Chef ID is required");
    }

    const {auth} = request;
    const isOwner = auth && auth.uid === chefId;

    // Build query based on ownership and status filter
    let query: admin.firestore.Query;
    
    if (!isOwner) {
      // Non-owners can only see published sessions
      // This requires index: chefId (ASC), status (ASC), createdAt (DESC)
      query = db
        .collection("sessions")
        .where("chefId", "==", chefId)
        .where("status", "==", "published")
        .orderBy("createdAt", "desc");
    } else if (status) {
      // Owner with specific status filter
      // This requires index: chefId (ASC), status (ASC), createdAt (DESC)
      query = db
        .collection("sessions")
        .where("chefId", "==", chefId)
        .where("status", "==", status)
        .orderBy("createdAt", "desc");
    } else {
      // Owner without status filter - use simpler query that only needs chefId + createdAt index
      // Then filter in memory to exclude canceled
      query = db
        .collection("sessions")
        .where("chefId", "==", chefId)
        .orderBy("createdAt", "desc");
    }

    const snapshot = await query.get();

    let sessions = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // For owners without status filter, filter out canceled sessions in memory
    if (isOwner && !status) {
      sessions = sessions.filter((s: any) => 
        s.status === "draft" || 
        s.status === "published" || 
        s.status === "completed"
      );
    }

    return sessions.map((session) => serializeSessionData(session));
  } catch (error: any) {
    logger.error("Get chef sessions error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get sessions");
  }
});

/**
 * Get discoverable sessions (published, future, with capacity)
 * Used for the discovery/explore page
 */
export const getDiscoverableSessions = onCall(async (request) => {
  try {
    const {
      timeFilter,
      categoryFilter,
      skillLevelFilter,
      city,
      limit = 50,
    } = request.data as {
      timeFilter?: "thisWeek" | "thisMonth" | "later";
      categoryFilter?: string;
      skillLevelFilter?: string;
      city?: string;
      limit?: number;
    };

    const now = admin.firestore.Timestamp.now();
    
    // Calculate time boundaries
    const oneWeekFromNow = admin.firestore.Timestamp.fromMillis(
      now.toMillis() + 7 * 24 * 60 * 60 * 1000
    );
    const oneMonthFromNow = admin.firestore.Timestamp.fromMillis(
      now.toMillis() + 30 * 24 * 60 * 60 * 1000
    );

    // Start with base query: published sessions only
    let query: admin.firestore.Query = db
      .collection("sessions")
      .where("status", "==", "published")
      .where("startDate", ">", now); // Only future sessions

    // Apply time filter
    if (timeFilter === "thisWeek") {
      query = query.where("startDate", "<=", oneWeekFromNow) as any;
    } else if (timeFilter === "thisMonth") {
      query = query.where("startDate", "<=", oneMonthFromNow) as any;
    } else if (timeFilter === "later") {
      // "later" means after this month (more than one month away)
      query = query.where("startDate", ">", oneMonthFromNow) as any;
    }
    // If no time filter, show all future sessions (> now, which is already set)

    // Apply category filter
    if (categoryFilter) {
      query = query.where("category", "==", categoryFilter) as any;
    }

    // Note: We don't apply skill level filter in the query
    // Instead, we'll filter in memory to handle "all" sessions correctly
    // This allows sessions with skillLevel="all" to appear for any filter

    // Order by start date (earliest first)
    query = query.orderBy("startDate", "asc").limit(limit * 2) as any; // Fetch more to account for filtering

    const snapshot = await query.get();

    let sessions = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    // Filter by skill level in memory
    // Sessions with skillLevel="all" should appear for any filter
    if (skillLevelFilter) {
      sessions = sessions.filter((s: any) => 
        s.skillLevel === skillLevelFilter || s.skillLevel === "all"
      );
    }

    // Filter by location (city) in memory if provided
    // Note: We can't query nested address fields efficiently, so filter in memory
    if (city) {
      sessions = sessions.filter((s: any) => 
        s.address?.city?.toLowerCase().includes(city.toLowerCase())
      );
    }

    // Limit results after filtering
    sessions = sessions.slice(0, limit);

    // Get chef profiles for each session
    const chefIds = [...new Set(sessions.map((s: any) => s.chefId))];
    const chefProfilesMap = new Map();
    
    for (const chefId of chefIds) {
      try {
        const chefProfileDoc = await db
          .collection("chefProfiles")
          .doc(chefId)
          .get();
        if (chefProfileDoc.exists) {
          const profileData = chefProfileDoc.data();
          chefProfilesMap.set(chefId, {
            id: chefId,
            fullName: profileData?.fullName || "Chef",
            chefTitle: profileData?.chefTitle,
            avatarUrl: profileData?.avatarUrl,
          });
        }
      } catch (error) {
        logger.warn(`Failed to fetch chef profile for ${chefId}`, error);
      }
    }

    // Attach chef info to sessions
    const sessionsWithChef = sessions.map((session: any) => ({
      ...serializeSessionData(session),
      chef: chefProfilesMap.get(session.chefId) || {
        id: session.chefId,
        fullName: "Chef",
      },
    }));

    return sessionsWithChef;
  } catch (error: any) {
    logger.error("Get discoverable sessions error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get discoverable sessions");
  }
});

/**
 * Save a session (bookmark)
 */
export const saveSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    // Verify session exists and is published
    const sessionDoc = await db.collection("sessions").doc(sessionId).get();
    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;
    if (sessionData.status !== "published") {
      throw new HttpsError("failed-precondition", "Only published sessions can be saved");
    }

    // Check if already saved
    const savedDoc = await db
      .collection("users")
      .doc(auth.uid)
      .collection("savedSessions")
      .doc(sessionId)
      .get();

    if (savedDoc.exists) {
      // Already saved, return success
      return {success: true, message: "Session already saved"};
    }

    // Save the session
    await db
      .collection("users")
      .doc(auth.uid)
      .collection("savedSessions")
      .doc(sessionId)
      .set({
        sessionId,
        savedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    logger.info(`Session ${sessionId} saved by user ${auth.uid}`);
    return {success: true, message: "Session saved"};
  } catch (error: any) {
    logger.error("Save session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to save session");
  }
});

/**
 * Unsave a session (remove bookmark)
 */
export const unsaveSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    // Remove the saved session
    await db
      .collection("users")
      .doc(auth.uid)
      .collection("savedSessions")
      .doc(sessionId)
      .delete();

    logger.info(`Session ${sessionId} unsaved by user ${auth.uid}`);
    return {success: true, message: "Session unsaved"};
  } catch (error: any) {
    logger.error("Unsave session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to unsave session");
  }
});

/**
 * Get saved sessions for the current user
 */
export const getSavedSessions = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Get all saved session IDs
    const savedSnapshot = await db
      .collection("users")
      .doc(auth.uid)
      .collection("savedSessions")
      .orderBy("savedAt", "desc")
      .get();

    if (savedSnapshot.empty) {
      return [];
    }

    const sessionIds = savedSnapshot.docs.map((doc) => doc.id);

    // Fetch session details in batches (Firestore limit is 10 for 'in' queries)
    const batchSize = 10;
    const sessions: any[] = [];

    for (let i = 0; i < sessionIds.length; i += batchSize) {
      const batch = sessionIds.slice(i, i + batchSize);
      const sessionsSnapshot = await db
        .collection("sessions")
        .where(admin.firestore.FieldPath.documentId(), "in", batch)
        .get();

      for (const doc of sessionsSnapshot.docs) {
        const sessionData = doc.data() as SessionData;
        // Only return published sessions
        if (sessionData.status === "published") {
          sessions.push(serializeSessionData({
            id: doc.id,
            ...sessionData,
          }));
        }
      }
    }

    // Get chef profiles
    const chefIds = [...new Set(sessions.map((s: any) => s.chefId))];
    const chefProfilesMap = new Map();
    
    for (const chefId of chefIds) {
      try {
        const chefProfileDoc = await db
          .collection("chefProfiles")
          .doc(chefId)
          .get();
        if (chefProfileDoc.exists) {
          const profileData = chefProfileDoc.data();
          chefProfilesMap.set(chefId, {
            id: chefId,
            fullName: profileData?.fullName || "Chef",
            chefTitle: profileData?.chefTitle,
            avatarUrl: profileData?.avatarUrl,
          });
        }
      } catch (error) {
        logger.warn(`Failed to fetch chef profile for ${chefId}`, error);
      }
    }

    // Attach chef info and sort by saved date
    const savedSessionsMap = new Map(
      savedSnapshot.docs.map((doc) => [doc.id, doc.data()])
    );

    return sessions
      .map((session: any) => ({
        ...session,
        chef: chefProfilesMap.get(session.chefId) || {
          id: session.chefId,
          fullName: "Chef",
        },
        savedAt: savedSessionsMap.get(session.id)?.savedAt,
      }))
      .sort((a, b) => {
        // Sort by savedAt (most recently saved first)
        const aTime = a.savedAt?.seconds || 0;
        const bTime = b.savedAt?.seconds || 0;
        return bTime - aTime;
      });
  } catch (error: any) {
    logger.error("Get saved sessions error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get saved sessions");
  }
});

// ============================================================================
// SESSION ATTENDANCE FUNCTIONS
// ============================================================================

interface SessionAttendee {
  sessionId: string;
  userId: string;
  status: "interested" | "joined" | "attended" | "no_show" | "canceled";
  joinedAt: admin.firestore.Timestamp;
  attendedAt?: admin.firestore.Timestamp;
  canceledAt?: admin.firestore.Timestamp;
  paymentId?: string; // Link to payment document
}

interface PaymentData {
  payerId: string; // Fan who paid
  chefId: string; // Chef receiving payment
  sessionId: string;
  attendanceId: string; // Reference to sessionAttendees document
  amount: {
    basePrice: number; // Session price
    platformFee: number; // Platform fee amount
    totalAmount: number; // Total charged
    currency: string;
  };
  status: "created" | "pending" | "paid" | "refunded" | "failed";
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string;
  stripeRefundId?: string;
  createdAt: admin.firestore.Timestamp;
  paidAt?: admin.firestore.Timestamp;
  refundedAt?: admin.firestore.Timestamp;
  refundReason?: string;
  chefPayoutStatus?: "pending_payout" | "scheduled" | "paid_out" | "failed";
  chefPayoutAmount?: number;
  payoutScheduledAt?: admin.firestore.Timestamp;
  payoutPaidAt?: admin.firestore.Timestamp;
  payoutFailureReason?: string;
  stripeConnectAccountId?: string;
  stripeTransferId?: string;
  // Venue fields
  venueId?: string; // Venue associated with this payment
  venuePayoutStatus?: "pending_payout" | "scheduled" | "paid_out" | "failed";
  venuePayoutAmount?: number; // Venue's share of revenue
  venuePayoutScheduledAt?: admin.firestore.Timestamp;
  venuePayoutPaidAt?: admin.firestore.Timestamp;
  venuePayoutFailureReason?: string;
}

interface NotificationData {
  userId: string;
  type: 
    | "payment_confirmation" 
    | "session_reminder_24h" 
    | "session_reminder_2h"
    | "session_canceled"
    | "session_completed"
    | "new_attendee"
    | "session_approaching"
    | "session_fully_booked"
    | "connection_request"
    | "connection_accepted"
    | "new_message";
  sessionId?: string; // Optional for connection/message notifications
  title?: string;
  message?: string;
  data?: {
    [key: string]: any;
  };
  status: "pending" | "sent" | "failed";
  read: boolean;
  readAt?: admin.firestore.Timestamp;
  createdAt: admin.firestore.Timestamp;
  sentAt?: admin.firestore.Timestamp;
  failedAt?: admin.firestore.Timestamp;
  errorMessage?: string;
  metadata?: {
    [key: string]: any;
  };
}

interface ReviewData {
  reviewerId: string; // Fan who wrote the review
  chefId: string; // Chef being reviewed
  sessionId: string;
  attendanceId: string; // Reference to sessionAttendees document
  paymentId: string; // Reference to payment document (proves they paid)
  
  // Rating (1-5)
  rating: number;
  
  // Structured feedback
  whatStoodOut?: string; // What stood out?
  asDescribed?: string; // Was it as described?
  wouldAttendAgain?: string; // Would you attend again?
  
  // Optional private feedback
  privateFeedback?: string; // Private message to chef
  
  // Status
  status: "pending" | "published" | "hidden" | "deleted";
  
  // Timing
  createdAt: admin.firestore.Timestamp;
  publishedAt?: admin.firestore.Timestamp;
  sessionEndedAt: admin.firestore.Timestamp; // When session ended (for timing window)
  
  // Moderation
  reported?: boolean;
  moderationNotes?: string;
}

/**
 * Helper function to send notification and track it
 */
async function sendNotification(
  userId: string,
  type: NotificationData["type"],
  sessionId: string,
  sendFn: () => Promise<void>,
  metadata?: {[key: string]: any}
): Promise<void> {
  const notificationRef = db.collection("notifications").doc();
  const notificationData: Omit<NotificationData, "createdAt"> = {
    userId,
    type,
    sessionId,
    status: "pending",
    read: false,
    ...(metadata && { metadata }), // Only include metadata if it's defined (not undefined)
  };

  try {
    logger.info(`[sendNotification] Creating notification document`, {
      notificationId: notificationRef.id,
      userId,
      type,
      sessionId
    });

    await notificationRef.set({
      ...notificationData,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    logger.info(`[sendNotification] Notification document saved, now sending email`, {
      notificationId: notificationRef.id,
      type,
      userId
    });

    await sendFn();

    await notificationRef.update({
      status: "sent",
      sentAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    logger.info(`[sendNotification] Notification ${type} sent successfully to user ${userId} for session ${sessionId}`);
  } catch (error: any) {
    logger.error(`Failed to send notification ${type} to user ${userId}`, {
      error: error.message,
      stack: error.stack,
      sessionId,
      userId
    });
    try {
      await notificationRef.update({
        status: "failed",
        failedAt: admin.firestore.FieldValue.serverTimestamp(),
        errorMessage: error.message,
      });
    } catch (updateError: any) {
      logger.error(`Failed to update notification status: ${updateError.message}`);
    }
    // Don't throw - notifications are non-critical
  }
}

/**
 * Join a session (reserve a seat)
 */
export const joinSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    // Get session
    const sessionDoc = await db.collection("sessions").doc(sessionId).get();
    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;

    // Check if session is published
    if (sessionData.status !== "published") {
      throw new HttpsError("failed-precondition", "Only published sessions can be joined");
    }

    // Check if session is in the future
    const now = admin.firestore.Timestamp.now();
    if (sessionData.startDate.toMillis() <= now.toMillis()) {
      throw new HttpsError("failed-precondition", "Cannot join past sessions");
    }

    // Check if user already joined
    const existingAttendee = await db
      .collection("sessionAttendees")
      .where("sessionId", "==", sessionId)
      .where("userId", "==", auth.uid)
      .where("status", "in", ["interested", "joined"])
      .limit(1)
      .get();

    if (!existingAttendee.empty) {
      throw new HttpsError("already-exists", "You have already joined this session");
    }

    // Check capacity using a transaction
    const attendeeCount = await db
      .collection("sessionAttendees")
      .where("sessionId", "==", sessionId)
      .where("status", "==", "joined")
      .get();

    const currentAttendees = attendeeCount.size;
    if (currentAttendees >= sessionData.maxGuests) {
      throw new HttpsError("resource-exhausted", "Session is full");
    }

    // Create attendee record
    const attendeeData: Omit<SessionAttendee, "joinedAt"> = {
      sessionId,
      userId: auth.uid,
      status: "joined",
    };

    const attendeeRef = await db.collection("sessionAttendees").add({
      ...attendeeData,
      joinedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Update fan profile upcomingSessions count
    try {
      const fanProfileRef = db.collection("fanProfiles").doc(auth.uid);
      const fanProfile = await fanProfileRef.get();
      if (fanProfile.exists) {
        await fanProfileRef.update({
          upcomingSessions: admin.firestore.FieldValue.increment(1),
          updatedAt: admin.firestore.Timestamp.now(),
        });
      }
    } catch (error) {
      logger.warn(`Failed to update fan profile for user ${auth.uid}`, error);
      // Don't fail the join if profile update fails
    }

    logger.info(`User ${auth.uid} joined session ${sessionId}`);
    return {
      success: true, 
      message: "Successfully joined session",
      attendanceId: attendeeRef.id
    };
  } catch (error: any) {
    logger.error("Join session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to join session");
  }
});

/**
 * Cancel a join (remove reservation)
 */
export const cancelJoin = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    // Find attendee record
    const attendeeQuery = await db
      .collection("sessionAttendees")
      .where("sessionId", "==", sessionId)
      .where("userId", "==", auth.uid)
      .where("status", "in", ["interested", "joined"])
      .limit(1)
      .get();

    if (attendeeQuery.empty) {
      throw new HttpsError("not-found", "You have not joined this session");
    }

    const attendeeDoc = attendeeQuery.docs[0];

    // Update status to canceled
    await attendeeDoc.ref.update({
      status: "canceled",
      canceledAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Update fan profile upcomingSessions count (decrement)
    try {
      const fanProfileRef = db.collection("fanProfiles").doc(auth.uid);
      const fanProfile = await fanProfileRef.get();
      if (fanProfile.exists) {
        await fanProfileRef.update({
          upcomingSessions: admin.firestore.FieldValue.increment(-1),
          updatedAt: admin.firestore.Timestamp.now(),
        });
      }
    } catch (error) {
      logger.warn(`Failed to update fan profile for user ${auth.uid}`, error);
      // Don't fail the cancel if profile update fails
    }

    logger.info(`User ${auth.uid} canceled join for session ${sessionId}`);
    return {success: true, message: "Successfully canceled join"};
  } catch (error: any) {
    logger.error("Cancel join error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to cancel join");
  }
});

/**
 * Get attendees for a session (chef view)
 */
export const getSessionAttendees = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    // Verify user owns the session
    const sessionDoc = await db.collection("sessions").doc(sessionId).get();
    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;
    if (sessionData.chefId !== auth.uid) {
      throw new HttpsError("permission-denied", "Only session owner can view attendees");
    }

    // Get all attendees with status "joined" or "attended"
    const attendeesSnapshot = await db
      .collection("sessionAttendees")
      .where("sessionId", "==", sessionId)
      .where("status", "in", ["joined", "attended"])
      .orderBy("joinedAt", "desc")
      .get();

    const attendeeIds = attendeesSnapshot.docs.map((doc) => doc.data().userId);

    // Get user data for attendees
    const attendees: any[] = [];
    for (const userId of attendeeIds) {
      try {
        const userDoc = await db.collection("users").doc(userId).get();
        if (userDoc.exists) {
          const userData = userDoc.data();
          const attendeeDoc = attendeesSnapshot.docs.find(
            (doc) => doc.data().userId === userId
          );
          attendees.push({
            userId,
            email: userData?.email || "Unknown",
            name: userData?.name || "Guest",
            joinedAt: attendeeDoc?.data().joinedAt,
            status: attendeeDoc?.data().status,
          });
        }
      } catch (error) {
        logger.warn(`Failed to fetch user data for ${userId}`, error);
      }
    }

    return attendees;
  } catch (error: any) {
    logger.error("Get session attendees error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get attendees");
  }
});

/**
 * Get sessions joined by the current user
 */
export const getUserJoinedSessions = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Get all sessions user has joined
    const attendeesSnapshot = await db
      .collection("sessionAttendees")
      .where("userId", "==", auth.uid)
      .where("status", "in", ["joined", "attended"])
      .orderBy("joinedAt", "desc")
      .get();

    if (attendeesSnapshot.empty) {
      return [];
    }

    const sessionIds = attendeesSnapshot.docs.map((doc) => doc.data().sessionId);

    // Fetch session details in batches
    const batchSize = 10;
    const sessions: any[] = [];

    for (let i = 0; i < sessionIds.length; i += batchSize) {
      const batch = sessionIds.slice(i, i + batchSize);
      const sessionsSnapshot = await db
        .collection("sessions")
        .where(admin.firestore.FieldPath.documentId(), "in", batch)
        .get();

      for (const doc of sessionsSnapshot.docs) {
        const sessionData = doc.data() as SessionData;
        const attendeeDoc = attendeesSnapshot.docs.find(
          (a) => a.data().sessionId === doc.id
        );
        sessions.push({
          ...serializeSessionData({
            id: doc.id,
            ...sessionData,
          }),
          joinedAt: attendeeDoc?.data().joinedAt,
          attendanceStatus: attendeeDoc?.data().status,
        });
      }
    }

    // Get chef profiles
    const chefIds = [...new Set(sessions.map((s: any) => s.chefId))];
    const chefProfilesMap = new Map();
    
    for (const chefId of chefIds) {
      try {
        const chefProfileDoc = await db
          .collection("chefProfiles")
          .doc(chefId)
          .get();
        if (chefProfileDoc.exists) {
          const profileData = chefProfileDoc.data();
          chefProfilesMap.set(chefId, {
            id: chefId,
            fullName: profileData?.fullName || "Chef",
            chefTitle: profileData?.chefTitle,
            avatarUrl: profileData?.avatarUrl,
          });
        }
      } catch (error) {
        logger.warn(`Failed to fetch chef profile for ${chefId}`, error);
      }
    }

    // Attach chef info and sort by joined date
    return sessions
      .map((session: any) => ({
        ...session,
        chef: chefProfilesMap.get(session.chefId) || {
          id: session.chefId,
          fullName: "Chef",
        },
      }))
      .sort((a, b) => {
        const aTime = a.joinedAt?.seconds || 0;
        const bTime = b.joinedAt?.seconds || 0;
        return bTime - aTime;
      });
  } catch (error: any) {
    logger.error("Get user joined sessions error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get joined sessions");
  }
});

// ============================================================================
// PAYMENT FUNCTIONS
// ============================================================================

interface PaymentData {
  payerId: string; // Fan who paid
  chefId: string; // Chef receiving payment
  sessionId: string;
  attendanceId: string; // Reference to sessionAttendees document
  amount: {
    basePrice: number; // Session price
    platformFee: number; // Platform fee amount
    totalAmount: number; // Total charged
    currency: string;
  };
  status: "created" | "pending" | "paid" | "refunded" | "failed";
  stripeCheckoutSessionId?: string;
  stripePaymentIntentId?: string;
  stripeRefundId?: string;
  createdAt: admin.firestore.Timestamp;
  paidAt?: admin.firestore.Timestamp;
  refundedAt?: admin.firestore.Timestamp;
  refundReason?: string;
  chefPayoutStatus?: "pending_payout" | "scheduled" | "paid_out" | "failed";
  chefPayoutAmount?: number;
  payoutScheduledAt?: admin.firestore.Timestamp;
  payoutPaidAt?: admin.firestore.Timestamp;
  payoutFailureReason?: string;
  stripeConnectAccountId?: string;
  stripeTransferId?: string;
  // Venue fields
  venueId?: string; // Venue associated with this payment
  venuePayoutStatus?: "pending_payout" | "scheduled" | "paid_out" | "failed";
  venuePayoutAmount?: number; // Venue's share of revenue
  venuePayoutScheduledAt?: admin.firestore.Timestamp;
  venuePayoutPaidAt?: admin.firestore.Timestamp;
  venuePayoutFailureReason?: string;
}

/**
 * Create Stripe checkout session for a session attendance
 */
export const createCheckoutSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId, attendanceId} = request.data as {sessionId: string; attendanceId: string};

    if (!sessionId || !attendanceId) {
      throw new HttpsError("invalid-argument", "Session ID and Attendance ID are required");
    }

    // Validate attendance exists and belongs to user
    const attendanceDoc = await db.collection("sessionAttendees").doc(attendanceId).get();
    if (!attendanceDoc.exists) {
      throw new HttpsError("not-found", "Attendance record not found");
    }

    const attendanceData = attendanceDoc.data() as SessionAttendee;
    if (attendanceData.userId !== auth.uid) {
      throw new HttpsError("permission-denied", "Attendance does not belong to you");
    }

    if (attendanceData.status !== "joined") {
      throw new HttpsError("failed-precondition", "Only joined sessions can be paid for");
    }

    // Check if payment already exists
    if (attendanceData.paymentId) {
      const existingPayment = await db.collection("payments").doc(attendanceData.paymentId).get();
      if (existingPayment.exists) {
        const paymentData = existingPayment.data() as PaymentData;
        if (paymentData.status === "paid") {
          throw new HttpsError("already-exists", "Payment already completed");
        }
        if (paymentData.status === "pending") {
          // Return existing checkout session
          if (paymentData.stripeCheckoutSessionId) {
            const session = await getStripe().checkout.sessions.retrieve(
              paymentData.stripeCheckoutSessionId
            );
            return {checkoutUrl: session.url};
          }
        }
      }
    }

    // Get session details
    const sessionDoc = await db.collection("sessions").doc(sessionId).get();
    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;
    if (sessionData.status !== "published") {
      throw new HttpsError("failed-precondition", "Only published sessions can be paid for");
    }

    // Check if session is still in the future
    const now = admin.firestore.Timestamp.now();
    if (sessionData.startDate.toMillis() <= now.toMillis()) {
      throw new HttpsError("failed-precondition", "Cannot pay for past sessions");
    }

    // Validate session has a price
    if (sessionData.isFree) {
      throw new HttpsError("failed-precondition", "This session is free");
    }

    if (!sessionData.price || sessionData.price <= 0) {
      throw new HttpsError("failed-precondition", "Session price is invalid");
    }

    // Calculate amounts (server-side only)
    const basePrice = sessionData.price;
    const platformFee = Math.round(basePrice * PLATFORM_FEE_PERCENTAGE * 100) / 100; // Round to 2 decimals
    const totalAmount = basePrice + platformFee;
    const currency = sessionData.currency || "usd";

    // Get chef profile for display
    const chefProfileDoc = await db.collection("chefProfiles").doc(sessionData.chefId).get();
    const chefName = chefProfileDoc.exists
      ? chefProfileDoc.data()?.fullName || "Chef"
      : "Chef";

    // Calculate revenue splits if venue is involved
    let chefPayoutAmount = basePrice - platformFee;
    let venuePayoutAmount = 0;
    let venueId: string | undefined;

    if (sessionData.venueId) {
      // Get venue to determine share
      const venueDoc = await db.collection("venues").doc(sessionData.venueId).get();
      if (venueDoc.exists) {
        const venueData = venueDoc.data() as VenueData;
        if (venueData.status === "approved") {
          venueId = sessionData.venueId;
          // Use session-specific venueShare if provided, otherwise use venue default
          const venueSharePercentage = sessionData.venueShare ?? venueData.defaultVenueShare ?? 20;
          // Venue gets percentage of revenue after platform fee
          venuePayoutAmount = Math.round((basePrice - platformFee) * (venueSharePercentage / 100) * 100) / 100;
          // Chef gets the remainder
          chefPayoutAmount = Math.round((basePrice - platformFee - venuePayoutAmount) * 100) / 100;
        }
      }
    }

    // Create payment record first
    const paymentData: Omit<PaymentData, "createdAt"> = {
      payerId: auth.uid,
      chefId: sessionData.chefId,
      sessionId,
      attendanceId,
      amount: {
        basePrice,
        platformFee,
        totalAmount,
        currency,
      },
      status: "created",
      chefPayoutStatus: "pending_payout",
      chefPayoutAmount,
      venueId,
      venuePayoutStatus: venueId && venuePayoutAmount > 0 ? "pending_payout" : undefined,
      venuePayoutAmount: venueId && venuePayoutAmount > 0 ? venuePayoutAmount : undefined,
    };

    const paymentRef = db.collection("payments").doc();
    await paymentRef.set({
      ...paymentData,
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Create Stripe checkout session
    const checkoutSession = await getStripe().checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: sessionData.title,
              description: `Session with ${chefName} on ${sessionData.startDate
                .toDate()
                .toLocaleDateString()}`,
              images: sessionData.imageUrl ? [sessionData.imageUrl] : undefined,
            },
            unit_amount: Math.round(totalAmount * 100), // Convert to cents
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${process.env.FRONTEND_URL || "http://localhost:5173"}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.FRONTEND_URL || "http://localhost:5173"}/session/${sessionId}?canceled=true`,
      metadata: {
        userId: auth.uid,
        sessionId,
        attendanceId,
        chefId: sessionData.chefId,
        paymentId: paymentRef.id,
      },
      customer_email: auth.token.email || undefined,
    });

    // Update payment with Stripe session ID
    await paymentRef.update({
      stripeCheckoutSessionId: checkoutSession.id,
      status: "pending",
    });

    // Update attendance with payment ID
    await attendanceDoc.ref.update({
      paymentId: paymentRef.id,
    });

    logger.info(`Created checkout session ${checkoutSession.id} for payment ${paymentRef.id}`);

    return {checkoutUrl: checkoutSession.url, paymentId: paymentRef.id};
  } catch (error: any) {
    logger.error("Create checkout session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    if (error.type === "StripeInvalidRequestError") {
      throw new HttpsError("invalid-argument", error.message || "Invalid payment request");
    }
    throw new HttpsError("internal", error.message || "Failed to create checkout session");
  }
});

/**
 * Stripe webhook handler for payment confirmation
 * Firebase Functions v2 parses JSON automatically, so we need to read raw body from stream
 */
export const stripeWebhook = onRequest(
  {
    cors: true,
    maxInstances: 10,
  },
  async (req, res) => {
    logger.info(`[WEBHOOK] Webhook called`, {
      method: req.method,
      hasBody: !!req.body,
      bodyType: typeof req.body,
      headers: Object.keys(req.headers)
    });

    const sig = req.headers["stripe-signature"] as string;

    if (!sig) {
      logger.error("Missing Stripe signature");
      res.status(400).send("Missing signature");
      return;
    }

    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      logger.error("STRIPE_WEBHOOK_SECRET not set");
      res.status(500).send("Webhook secret not configured");
      return;
    }

    let event: Stripe.Event;

    try {
      // Firebase Functions v2 parses JSON automatically, which breaks signature verification
      // We'll verify the event by checking it against Stripe API instead
      // First, try to construct the event (may fail due to body parsing)
      try {
        // Try to reconstruct raw body for signature verification
        const bodyString = JSON.stringify(req.body);
        const rawBody = Buffer.from(bodyString, 'utf8');
        
        event = getStripe().webhooks.constructEvent(
          rawBody,
          sig,
          webhookSecret
        );
        logger.info(`Webhook signature verified for event: ${event.type}`);
      } catch (sigError: any) {
        // Signature verification failed - verify event through Stripe API instead
        logger.warn("Webhook signature verification failed, verifying through Stripe API", {
          error: sigError.message
        });
        
        // Parse the event from the parsed body
        const eventData = req.body as Stripe.Event;
        
        if (!eventData || !eventData.id) {
          throw new Error("Invalid event data in request body");
        }
        
        // Verify the event by fetching it from Stripe API
        const verifiedEvent = await getStripe().events.retrieve(eventData.id);
        
        if (!verifiedEvent) {
          throw new Error("Event not found in Stripe");
        }
        
        // Use the verified event from Stripe API
        event = verifiedEvent;
        logger.info(`Event verified through Stripe API: ${event.type}`);
      }
    } catch (err: any) {
      logger.error("Webhook verification failed", {
        error: err.message,
        bodyType: typeof req.body,
        isBuffer: Buffer.isBuffer(req.body),
        hasSignature: !!sig,
        webhookSecretSet: !!webhookSecret
      });
      res.status(400).send(`Webhook Error: ${err.message}`);
      return;
    }

    // Handle the event
    logger.info(`[WEBHOOK] Received event type: ${event.type}`, { eventId: event.id });
    
    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      logger.info(`[WEBHOOK] Processing checkout.session.completed`, {
        sessionId: session.id,
        paymentIntent: session.payment_intent,
        metadata: session.metadata
      });

      try {
        // Get payment from metadata
        const paymentId = session.metadata?.paymentId;
        logger.info(`[WEBHOOK] Payment ID from metadata: ${paymentId}`);
        if (!paymentId) {
          logger.error("Payment ID missing from checkout session metadata");
          res.status(200).send("OK");
          return;
        }

        const paymentDoc = await db.collection("payments").doc(paymentId).get();
        if (!paymentDoc.exists) {
          logger.error(`Payment ${paymentId} not found`);
          res.status(200).send("OK");
          return;
        }

        const paymentData = paymentDoc.data() as PaymentData;
        logger.info(`[WEBHOOK] Payment data retrieved`, {
          paymentId,
          currentStatus: paymentData.status,
          payerId: paymentData.payerId,
          chefId: paymentData.chefId,
          sessionId: paymentData.sessionId
        });

        // Idempotency check
        if (paymentData.status === "paid") {
          logger.warn(`[WEBHOOK] Payment ${paymentId} already marked as paid - this means notifications were already sent or webhook was called twice`);
          res.status(200).send("OK");
          return;
        }

        logger.info(`[WEBHOOK] Payment ${paymentId} status is ${paymentData.status}, proceeding with payment confirmation`);

        // Update payment status
        logger.info(`[WEBHOOK] Updating payment status to paid`, { paymentId });
        await paymentDoc.ref.update({
          status: "paid",
          paidAt: admin.firestore.FieldValue.serverTimestamp(),
          stripePaymentIntentId: session.payment_intent as string,
        });
        logger.info(`[WEBHOOK] Payment status updated successfully`);

        // Update attendance status (keep as "joined" but mark as paid)
        // Note: We don't need to update attendance here since payment status is tracked separately
        // The attendance status remains "joined" and payment status is in the payments collection

        logger.info(`[WEBHOOK] About to start notification process`, {
          paymentId,
          payerId: paymentData.payerId,
          chefId: paymentData.chefId,
          sessionId: paymentData.sessionId
        });

        // TEST: Create a notification document unconditionally to verify webhook execution
        try {
          logger.info(`[WEBHOOK] Creating test notification document to verify webhook execution`);
          const testNotificationRef = db.collection("notifications").doc();
          await testNotificationRef.set({
            userId: paymentData.payerId,
            type: "payment_confirmation",
            sessionId: paymentData.sessionId,
            status: "pending",
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            metadata: { test: true, paymentId, webhookExecuted: true }
          });
          logger.info(`[WEBHOOK] Test notification document created successfully: ${testNotificationRef.id}`);
        } catch (testError: any) {
          logger.error(`[WEBHOOK] Failed to create test notification document`, {
            error: testError.message,
            stack: testError.stack
          });
        }

        // Get session and user data for notifications
        logger.info(`[NOTIFICATION] Starting notification process for payment ${paymentId}`, {
          payerId: paymentData.payerId,
          chefId: paymentData.chefId,
          sessionId: paymentData.sessionId
        });

        const sessionDoc = await db.collection("sessions").doc(paymentData.sessionId).get();
        
        if (!sessionDoc.exists) {
          logger.error(`[NOTIFICATION] Session ${paymentData.sessionId} not found for payment ${paymentId}`);
        } else {
          logger.info(`[NOTIFICATION] Session found: ${sessionDoc.id}`);
        }

        let payerDoc;
        let chefDoc;
        try {
          logger.info(`[NOTIFICATION] Fetching user data for payer ${paymentData.payerId} and chef ${paymentData.chefId}`);
          payerDoc = await auth.getUser(paymentData.payerId);
          chefDoc = await auth.getUser(paymentData.chefId);
          logger.info(`[NOTIFICATION] User data fetched - payerEmail: ${payerDoc.email}, chefEmail: ${chefDoc.email}`);
        } catch (error: any) {
          logger.error(`[NOTIFICATION] Error getting user data for notifications: ${error.message}`, {
            payerId: paymentData.payerId,
            chefId: paymentData.chefId,
            error: error.message,
            stack: error.stack
          });
        }

        // Send notifications (wrapped in try-catch to not block webhook response)
        logger.info(`[NOTIFICATION] Attempting to send notifications`, {
          sessionExists: sessionDoc.exists,
          hasPayerDoc: !!payerDoc,
          payerEmail: payerDoc?.email,
          hasChefDoc: !!chefDoc,
          chefEmail: chefDoc?.email
        });

        try {
          if (sessionDoc.exists && payerDoc && payerDoc.email) {
            logger.info(`[NOTIFICATION] Conditions met, proceeding with notification sending`);
            const sessionData = sessionDoc.data() as SessionData;
            const chefProfileQuery = await db
              .collection("chefProfiles")
              .where("userId", "==", paymentData.chefId)
              .limit(1)
              .get();
            const chefName = chefProfileQuery.empty 
              ? "Chef" 
              : (chefProfileQuery.docs[0].data() as any).displayName || "Chef";

            // Send payment confirmation to fan
            logger.info(`Sending payment confirmation notification to ${payerDoc.email}`);
            await sendNotification(
              paymentData.payerId,
              "payment_confirmation",
              paymentData.sessionId,
              async () => {
                await emailService.sendPaymentConfirmation(
                  payerDoc.email!,
                  sessionData.title,
                  sessionData.startDate,
                  chefName,
                  sessionData.locationType,
                  sessionData.address,
                  paymentData.amount.totalAmount,
                  paymentData.amount.currency
                );
              }
            );

            // Send new attendee notification to chef
            if (chefDoc && chefDoc.email) {
              logger.info(`Sending new attendee notification to chef ${chefDoc.email}`);
              const attendeeName = payerDoc.displayName || payerDoc.email.split("@")[0];
              await sendNotification(
                paymentData.chefId,
                "new_attendee",
                paymentData.sessionId,
                async () => {
                  await emailService.sendNewAttendeeNotification(
                    chefDoc.email!,
                    sessionData.title,
                    attendeeName,
                    sessionData.startDate,
                    paymentData.amount.totalAmount,
                    paymentData.amount.currency
                  );
                }
              );

              // Check if session is fully booked
              const attendeesQuery = await db
                .collection("sessionAttendees")
                .where("sessionId", "==", paymentData.sessionId)
                .where("status", "==", "joined")
                .get();

              if (attendeesQuery.size >= sessionData.maxGuests) {
                await sendNotification(
                  paymentData.chefId,
                  "session_fully_booked",
                  paymentData.sessionId,
                  async () => {
                    await emailService.sendSessionFullyBooked(
                      chefDoc.email!,
                      sessionData.title,
                      sessionData.startDate,
                      sessionData.maxGuests
                    );
                  }
                );
              }
            }
          } else {
            logger.warn(`[NOTIFICATION] Cannot send notifications - conditions not met`, {
              sessionExists: sessionDoc.exists,
              hasPayerDoc: !!payerDoc,
              payerEmail: payerDoc?.email,
              hasChefDoc: !!chefDoc,
              chefEmail: chefDoc?.email
            });
          }
        } catch (notificationError: any) {
          logger.error("[NOTIFICATION] Error sending notifications (non-blocking)", {
            error: notificationError.message,
            stack: notificationError.stack,
            paymentId,
            payerId: paymentData.payerId,
            chefId: paymentData.chefId
          });
        }

        logger.info(`Payment ${paymentId} confirmed for user ${paymentData.payerId}`, {
          sessionExists: sessionDoc.exists,
          payerEmail: payerDoc?.email,
          chefEmail: chefDoc?.email
        });
        res.status(200).send("OK");
        return;
        } catch (error: any) {
          logger.error("Error processing checkout.session.completed", {
            error: error.message,
            stack: error.stack,
            paymentId: session.metadata?.paymentId
          });
          // Return 200 to prevent infinite retries
          res.status(200).send("OK");
          return;
        }
    } else if (event.type === "charge.refunded") {
      const charge = event.data.object as Stripe.Charge;

      try {
        // Find payment by payment intent
        const paymentQuery = await db
          .collection("payments")
          .where("stripePaymentIntentId", "==", charge.payment_intent as string)
          .limit(1)
          .get();

        if (!paymentQuery.empty) {
          const paymentDoc = paymentQuery.docs[0];
          const paymentData = paymentDoc.data() as PaymentData;

          if (paymentData.status !== "refunded") {
            await paymentDoc.ref.update({
              status: "refunded",
              refundedAt: admin.firestore.FieldValue.serverTimestamp(),
              stripeRefundId: charge.refunds?.data?.[0]?.id || undefined,
              refundReason: "Stripe refund",
            });

            // Update attendance - release seat
            const attendanceDoc = await db
              .collection("sessionAttendees")
              .doc(paymentData.attendanceId)
              .get();
            if (attendanceDoc.exists) {
              await attendanceDoc.ref.update({
                status: "canceled",
                canceledAt: admin.firestore.FieldValue.serverTimestamp(),
              });
            }

            logger.info(`Payment ${paymentDoc.id} refunded`);
          }
        }
      } catch (error: any) {
        logger.error("Error processing charge.refunded", error);
      }
    }

    res.status(200).send("OK");
  }
);

/**
 * Process refund for a payment
 */
export const processRefund = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {paymentId, reason} = request.data as {paymentId: string; reason?: string};

    if (!paymentId) {
      throw new HttpsError("invalid-argument", "Payment ID is required");
    }

    // Get payment
    const paymentDoc = await db.collection("payments").doc(paymentId).get();
    if (!paymentDoc.exists) {
      throw new HttpsError("not-found", "Payment not found");
    }

    const paymentData = paymentDoc.data() as PaymentData;

    // Check permissions: payer or chef can refund
    if (paymentData.payerId !== auth.uid && paymentData.chefId !== auth.uid) {
      throw new HttpsError("permission-denied", "You don't have permission to refund this payment");
    }

    if (paymentData.status !== "paid") {
      throw new HttpsError("failed-precondition", "Only paid payments can be refunded");
    }

    if (!paymentData.stripePaymentIntentId) {
      throw new HttpsError("failed-precondition", "Payment intent not found");
    }

    // Get session to check cancellation policy
    const sessionDoc = await db.collection("sessions").doc(paymentData.sessionId).get();
    if (sessionDoc.exists) {
      const sessionData = sessionDoc.data() as SessionData;
      const sessionStart = sessionData.startDate.toMillis();
      const now = Date.now();
      const hoursUntilSession = (sessionStart - now) / (1000 * 60 * 60);

      // Example: Full refund if more than 48 hours before session
      if (hoursUntilSession < 48 && paymentData.payerId === auth.uid) {
        throw new HttpsError(
          "failed-precondition",
          "Refunds are only available more than 48 hours before the session"
        );
      }
    }

    // Process refund via Stripe
    const refund = await getStripe().refunds.create({
      payment_intent: paymentData.stripePaymentIntentId,
      reason: (reason as Stripe.RefundCreateParams.Reason) || "requested_by_customer",
    });

    // Update payment status
    await paymentDoc.ref.update({
      status: "refunded",
      refundedAt: admin.firestore.FieldValue.serverTimestamp(),
      stripeRefundId: refund.id,
      refundReason: reason || "Requested refund",
    });

    // Update attendance - release seat
    const attendanceDoc = await db
      .collection("sessionAttendees")
      .doc(paymentData.attendanceId)
      .get();
    if (attendanceDoc.exists) {
      await attendanceDoc.ref.update({
        status: "canceled",
        canceledAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      // Decrement session capacity
      await db
        .collection("sessions")
        .doc(paymentData.sessionId)
        .update({
          currentAttendees: admin.firestore.FieldValue.increment(-1),
        });
    }

    logger.info(`Refund processed for payment ${paymentId}`);

    return {success: true, refundId: refund.id};
  } catch (error: any) {
    logger.error("Process refund error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    if (error.type === "StripeInvalidRequestError") {
      throw new HttpsError("invalid-argument", error.message || "Invalid refund request");
    }
    throw new HttpsError("internal", error.message || "Failed to process refund");
  }
});

/**
 * Get payment details for a user
 */
export const getPayment = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {paymentId} = request.data as {paymentId: string};

    if (!paymentId) {
      throw new HttpsError("invalid-argument", "Payment ID is required");
    }

    const paymentDoc = await db.collection("payments").doc(paymentId).get();
    if (!paymentDoc.exists) {
      throw new HttpsError("not-found", "Payment not found");
    }

    const paymentData = paymentDoc.data() as PaymentData;

    // Check permissions: payer or chef can view
    if (paymentData.payerId !== auth.uid && paymentData.chefId !== auth.uid) {
      throw new HttpsError("permission-denied", "You don't have permission to view this payment");
    }

    return {
      id: paymentDoc.id,
      ...paymentData,
      createdAt: paymentData.createdAt,
      paidAt: paymentData.paidAt,
      refundedAt: paymentData.refundedAt,
    };
  } catch (error: any) {
    logger.error("Get payment error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get payment");
  }
});

/**
 * Get all payments for a user (as payer or chef)
 */
export const getUserPayments = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {role} = request.data as {role?: "payer" | "chef"};

    let paymentsQuery: admin.firestore.Query;

    if (role === "chef") {
      paymentsQuery = db
        .collection("payments")
        .where("chefId", "==", auth.uid)
        .orderBy("createdAt", "desc");
    } else {
      paymentsQuery = db
        .collection("payments")
        .where("payerId", "==", auth.uid)
        .orderBy("createdAt", "desc");
    }

    const paymentsSnapshot = await paymentsQuery.limit(50).get();

    const payments = paymentsSnapshot.docs.map((doc) => {
      const data = doc.data() as PaymentData;
      // Serialize Timestamps for consistent frontend parsing
      return {
        id: doc.id,
        ...data,
        amount: data.amount,
        createdAt: data.createdAt?.seconds
          ? { seconds: data.createdAt.seconds, nanoseconds: data.createdAt.nanoseconds }
          : data.createdAt,
        paidAt: data.paidAt?.seconds
          ? { seconds: data.paidAt.seconds, nanoseconds: data.paidAt.nanoseconds }
          : data.paidAt,
        refundedAt: data.refundedAt?.seconds
          ? { seconds: data.refundedAt.seconds, nanoseconds: data.refundedAt.nanoseconds }
          : data.refundedAt,
      };
    });

    return payments;
  } catch (error: any) {
    logger.error("Get user payments error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get payments");
  }
});

/**
 * Scheduled function to send session reminders (24 hours before)
 * Runs every hour
 */
export const send24HourReminders = onSchedule(
  {
    schedule: "every 1 hours",
    timeZone: "UTC",
  },
  async () => {
    try {
      const now = admin.firestore.Timestamp.now();
      const oneDayFromNow = admin.firestore.Timestamp.fromMillis(
        now.toMillis() + 24 * 60 * 60 * 1000
      );

      // Find sessions starting in ~24 hours (within 1 hour window)
      const sessionsQuery = await db
        .collection("sessions")
        .where("status", "==", "published")
        .where("startDate", ">=", now)
        .where("startDate", "<=", oneDayFromNow)
        .get();

      logger.info(`Found ${sessionsQuery.size} sessions for 24h reminders`);

      for (const sessionDoc of sessionsQuery.docs) {
        const sessionData = sessionDoc.data() as SessionData;
        const sessionStart = sessionData.startDate.toMillis();
        const hoursUntil = (sessionStart - now.toMillis()) / (1000 * 60 * 60);

        // Only send if between 23-25 hours before (1 hour window)
        if (hoursUntil >= 23 && hoursUntil <= 25) {
          // Get all paid attendees
          const attendeesQuery = await db
            .collection("sessionAttendees")
            .where("sessionId", "==", sessionDoc.id)
            .where("status", "==", "joined")
            .get();

          // Get payments for these attendees
          const paymentsQuery = await db
            .collection("payments")
            .where("sessionId", "==", sessionDoc.id)
            .where("status", "==", "paid")
            .get();

          const paidAttendeeIds = new Set(
            paymentsQuery.docs.map((doc) => doc.data().attendanceId)
          );

          // Send reminders to paid attendees
          for (const attendeeDoc of attendeesQuery.docs) {
            if (paidAttendeeIds.has(attendeeDoc.id)) {
              const attendeeData = attendeeDoc.data();
              const userDoc = await auth.getUser(attendeeData.userId);
              const chefProfileQuery = await db
                .collection("chefProfiles")
                .where("userId", "==", sessionData.chefId)
                .limit(1)
                .get();
              const chefName = chefProfileQuery.empty
                ? "Chef"
                : (chefProfileQuery.docs[0].data() as any).displayName || "Chef";

              // Check if reminder already sent
              const existingNotification = await db
                .collection("notifications")
                .where("userId", "==", attendeeData.userId)
                .where("sessionId", "==", sessionDoc.id)
                .where("type", "==", "session_reminder_24h")
                .limit(1)
                .get();

              if (existingNotification.empty && userDoc.email) {
                await sendNotification(
                  attendeeData.userId,
                  "session_reminder_24h",
                  sessionDoc.id,
                  async () => {
                    await emailService.sendSessionReminder(
                      userDoc.email!,
                      sessionData.title,
                      sessionData.startDate,
                      chefName,
                      sessionData.locationType,
                      sessionData.address,
                      24
                    );
                  }
                );
              }
            }
          }

          // Send reminder to chef
          const chefDoc = await auth.getUser(sessionData.chefId);
          const attendeesCount = attendeesQuery.size;
          const existingChefNotification = await db
            .collection("notifications")
            .where("userId", "==", sessionData.chefId)
            .where("sessionId", "==", sessionDoc.id)
            .where("type", "==", "session_approaching")
            .limit(1)
            .get();

          if (existingChefNotification.empty && chefDoc.email) {
            await sendNotification(
              sessionData.chefId,
              "session_approaching",
              sessionDoc.id,
              async () => {
                await emailService.sendSessionApproaching(
                  chefDoc.email!,
                  sessionData.title,
                  sessionData.startDate,
                  attendeesCount,
                  sessionData.maxGuests
                );
              }
            );
          }
        }
      }
    } catch (error: any) {
      logger.error("Error sending 24h reminders", error);
    }
  }
);

/**
 * Scheduled function to send session reminders (2 hours before)
 * Runs every 15 minutes
 */
export const send2HourReminders = onSchedule(
  {
    schedule: "every 15 minutes",
    timeZone: "UTC",
  },
  async () => {
    try {
      const now = admin.firestore.Timestamp.now();
      const twoHoursFromNow = admin.firestore.Timestamp.fromMillis(
        now.toMillis() + 2 * 60 * 60 * 1000
      );

      // Find sessions starting in ~2 hours (within 15 minute window)
      const sessionsQuery = await db
        .collection("sessions")
        .where("status", "==", "published")
        .where("startDate", ">=", now)
        .where("startDate", "<=", twoHoursFromNow)
        .get();

      logger.info(`Found ${sessionsQuery.size} sessions for 2h reminders`);

      for (const sessionDoc of sessionsQuery.docs) {
        const sessionData = sessionDoc.data() as SessionData;
        const sessionStart = sessionData.startDate.toMillis();
        const hoursUntil = (sessionStart - now.toMillis()) / (1000 * 60 * 60);

        // Only send if between 1.75-2.25 hours before (30 minute window)
        if (hoursUntil >= 1.75 && hoursUntil <= 2.25) {
          // Get all paid attendees
          const attendeesQuery = await db
            .collection("sessionAttendees")
            .where("sessionId", "==", sessionDoc.id)
            .where("status", "==", "joined")
            .get();

          const paymentsQuery = await db
            .collection("payments")
            .where("sessionId", "==", sessionDoc.id)
            .where("status", "==", "paid")
            .get();

          const paidAttendeeIds = new Set(
            paymentsQuery.docs.map((doc) => doc.data().attendanceId)
          );

          // Send reminders to paid attendees
          for (const attendeeDoc of attendeesQuery.docs) {
            if (paidAttendeeIds.has(attendeeDoc.id)) {
              const attendeeData = attendeeDoc.data();
              const userDoc = await auth.getUser(attendeeData.userId);
              const chefProfileQuery = await db
                .collection("chefProfiles")
                .where("userId", "==", sessionData.chefId)
                .limit(1)
                .get();
              const chefName = chefProfileQuery.empty
                ? "Chef"
                : (chefProfileQuery.docs[0].data() as any).displayName || "Chef";

              // Check if reminder already sent
              const existingNotification = await db
                .collection("notifications")
                .where("userId", "==", attendeeData.userId)
                .where("sessionId", "==", sessionDoc.id)
                .where("type", "==", "session_reminder_2h")
                .limit(1)
                .get();

              if (existingNotification.empty && userDoc.email) {
                await sendNotification(
                  attendeeData.userId,
                  "session_reminder_2h",
                  sessionDoc.id,
                  async () => {
                    await emailService.sendSessionReminder(
                      userDoc.email!,
                      sessionData.title,
                      sessionData.startDate,
                      chefName,
                      sessionData.locationType,
                      sessionData.address,
                      2
                    );
                  }
                );
              }
            }
          }
        }
      }
    } catch (error: any) {
      logger.error("Error sending 2h reminders", error);
    }
  }
);

/**
 * Scheduled function to send session completion follow-up notifications
 * Runs every hour
 */
export const sendCompletionNotifications = onSchedule(
  {
    schedule: "every 1 hours",
    timeZone: "UTC",
  },
  async () => {
    try {
      const now = admin.firestore.Timestamp.now();
      const oneHourAgo = admin.firestore.Timestamp.fromMillis(
        now.toMillis() - 60 * 60 * 1000
      );

      // Find sessions that ended in the last hour
      const sessionsQuery = await db
        .collection("sessions")
        .where("status", "==", "published")
        .where("startDate", "<=", oneHourAgo)
        .get();

      logger.info(`Found ${sessionsQuery.size} sessions to check for completion`);

      for (const sessionDoc of sessionsQuery.docs) {
        const sessionData = sessionDoc.data() as SessionData;
        const sessionEnd = sessionData.startDate.toMillis() + sessionData.duration * 60 * 1000;
        const hoursSinceEnd = (now.toMillis() - sessionEnd) / (1000 * 60 * 60);

        // Only send if session ended in the last hour (0-1 hours ago)
        if (hoursSinceEnd >= 0 && hoursSinceEnd <= 1) {
          // Mark session as completed
          await sessionDoc.ref.update({
            status: "completed",
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
          });

          // Get all paid attendees
          const attendeesQuery = await db
            .collection("sessionAttendees")
            .where("sessionId", "==", sessionDoc.id)
            .where("status", "==", "joined")
            .get();

          const paymentsQuery = await db
            .collection("payments")
            .where("sessionId", "==", sessionDoc.id)
            .where("status", "==", "paid")
            .get();

          const paidAttendeeIds = new Set(
            paymentsQuery.docs.map((doc) => doc.data().attendanceId)
          );

          const chefProfileQuery = await db
            .collection("chefProfiles")
            .where("userId", "==", sessionData.chefId)
            .limit(1)
            .get();
          const chefName = chefProfileQuery.empty
            ? "Chef"
            : (chefProfileQuery.docs[0].data() as any).displayName || "Chef";

          // Send completion notifications to paid attendees
          for (const attendeeDoc of attendeesQuery.docs) {
            if (paidAttendeeIds.has(attendeeDoc.id)) {
              const attendeeData = attendeeDoc.data();
              const userDoc = await auth.getUser(attendeeData.userId);

              // Check if completion notification already sent
              const existingNotification = await db
                .collection("notifications")
                .where("userId", "==", attendeeData.userId)
                .where("sessionId", "==", sessionDoc.id)
                .where("type", "==", "session_completed")
                .limit(1)
                .get();

              if (existingNotification.empty && userDoc.email) {
                await sendNotification(
                  attendeeData.userId,
                  "session_completed",
                  sessionDoc.id,
                  async () => {
                    await emailService.sendSessionCompleted(
                      userDoc.email!,
                      sessionData.title,
                      chefName
                    );
                  }
                );
              }
            }
          }
        }
      }
    } catch (error: any) {
      logger.error("Error sending completion notifications", error);
    }
  }
);

// ============================================================================
// REVIEWS & REPUTATION SYSTEM
// ============================================================================

/**
 * Review window duration in days (reviews can be submitted within this window after session ends)
 */
const REVIEW_WINDOW_DAYS = 7;

/**
 * Create a review for a completed session
 * Eligibility checks:
 * - User must have paid for the session
 * - Session must be completed
 * - Review must be submitted within the review window
 * - User can only review once per session
 */
export const createReview = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const data = request.data as {
      sessionId: string;
      rating: number;
      whatStoodOut?: string;
      asDescribed?: string;
      wouldAttendAgain?: string;
      privateFeedback?: string;
    };

    const {sessionId, rating, whatStoodOut, asDescribed, wouldAttendAgain, privateFeedback} = data;

    if (!sessionId || !rating) {
      throw new HttpsError("invalid-argument", "Session ID and rating are required");
    }

    if (rating < 1 || rating > 5 || !Number.isInteger(rating)) {
      throw new HttpsError("invalid-argument", "Rating must be an integer between 1 and 5");
    }

    // Get session
    const sessionDoc = await db.collection("sessions").doc(sessionId).get();
    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;

    // Check review window (7 days after session end)
    const sessionEnd = sessionData.startDate.toMillis() + sessionData.duration * 60 * 1000;
    const now = Date.now();
    const daysSinceEnd = (now - sessionEnd) / (1000 * 60 * 60 * 24);

    // Check if session has ended (either status is "completed" OR session end time has passed)
    const hasSessionEnded = daysSinceEnd >= 0;
    const isSessionCompleted = sessionData.status === "completed";

    if (!hasSessionEnded && !isSessionCompleted) {
      throw new HttpsError(
        "failed-precondition",
        "Reviews can only be submitted for completed sessions or sessions that have ended"
      );
    }

    if (daysSinceEnd < 0) {
      throw new HttpsError("failed-precondition", "Session has not ended yet");
    }

    if (daysSinceEnd > REVIEW_WINDOW_DAYS) {
      throw new HttpsError(
        "failed-precondition",
        `Review window has closed. Reviews must be submitted within ${REVIEW_WINDOW_DAYS} days after session ends.`
      );
    }

    // Check user attended and paid
    const attendanceQuery = await db
      .collection("sessionAttendees")
      .where("sessionId", "==", sessionId)
      .where("userId", "==", auth.uid)
      .where("status", "==", "joined")
      .limit(1)
      .get();

    if (attendanceQuery.empty) {
      throw new HttpsError(
        "permission-denied",
        "You must have attended this session to leave a review"
      );
    }

    const attendanceId = attendanceQuery.docs[0].id;

    // Check payment
    const paymentQuery = await db
      .collection("payments")
      .where("sessionId", "==", sessionId)
      .where("payerId", "==", auth.uid)
      .where("status", "==", "paid")
      .limit(1)
      .get();

    if (paymentQuery.empty) {
      throw new HttpsError(
        "permission-denied",
        "You must have paid for this session to leave a review"
      );
    }

    const paymentId = paymentQuery.docs[0].id;

    // Check if review already exists
    const existingReviewQuery = await db
      .collection("reviews")
      .where("sessionId", "==", sessionId)
      .where("reviewerId", "==", auth.uid)
      .limit(1)
      .get();

    if (!existingReviewQuery.empty) {
      throw new HttpsError("already-exists", "You have already reviewed this session");
    }

    // Create review - only include fields that have values (no undefined)
    const reviewData: any = {
      reviewerId: auth.uid,
      chefId: sessionData.chefId,
      sessionId,
      attendanceId,
      paymentId,
      rating,
      status: "published", // Auto-publish (can be moderated later)
    };

    // Only add optional fields if they have values
    if (whatStoodOut?.trim()) {
      reviewData.whatStoodOut = whatStoodOut.trim();
    }
    if (asDescribed?.trim()) {
      reviewData.asDescribed = asDescribed.trim();
    }
    if (wouldAttendAgain?.trim()) {
      reviewData.wouldAttendAgain = wouldAttendAgain.trim();
    }
    if (privateFeedback?.trim()) {
      reviewData.privateFeedback = privateFeedback.trim();
    }

    const reviewRef = db.collection("reviews").doc();
    const nowTimestamp = admin.firestore.Timestamp.now();
    await reviewRef.set({
      ...reviewData,
      createdAt: nowTimestamp,
      publishedAt: nowTimestamp,
      sessionEndedAt: admin.firestore.Timestamp.fromMillis(sessionEnd),
    });

    // Update chef reputation (async, non-blocking)
    calculateChefReputation(sessionData.chefId).catch((error) => {
      logger.error(`Failed to update reputation for chef ${sessionData.chefId}`, error);
    });

    // Update fan profile stats
    try {
      const fanProfileRef = db.collection("fanProfiles").doc(auth.uid);
      const fanProfile = await fanProfileRef.get();
      if (fanProfile.exists) {
        const currentData = fanProfile.data() as FanProfileData;
        const totalReviews = currentData.reviewsWritten + 1;
        const totalAttended = currentData.attendanceCount || currentData.sessionsAttended;
        const reviewCompletionRate = totalAttended > 0 ? Math.round((totalReviews / totalAttended) * 100) : 0;
        
        await fanProfileRef.update({
          reviewsWritten: admin.firestore.FieldValue.increment(1),
          reviewCompletionRate,
          updatedAt: admin.firestore.Timestamp.now(),
        });
      }
    } catch (error) {
      logger.warn(`Failed to update fan profile for user ${auth.uid}`, error);
      // Don't fail the review if profile update fails
    }

    logger.info(`Review created: ${reviewRef.id} for session ${sessionId} by user ${auth.uid}`);

    const createdReview = await reviewRef.get();
    const createdData = createdReview.data() as ReviewData;
    
    return {
      id: reviewRef.id,
      ...reviewData,
      createdAt: createdData.createdAt,
      sessionEndedAt: createdData.sessionEndedAt,
      publishedAt: createdData.publishedAt,
    };
  } catch (error: any) {
    logger.error("Create review error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to create review");
  }
});

/**
 * Get reviews for a specific session
 */
export const getSessionReviews = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {sessionId} = request.data as {sessionId: string};

    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    // Get published reviews for the session
    const reviewsQuery = await db
      .collection("reviews")
      .where("sessionId", "==", sessionId)
      .where("status", "==", "published")
      .orderBy("createdAt", "desc")
      .limit(50)
      .get();

    const reviews = reviewsQuery.docs.map((doc) => {
      const data = doc.data() as ReviewData;
      return {
        id: doc.id,
        rating: data.rating,
        whatStoodOut: data.whatStoodOut,
        asDescribed: data.asDescribed,
        wouldAttendAgain: data.wouldAttendAgain,
        // Don't include privateFeedback (only chef can see it)
        createdAt: data.createdAt,
        // Get reviewer info (name only, not full profile)
        reviewerId: data.reviewerId,
      };
    });

    // Get reviewer names
    const reviewerIds = [...new Set(reviews.map((r) => r.reviewerId))];
    const reviewerNames: {[key: string]: string} = {};

    for (const reviewerId of reviewerIds) {
      try {
        const userDoc = await admin.auth().getUser(reviewerId);
        reviewerNames[reviewerId] = userDoc.displayName || userDoc.email?.split("@")[0] || "Anonymous";
      } catch (error) {
        reviewerNames[reviewerId] = "Anonymous";
      }
    }

    return reviews.map((review) => ({
      ...review,
      reviewerName: reviewerNames[review.reviewerId] || "Anonymous",
    }));
  } catch (error: any) {
    logger.error("Get session reviews error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get reviews");
  }
});

/**
 * Get reviews for a chef (all their sessions)
 */
export const getChefReviews = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {chefId} = request.data as {chefId: string};

    if (!chefId) {
      throw new HttpsError("invalid-argument", "Chef ID is required");
    }

    // Get published reviews for the chef
    const reviewsQuery = await db
      .collection("reviews")
      .where("chefId", "==", chefId)
      .where("status", "==", "published")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const reviews = reviewsQuery.docs.map((doc) => {
      const data = doc.data() as ReviewData;
      return {
        id: doc.id,
        sessionId: data.sessionId,
        rating: data.rating,
        whatStoodOut: data.whatStoodOut,
        asDescribed: data.asDescribed,
        wouldAttendAgain: data.wouldAttendAgain,
        createdAt: data.createdAt,
        reviewerId: data.reviewerId,
      };
    });

    // Get session titles and reviewer names
    const sessionIds = [...new Set(reviews.map((r) => r.sessionId))];
    const reviewerIds = [...new Set(reviews.map((r) => r.reviewerId))];

    const sessionTitles: {[key: string]: string} = {};
    const reviewerNames: {[key: string]: string} = {};

    for (const sessionId of sessionIds) {
      const sessionDoc = await db.collection("sessions").doc(sessionId).get();
      if (sessionDoc.exists) {
        sessionTitles[sessionId] = (sessionDoc.data() as SessionData).title;
      }
    }

    for (const reviewerId of reviewerIds) {
      try {
        const userDoc = await admin.auth().getUser(reviewerId);
        reviewerNames[reviewerId] = userDoc.displayName || userDoc.email?.split("@")[0] || "Anonymous";
      } catch (error) {
        reviewerNames[reviewerId] = "Anonymous";
      }
    }

    return reviews.map((review) => ({
      ...review,
      sessionTitle: sessionTitles[review.sessionId] || "Session",
      reviewerName: reviewerNames[review.reviewerId] || "Anonymous",
    }));
  } catch (error: any) {
    logger.error("Get chef reviews error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get reviews");
  }
});

/**
 * Get private feedback for a chef (only chef can see their own private feedback)
 */
export const getChefPrivateFeedback = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Get reviews with private feedback for this chef
    const reviewsQuery = await db
      .collection("reviews")
      .where("chefId", "==", auth.uid)
      .where("status", "==", "published")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();

    const feedback = reviewsQuery.docs
      .map((doc) => {
        const data = doc.data() as ReviewData;
        if (!data.privateFeedback) return null;
        return {
          id: doc.id,
          sessionId: data.sessionId,
          privateFeedback: data.privateFeedback,
          createdAt: data.createdAt,
          reviewerId: data.reviewerId,
        };
      })
      .filter((f) => f !== null);

    // Get session titles and reviewer names
    const sessionIds = [...new Set(feedback.map((f) => f!.sessionId))];
    const reviewerIds = [...new Set(feedback.map((f) => f!.reviewerId))];

    const sessionTitles: {[key: string]: string} = {};
    const reviewerNames: {[key: string]: string} = {};

    for (const sessionId of sessionIds) {
      const sessionDoc = await db.collection("sessions").doc(sessionId).get();
      if (sessionDoc.exists) {
        sessionTitles[sessionId] = (sessionDoc.data() as SessionData).title;
      }
    }

    for (const reviewerId of reviewerIds) {
      try {
        const userDoc = await admin.auth().getUser(reviewerId);
        reviewerNames[reviewerId] = userDoc.displayName || userDoc.email?.split("@")[0] || "Anonymous";
      } catch (error) {
        reviewerNames[reviewerId] = "Anonymous";
      }
    }

    return feedback.map((f) => ({
      ...f!,
      sessionTitle: sessionTitles[f!.sessionId] || "Session",
      reviewerName: reviewerNames[f!.reviewerId] || "Anonymous",
    }));
  } catch (error: any) {
    logger.error("Get chef private feedback error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get private feedback");
  }
});

/**
 * Calculate and update chef reputation
 * Reputation is weighted by:
 * - Recency (more recent reviews weighted higher)
 * - Attendance size (larger sessions weighted higher)
 */
async function calculateChefReputation(chefId: string): Promise<void> {
  try {
    const reviewsQuery = await db
      .collection("reviews")
      .where("chefId", "==", chefId)
      .where("status", "==", "published")
      .get();

    if (reviewsQuery.empty) {
      // No reviews yet - set default reputation
      const chefProfileQuery = await db
        .collection("chefProfiles")
        .where("userId", "==", chefId)
        .limit(1)
        .get();

      if (!chefProfileQuery.empty) {
        await chefProfileQuery.docs[0].ref.update({
          reputation: {
            averageRating: 0,
            totalReviews: 0,
            lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
          },
        });
      }
      return;
    }

    const now = Date.now();
    let totalWeightedRating = 0;
    let totalWeight = 0;
    let totalReviews = 0;

    // Get session data for attendance size weighting
    const sessionIds = [...new Set(reviewsQuery.docs.map((doc) => doc.data().sessionId))];
    const sessionSizes: {[key: string]: number} = {};

    for (const sessionId of sessionIds) {
      const sessionDoc = await db.collection("sessions").doc(sessionId).get();
      if (sessionDoc.exists) {
        // Get actual attendance count
        const attendeesQuery = await db
          .collection("sessionAttendees")
          .where("sessionId", "==", sessionId)
          .where("status", "==", "joined")
          .get();
        sessionSizes[sessionId] = attendeesQuery.size;
      }
    }

    for (const reviewDoc of reviewsQuery.docs) {
      const reviewData = reviewDoc.data() as ReviewData;
      totalReviews++;

      // Recency weight: reviews from last 30 days get full weight, older reviews decay
      const daysSinceReview = (now - reviewData.createdAt.toMillis()) / (1000 * 60 * 60 * 24);
      const recencyWeight = Math.max(0.5, 1 - daysSinceReview / 180); // Decay over 6 months

      // Attendance size weight: larger sessions weighted more (capped at 2x)
      const attendanceSize = sessionSizes[reviewData.sessionId] || 1;
      const sizeWeight = Math.min(2, 1 + (attendanceSize - 1) / 10); // 1x for 1 person, up to 2x for 10+ people

      const weight = recencyWeight * sizeWeight;
      totalWeightedRating += reviewData.rating * weight;
      totalWeight += weight;
    }

    const averageRating = totalWeight > 0 ? totalWeightedRating / totalWeight : 0;

    // Update chef profile
    const chefProfileQuery = await db
      .collection("chefProfiles")
      .where("userId", "==", chefId)
      .limit(1)
      .get();

    if (!chefProfileQuery.empty) {
      await chefProfileQuery.docs[0].ref.update({
        reputation: {
          averageRating: Math.round(averageRating * 100) / 100, // Round to 2 decimal places
          totalReviews,
          lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        },
      });

      logger.info(`Updated reputation for chef ${chefId}: ${averageRating.toFixed(2)} (${totalReviews} reviews)`);
    }
  } catch (error: any) {
    logger.error(`Error calculating reputation for chef ${chefId}`, error);
    throw error;
  }
}

/**
 * Get chef earnings summary with payout eligibility
 */
export const getChefEarnings = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Get all payments for this chef
    const paymentsQuery = await db
      .collection("payments")
      .where("chefId", "==", auth.uid)
      .orderBy("createdAt", "desc")
      .get();

    let totalEarnings = 0;
    let pendingPayouts = 0;
    let scheduledPayouts = 0;
    let paidOut = 0;
    let totalPlatformFees = 0;
    let totalRevenue = 0;
    let refundedAmount = 0;
    let eligibleForPayout = 0;

    const now = Date.now();

    for (const paymentDoc of paymentsQuery.docs) {
      const payment = paymentDoc.data() as PaymentData;
      
      if (payment.status === "paid") {
        const payoutAmount = payment.chefPayoutAmount || 0;
        const platformFee = payment.amount?.platformFee || 0;
        const basePrice = payment.amount?.basePrice || 0;

        totalEarnings += payoutAmount;
        totalPlatformFees += platformFee;
        totalRevenue += basePrice;

        if (payment.chefPayoutStatus === "pending_payout") {
          pendingPayouts += payoutAmount;
          
          // Check if eligible for payout (48h after session completion)
          const sessionDoc = await db.collection("sessions").doc(payment.sessionId).get();
          if (sessionDoc.exists) {
            const sessionData = sessionDoc.data() as SessionData;
            const sessionEnd = sessionData.startDate.toMillis() + (sessionData.duration * 60 * 1000);
            const hoursSinceEnd = (now - sessionEnd) / (1000 * 60 * 60);
            
            // Check if session is completed and 48h have passed
            if ((sessionData.status === "completed" || sessionEnd <= now) && hoursSinceEnd >= PAYOUT_DELAY_HOURS) {
              // Check for disputes (no disputes collection yet, but placeholder)
              const hasDispute = false; // TODO: Check disputes collection
              
              if (!hasDispute) {
                eligibleForPayout += payoutAmount;
              }
            }
          }
        } else if (payment.chefPayoutStatus === "scheduled") {
          scheduledPayouts += payoutAmount;
        } else if (payment.chefPayoutStatus === "paid_out") {
          paidOut += payoutAmount;
        }
      } else if (payment.status === "refunded") {
        refundedAmount += payment.chefPayoutAmount || 0;
      }
    }

    const netPayable = pendingPayouts + scheduledPayouts;
    const canPayout = netPayable >= MINIMUM_PAYOUT_THRESHOLD;

    return {
      totalEarnings,
      pendingPayouts,
      scheduledPayouts,
      paidOut,
      totalPlatformFees,
      totalRevenue,
      refundedAmount,
      netPayable,
      eligibleForPayout,
      canPayout,
      minimumThreshold: MINIMUM_PAYOUT_THRESHOLD,
      payoutDelayHours: PAYOUT_DELAY_HOURS,
    };
  } catch (error: any) {
    logger.error("Get chef earnings error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get earnings");
  }
});

/**
 * Schedule payouts for eligible payments (manual trigger or scheduled)
 */
export const schedulePayouts = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {chefId} = request.data as {chefId?: string};
    const targetChefId = chefId || auth.uid;

    // Get all pending payouts for this chef
    const paymentsQuery = await db
      .collection("payments")
      .where("chefId", "==", targetChefId)
      .where("status", "==", "paid")
      .where("chefPayoutStatus", "==", "pending_payout")
      .get();

    const now = Date.now();
    let scheduledCount = 0;
    let totalAmount = 0;
    const reasons: string[] = [];

    logger.info(`[schedulePayouts] Found ${paymentsQuery.docs.length} pending payouts for chef ${targetChefId}`);

    for (const paymentDoc of paymentsQuery.docs) {
      const payment = paymentDoc.data() as PaymentData;
      
      // Get session to check completion time
      const sessionDoc = await db.collection("sessions").doc(payment.sessionId).get();
      if (!sessionDoc.exists) {
        logger.warn(`[schedulePayouts] Session ${payment.sessionId} not found for payment ${paymentDoc.id}`);
        reasons.push(`Payment ${paymentDoc.id}: Session not found`);
        continue;
      }

      const sessionData = sessionDoc.data() as SessionData;
      const sessionEnd = sessionData.startDate.toMillis() + (sessionData.duration * 60 * 1000);
      const hoursSinceEnd = (now - sessionEnd) / (1000 * 60 * 60);
      const sessionEnded = sessionData.status === "completed" || sessionEnd <= now;

      logger.info(`[schedulePayouts] Checking payment ${paymentDoc.id}`, {
        paymentId: paymentDoc.id,
        sessionStatus: sessionData.status,
        sessionEnd: new Date(sessionEnd).toISOString(),
        sessionEnded,
        hoursSinceEnd: hoursSinceEnd.toFixed(2),
        requiredHours: PAYOUT_DELAY_HOURS,
        eligible: sessionEnded && hoursSinceEnd >= PAYOUT_DELAY_HOURS,
      });

      // Check if eligible: session completed and 48h passed
      if (sessionEnded && hoursSinceEnd >= PAYOUT_DELAY_HOURS) {
        // Check for disputes (placeholder)
        const hasDispute = false; // TODO: Check disputes collection
        
        if (!hasDispute) {
          await paymentDoc.ref.update({
            chefPayoutStatus: "scheduled",
            payoutScheduledAt: admin.firestore.FieldValue.serverTimestamp(),
          });
          
          scheduledCount++;
          totalAmount += payment.chefPayoutAmount || 0;
          logger.info(`[schedulePayouts] Scheduled payment ${paymentDoc.id}`, {
            paymentId: paymentDoc.id,
            amount: payment.chefPayoutAmount,
          });
        } else {
          reasons.push(`Payment ${paymentDoc.id}: Has dispute`);
        }
      } else {
        if (!sessionEnded) {
          reasons.push(`Payment ${paymentDoc.id}: Session not ended yet (status: ${sessionData.status}, ends: ${new Date(sessionEnd).toISOString()})`);
        } else if (hoursSinceEnd < PAYOUT_DELAY_HOURS) {
          const remainingHours = (PAYOUT_DELAY_HOURS - hoursSinceEnd).toFixed(1);
          reasons.push(`Payment ${paymentDoc.id}: ${remainingHours} hours remaining before payout delay (${hoursSinceEnd.toFixed(1)}/${PAYOUT_DELAY_HOURS} hours)`);
        }
      }
    }

    logger.info(`Scheduled ${scheduledCount} payouts for chef ${targetChefId}, total: $${totalAmount}`, {
      scheduledCount,
      totalAmount,
      reasons: reasons.length > 0 ? reasons : undefined,
    });

    return {
      scheduledCount,
      totalAmount,
      message: `Scheduled ${scheduledCount} payout(s) totaling $${totalAmount.toFixed(2)}`,
      reasons: reasons.length > 0 ? reasons : undefined,
      pendingCount: paymentsQuery.docs.length,
    };
  } catch (error: any) {
    logger.error("Schedule payouts error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to schedule payouts");
  }
});

/**
 * Process manual payout (mark as paid_out)
 * This is for manual payout processing by platform admins
 */
export const processPayout = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {paymentIds, chefId} = request.data as {paymentIds: string[]; chefId?: string};
    
    if (!paymentIds || !Array.isArray(paymentIds) || paymentIds.length === 0) {
      throw new HttpsError("invalid-argument", "Payment IDs are required");
    }

    const targetChefId = chefId || auth.uid;
    let processedCount = 0;
    let totalAmount = 0;

    for (const paymentId of paymentIds) {
      const paymentDoc = await db.collection("payments").doc(paymentId).get();
      
      if (!paymentDoc.exists) {
        logger.warn(`Payment ${paymentId} not found`);
        continue;
      }

      const payment = paymentDoc.data() as PaymentData;
      
      // Verify chef ownership
      if (payment.chefId !== targetChefId) {
        logger.warn(`Payment ${paymentId} does not belong to chef ${targetChefId}`);
        continue;
      }

      // Only process scheduled or pending payouts
      if (payment.chefPayoutStatus !== "scheduled" && payment.chefPayoutStatus !== "pending_payout") {
        logger.warn(`Payment ${paymentId} is not eligible for payout (status: ${payment.chefPayoutStatus})`);
        continue;
      }

      if (payment.status !== "paid") {
        logger.warn(`Payment ${paymentId} is not paid (status: ${payment.status})`);
        continue;
      }

      await paymentDoc.ref.update({
        chefPayoutStatus: "paid_out",
        payoutPaidAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      processedCount++;
      totalAmount += payment.chefPayoutAmount || 0;
    }

    logger.info(`Processed ${processedCount} payouts for chef ${targetChefId}, total: $${totalAmount}`);

    return {
      processedCount,
      totalAmount,
      message: `Processed ${processedCount} payout(s) totaling $${totalAmount.toFixed(2)}`,
    };
  } catch (error: any) {
    logger.error("Process payout error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to process payout");
  }
});

/**
 * Scheduled function to automatically schedule eligible payouts
 * Runs daily at 2 AM UTC
 */
export const autoSchedulePayouts = onSchedule(
  {
    schedule: "every day 02:00",
    timeZone: "UTC",
  },
  async () => {
    try {
      logger.info("Starting automatic payout scheduling");

      // Get all chefs with pending payouts
      const paymentsQuery = await db
        .collection("payments")
        .where("status", "==", "paid")
        .where("chefPayoutStatus", "==", "pending_payout")
        .get();

      const chefIds = new Set<string>();
      paymentsQuery.docs.forEach((doc) => {
        const payment = doc.data() as PaymentData;
        if (payment.chefId) {
          chefIds.add(payment.chefId);
        }
      });

      logger.info(`Found ${chefIds.size} chefs with pending payouts`);

      // Schedule payouts for each chef
      for (const chefId of chefIds) {
        try {
          const chefPaymentsQuery = await db
            .collection("payments")
            .where("chefId", "==", chefId)
            .where("status", "==", "paid")
            .where("chefPayoutStatus", "==", "pending_payout")
            .get();

          const now = Date.now();
          let scheduledCount = 0;

          for (const paymentDoc of chefPaymentsQuery.docs) {
            const payment = paymentDoc.data() as PaymentData;
            
            const sessionDoc = await db.collection("sessions").doc(payment.sessionId).get();
            if (!sessionDoc.exists) continue;

            const sessionData = sessionDoc.data() as SessionData;
            const sessionEnd = sessionData.startDate.toMillis() + (sessionData.duration * 60 * 1000);
            const hoursSinceEnd = (now - sessionEnd) / (1000 * 60 * 60);

            if ((sessionData.status === "completed" || sessionEnd <= now) && hoursSinceEnd >= PAYOUT_DELAY_HOURS) {
              const hasDispute = false; // TODO: Check disputes
              
              if (!hasDispute) {
                await paymentDoc.ref.update({
                  chefPayoutStatus: "scheduled",
                  payoutScheduledAt: admin.firestore.FieldValue.serverTimestamp(),
                });
                scheduledCount++;
              }
            }
          }

          if (scheduledCount > 0) {
            logger.info(`Scheduled ${scheduledCount} payouts for chef ${chefId}`);
          }
        } catch (error: any) {
          logger.error(`Error scheduling payouts for chef ${chefId}`, error);
        }
      }

      logger.info("Completed automatic payout scheduling");
    } catch (error: any) {
      logger.error("Auto schedule payouts error", error);
    }
  }
);

/**
 * Create Stripe Connect account for a chef
 */
export const createStripeConnectAccount = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Check if chef already has a Connect account
    const chefProfileQuery = await db
      .collection("chefProfiles")
      .where("userId", "==", auth.uid)
      .limit(1)
      .get();

    if (chefProfileQuery.empty) {
      throw new HttpsError("not-found", "Chef profile not found");
    }

    const chefProfile = chefProfileQuery.docs[0].data() as ChefProfileData;
    
    if (chefProfile.stripeConnectAccountId) {
      return {
        accountId: chefProfile.stripeConnectAccountId,
        message: "Stripe Connect account already exists",
      };
    }

    // Create Stripe Connect account (Express account type for simplicity)
    let account: Stripe.Account;
    try {
      account = await getStripe().accounts.create({
        type: "express",
        country: "US", // TODO: Get from chef profile or user preference
        email: (await admin.auth().getUser(auth.uid)).email || undefined,
        capabilities: {
          card_payments: {requested: true},
          transfers: {requested: true},
        },
      });
    } catch (stripeError: any) {
      logger.error("Stripe API error creating Connect account", {
        error: stripeError.message,
        type: stripeError.type,
        code: stripeError.code,
      });
      
      // Check for specific Stripe Connect errors
      if (stripeError.type === "StripeInvalidRequestError") {
        if (stripeError.message?.includes("signed up for Connect") || 
            stripeError.code === "account_invalid") {
          throw new HttpsError(
            "failed-precondition",
            "Stripe Connect is not enabled for this account. Please enable Stripe Connect in your Stripe Dashboard: https://dashboard.stripe.com/settings/connect"
          );
        }
        throw new HttpsError("invalid-argument", stripeError.message || "Invalid Stripe Connect request");
      }
      
      // Re-throw Stripe errors with better context
      throw new HttpsError(
        "internal",
        `Stripe error: ${stripeError.message || "Failed to create Connect account"}. Please ensure Stripe Connect is enabled in your Stripe Dashboard.`
      );
    }

    // Store Connect account ID in chef profile
    await chefProfileQuery.docs[0].ref.update({
      stripeConnectAccountId: account.id,
      stripeConnectAccountStatus: "pending",
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    logger.info(`Created Stripe Connect account ${account.id} for chef ${auth.uid}`);

    return {
      accountId: account.id,
      message: "Stripe Connect account created successfully",
    };
  } catch (error: any) {
    logger.error("Create Stripe Connect account error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to create Stripe Connect account");
  }
});

/**
 * Create Stripe Connect onboarding link for chef
 */
export const createStripeConnectOnboardingLink = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Get chef profile with Connect account
    const chefProfileQuery = await db
      .collection("chefProfiles")
      .where("userId", "==", auth.uid)
      .limit(1)
      .get();

    if (chefProfileQuery.empty) {
      throw new HttpsError("not-found", "Chef profile not found");
    }

    const chefProfile = chefProfileQuery.docs[0].data() as ChefProfileData;
    
    if (!chefProfile.stripeConnectAccountId) {
      throw new HttpsError("failed-precondition", "Stripe Connect account not created. Please create account first.");
    }

    // Create account link for onboarding
    const accountLink = await getStripe().accountLinks.create({
      account: chefProfile.stripeConnectAccountId,
      refresh_url: `${process.env.FRONTEND_URL || "https://chefhouse.app"}/chef/earnings?refresh=true`,
      return_url: `${process.env.FRONTEND_URL || "https://chefhouse.app"}/chef/earnings?success=true`,
      type: "account_onboarding",
    });

    logger.info(`Created onboarding link for chef ${auth.uid}, account ${chefProfile.stripeConnectAccountId}`);

    return {
      url: accountLink.url,
      expiresAt: accountLink.expires_at,
    };
  } catch (error: any) {
    logger.error("Create Stripe Connect onboarding link error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to create onboarding link");
  }
});

/**
 * Get Stripe Connect account status
 */
export const getStripeConnectAccountStatus = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Get chef profile
    const chefProfileQuery = await db
      .collection("chefProfiles")
      .where("userId", "==", auth.uid)
      .limit(1)
      .get();

    if (chefProfileQuery.empty) {
      return {
        hasAccount: false,
        accountId: null,
        status: null,
        detailsSubmitted: false,
        chargesEnabled: false,
        payoutsEnabled: false,
      };
    }

    const chefProfile = chefProfileQuery.docs[0].data() as ChefProfileData;
    
    if (!chefProfile.stripeConnectAccountId) {
      return {
        hasAccount: false,
        accountId: null,
        status: null,
        detailsSubmitted: false,
        chargesEnabled: false,
        payoutsEnabled: false,
      };
    }

    // Fetch account details from Stripe
    const account = await getStripe().accounts.retrieve(chefProfile.stripeConnectAccountId);

    // Update chef profile with current status
    await chefProfileQuery.docs[0].ref.update({
      stripeConnectAccountStatus: account.details_submitted ? "active" : "pending",
      stripeConnectChargesEnabled: account.charges_enabled,
      stripeConnectPayoutsEnabled: account.payouts_enabled,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      hasAccount: true,
      accountId: account.id,
      status: account.details_submitted ? "active" : "pending",
      detailsSubmitted: account.details_submitted,
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
    };
  } catch (error: any) {
    logger.error("Get Stripe Connect account status error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get account status");
  }
});

/**
 * Process payout using Stripe Connect transfer
 * Updated version that uses Stripe transfers instead of manual marking
 */
export const processPayoutWithStripe = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {paymentIds, chefId} = request.data as {paymentIds: string[]; chefId?: string};
    
    if (!paymentIds || !Array.isArray(paymentIds) || paymentIds.length === 0) {
      throw new HttpsError("invalid-argument", "Payment IDs are required");
    }

    const targetChefId = chefId || auth.uid;

    // Get chef's Stripe Connect account
    const chefProfileQuery = await db
      .collection("chefProfiles")
      .where("userId", "==", targetChefId)
      .limit(1)
      .get();

    if (chefProfileQuery.empty) {
      throw new HttpsError("not-found", "Chef profile not found");
    }

    const chefProfile = chefProfileQuery.docs[0].data() as ChefProfileData;
    
    if (!chefProfile.stripeConnectAccountId) {
      throw new HttpsError("failed-precondition", "Chef has not set up Stripe Connect account");
    }

    // Verify account is ready for payouts
    const account = await getStripe().accounts.retrieve(chefProfile.stripeConnectAccountId);
    if (!account.payouts_enabled) {
      throw new HttpsError("failed-precondition", "Chef's Stripe account is not ready for payouts");
    }

    let processedCount = 0;
    let totalAmount = 0;
    const transferResults: Array<{paymentId: string; transferId?: string; error?: string}> = [];

    for (const paymentId of paymentIds) {
      try {
        const paymentDoc = await db.collection("payments").doc(paymentId).get();
        
        if (!paymentDoc.exists) {
          transferResults.push({paymentId, error: "Payment not found"});
          continue;
        }

        const payment = paymentDoc.data() as PaymentData;
        
        // Verify chef ownership
        if (payment.chefId !== targetChefId) {
          transferResults.push({paymentId, error: "Payment does not belong to chef"});
          continue;
        }

        // Only process scheduled or pending payouts
        if (payment.chefPayoutStatus !== "scheduled" && payment.chefPayoutStatus !== "pending_payout") {
          transferResults.push({paymentId, error: `Not eligible (status: ${payment.chefPayoutStatus})`});
          continue;
        }

        if (payment.status !== "paid") {
          transferResults.push({paymentId, error: `Payment not paid (status: ${payment.status})`});
          continue;
        }

        const payoutAmount = payment.chefPayoutAmount || 0;
        const currency = payment.amount?.currency || "USD";

        // Convert to cents for Stripe
        const amountInCents = Math.round(payoutAmount * 100);

        if (amountInCents < 1) {
          transferResults.push({paymentId, error: "Amount too small"});
          continue;
        }

        // Create transfer to chef's Connect account
        // Transfers are synchronous - if successful, money is in connected account
        const transfer = await getStripe().transfers.create({
          amount: amountInCents,
          currency: currency.toLowerCase(),
          destination: chefProfile.stripeConnectAccountId,
          metadata: {
            paymentId,
            chefId: targetChefId,
            sessionId: payment.sessionId,
          },
        });

        // If transfer is created successfully, mark as paid_out
        // If it fails, Stripe will throw an error and we'll catch it below
        await paymentDoc.ref.update({
          chefPayoutStatus: "paid_out",
          payoutPaidAt: admin.firestore.FieldValue.serverTimestamp(),
          stripeTransferId: transfer.id,
        });

        processedCount++;
        totalAmount += payoutAmount;
        transferResults.push({paymentId, transferId: transfer.id});
        
        logger.info(`Transferred $${payoutAmount} to chef ${targetChefId} for payment ${paymentId}`);
      } catch (error: any) {
        logger.error(`Error processing payout for payment ${paymentId}`, error);
        
        // Mark payment as failed
        const paymentDoc = await db.collection("payments").doc(paymentId).get();
        if (paymentDoc.exists) {
          await paymentDoc.ref.update({
            chefPayoutStatus: "failed",
            payoutFailureReason: error.message || "Transfer failed",
          });
        }

        transferResults.push({paymentId, error: error.message || "Transfer failed"});
      }
    }

    logger.info(`Processed ${processedCount}/${paymentIds.length} payouts for chef ${targetChefId}, total: $${totalAmount}`);

    return {
      processedCount,
      totalAmount,
      transferResults,
      message: `Processed ${processedCount} payout(s) totaling $${totalAmount.toFixed(2)}`,
    };
  } catch (error: any) {
    logger.error("Process payout with Stripe error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to process payout");
  }
});

/**
 * Scheduled function to automatically process scheduled payouts using Stripe
 * Runs daily at 3 AM UTC (after autoSchedulePayouts)
 */
export const autoProcessPayouts = onSchedule(
  {
    schedule: "every day 03:00",
    timeZone: "UTC",
  },
  async () => {
    try {
      logger.info("Starting automatic payout processing");

      // Get all scheduled payouts
      const paymentsQuery = await db
        .collection("payments")
        .where("status", "==", "paid")
        .where("chefPayoutStatus", "==", "scheduled")
        .get();

      logger.info(`Found ${paymentsQuery.size} scheduled payouts`);

      // Group by chef
      const payoutsByChef = new Map<string, Array<{id: string; amount: number}>>();
      
      for (const paymentDoc of paymentsQuery.docs) {
        const payment = paymentDoc.data() as PaymentData;
        if (!payment.chefId) continue;

        if (!payoutsByChef.has(payment.chefId)) {
          payoutsByChef.set(payment.chefId, []);
        }
        
        payoutsByChef.get(payment.chefId)!.push({
          id: paymentDoc.id,
          amount: payment.chefPayoutAmount || 0,
        });
      }

      // Process payouts for each chef
      for (const [chefId, payments] of payoutsByChef.entries()) {
        try {
          // Get chef's Connect account
          const chefProfileQuery = await db
            .collection("chefProfiles")
            .where("userId", "==", chefId)
            .limit(1)
            .get();

          if (chefProfileQuery.empty) {
            logger.warn(`Chef profile not found for ${chefId}`);
            continue;
          }

          const chefProfile = chefProfileQuery.docs[0].data() as ChefProfileData;
          
          if (!chefProfile.stripeConnectAccountId) {
            logger.info(`Chef ${chefId} has no Stripe Connect account, skipping`);
            continue;
          }

          // Verify account is ready
          const account = await getStripe().accounts.retrieve(chefProfile.stripeConnectAccountId);
          if (!account.payouts_enabled) {
            logger.info(`Chef ${chefId} account not ready for payouts, skipping`);
            continue;
          }

          // Calculate total amount
          const totalAmount = payments.reduce((sum, p) => sum + p.amount, 0);
          
          // Check minimum threshold
          if (totalAmount < MINIMUM_PAYOUT_THRESHOLD) {
            logger.info(`Chef ${chefId} total ${totalAmount} below threshold ${MINIMUM_PAYOUT_THRESHOLD}, skipping`);
            continue;
          }

          // Process all payments for this chef
          const paymentIds = payments.map(p => p.id);
          
          // Use the processPayoutWithStripe logic inline
          for (const paymentId of paymentIds) {
            try {
              const paymentDoc = await db.collection("payments").doc(paymentId).get();
              if (!paymentDoc.exists) continue;

              const payment = paymentDoc.data() as PaymentData;
              const payoutAmount = payment.chefPayoutAmount || 0;
              const currency = payment.amount?.currency || "USD";
              const amountInCents = Math.round(payoutAmount * 100);

              if (amountInCents < 1) continue;

              const transfer = await getStripe().transfers.create({
                amount: amountInCents,
                currency: currency.toLowerCase(),
                destination: chefProfile.stripeConnectAccountId,
                metadata: {
                  paymentId,
                  chefId,
                  sessionId: payment.sessionId,
                },
              });

              await paymentDoc.ref.update({
                chefPayoutStatus: "paid_out",
                payoutPaidAt: admin.firestore.FieldValue.serverTimestamp(),
                stripeTransferId: transfer.id,
              });

              logger.info(`Auto-transferred $${payoutAmount} to chef ${chefId} for payment ${paymentId}`);
            } catch (error: any) {
              logger.error(`Error auto-processing payout ${paymentId}`, error);
              
              const paymentDoc = await db.collection("payments").doc(paymentId).get();
              if (paymentDoc.exists) {
                await paymentDoc.ref.update({
                  chefPayoutStatus: "failed",
                  payoutFailureReason: error.message || "Auto-transfer failed",
                });
              }
            }
          }
        } catch (error: any) {
          logger.error(`Error processing payouts for chef ${chefId}`, error);
        }
      }

      logger.info("Completed automatic payout processing");
    } catch (error: any) {
      logger.error("Auto process payouts error", error);
    }
  }
);

/**
 * Webhook handler for Stripe Connect events
 */
export const stripeConnectWebhook = onRequest(
  {
    cors: true,
  },
  async (req, res) => {
    try {
      const sig = req.headers["stripe-signature"] as string;
      const webhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;

      if (!webhookSecret) {
        logger.error("STRIPE_CONNECT_WEBHOOK_SECRET not set");
        res.status(500).send("Webhook secret not configured");
        return;
      }

      let event: Stripe.Event;

      try {
        // Try to construct event from raw body
        const rawBody = JSON.stringify(req.body);
        event = getStripe().webhooks.constructEvent(rawBody, sig, webhookSecret);
      } catch (err: any) {
        logger.warn("Webhook signature verification failed, trying to retrieve event from Stripe API");
        
        // Fallback: retrieve event from Stripe API
        if (req.body?.id) {
          event = await getStripe().events.retrieve(req.body.id);
        } else {
          throw new Error("Cannot verify webhook signature and no event ID provided");
        }
      }

      logger.info(`Received Stripe Connect webhook: ${event.type}`);

      // Handle different event types
      const eventType = event.type as string;
      
      if (eventType === "account.updated") {
        const account = event.data.object as Stripe.Account;
        await handleAccountUpdated(account);
      } else if (eventType === "transfer.created" || eventType === "transfer.updated") {
        const transfer = event.data.object as Stripe.Transfer;
        await handleTransferEvent(transfer, eventType);
      } else if (eventType === "transfer.reversed") {
        const reversedTransfer = event.data.object as Stripe.Transfer;
        await handleTransferReversed(reversedTransfer);
      } else {
        logger.info(`Unhandled event type: ${eventType}`);
      }

      res.json({received: true});
    } catch (error: any) {
      logger.error("Stripe Connect webhook error", error);
      res.status(400).send(`Webhook Error: ${error.message}`);
    }
  }
);

/**
 * Handle account.updated event
 */
async function handleAccountUpdated(account: Stripe.Account) {
  try {
    // Find chef profile by Connect account ID
    const chefProfileQuery = await db
      .collection("chefProfiles")
      .where("stripeConnectAccountId", "==", account.id)
      .limit(1)
      .get();

    if (chefProfileQuery.empty) {
      logger.warn(`No chef profile found for Connect account ${account.id}`);
      return;
    }

    await chefProfileQuery.docs[0].ref.update({
      stripeConnectAccountStatus: account.details_submitted ? "active" : "pending",
      stripeConnectChargesEnabled: account.charges_enabled,
      stripeConnectPayoutsEnabled: account.payouts_enabled,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    logger.info(`Updated chef profile for Connect account ${account.id}`);
  } catch (error: any) {
    logger.error("Error handling account.updated", error);
  }
}

/**
 * Handle transfer events (created/updated)
 * Note: Transfers to connected accounts are synchronous, so if created successfully, it's paid
 */
async function handleTransferEvent(transfer: Stripe.Transfer, eventType: string) {
  try {
    // Find payment by transfer metadata
    if (!transfer.metadata?.paymentId) {
      logger.warn(`Transfer ${transfer.id} has no paymentId in metadata`);
      return;
    }

    const paymentDoc = await db.collection("payments").doc(transfer.metadata.paymentId).get();
    if (!paymentDoc.exists) {
      logger.warn(`Payment ${transfer.metadata.paymentId} not found for transfer ${transfer.id}`);
      return;
    }

    // If transfer is created/updated, mark as paid_out (transfers are synchronous)
    // The transfer succeeded if we received this event
    await paymentDoc.ref.update({
      chefPayoutStatus: "paid_out",
      payoutPaidAt: admin.firestore.FieldValue.serverTimestamp(),
      stripeTransferId: transfer.id,
    });
    logger.info(`Marked payment ${transfer.metadata.paymentId} as paid_out via webhook (transfer ${transfer.id})`);
  } catch (error: any) {
    logger.error("Error handling transfer event", error);
  }
}

/**
 * Handle transfer.reversed event
 */
async function handleTransferReversed(transfer: Stripe.Transfer) {
  try {
    if (!transfer.metadata?.paymentId) {
      logger.warn(`Reversed transfer ${transfer.id} has no paymentId in metadata`);
      return;
    }

    const paymentDoc = await db.collection("payments").doc(transfer.metadata.paymentId).get();
    if (!paymentDoc.exists) {
      logger.warn(`Payment ${transfer.metadata.paymentId} not found for reversed transfer ${transfer.id}`);
      return;
    }

    await paymentDoc.ref.update({
      chefPayoutStatus: "failed",
      payoutFailureReason: "Transfer reversed",
      stripeTransferId: transfer.id,
    });

    logger.info(`Marked payment ${transfer.metadata.paymentId} as failed (reversed) via webhook`);
  } catch (error: any) {
    logger.error("Error handling transfer.reversed", error);
  }
}

// ============================================================================
// ADMIN FUNCTIONS
// ============================================================================

/**
 * Get all users (Admin only)
 */
export const adminGetUsers = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {role, status, limit = 100} = request.data as {role?: string; status?: string; limit?: number};

    let query = db.collection("users").limit(limit);

    if (role) {
      query = query.where("role", "==", role);
    }
    if (status) {
      query = query.where("status", "==", status);
    }

    const usersSnapshot = await query.get();
    const users = usersSnapshot.docs.map((doc) => {
      const data = doc.data() as UserData;
      return {
        id: doc.id,
        email: data.email,
        role: data.role,
        status: data.status,
        emailVerified: data.emailVerified,
        createdAt: data.createdAt?.seconds ? {seconds: data.createdAt.seconds, nanoseconds: data.createdAt.nanoseconds} : data.createdAt,
        lastLoginAt: data.lastLoginAt?.seconds ? {seconds: data.lastLoginAt.seconds, nanoseconds: data.lastLoginAt.nanoseconds} : data.lastLoginAt,
      };
    });

    return users;
  } catch (error: any) {
    logger.error("Admin get users error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get users");
  }
});

/**
 * Suspend or activate user (Admin only)
 */
export const adminUpdateUserStatus = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {userId, status, reason} = request.data as {userId: string; status: "active" | "suspended"; reason?: string};
    if (!userId || !status) {
      throw new HttpsError("invalid-argument", "User ID and status are required");
    }

    if (status !== "active" && status !== "suspended") {
      throw new HttpsError("invalid-argument", "Status must be 'active' or 'suspended'");
    }

    const userDoc = await db.collection("users").doc(userId).get();
    if (!userDoc.exists) {
      throw new HttpsError("not-found", "User not found");
    }

    await userDoc.ref.update({
      status,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Log admin action
    await db.collection("adminActions").add({
      adminId: auth.uid,
      action: "update_user_status",
      targetUserId: userId,
      status,
      reason,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {success: true, message: `User ${status === "suspended" ? "suspended" : "activated"} successfully`};
  } catch (error: any) {
    logger.error("Admin update user status error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to update user status");
  }
});

/**
 * Get all sessions (Admin only)
 */
export const adminGetSessions = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {status, chefId, limit = 100} = request.data as {status?: string; chefId?: string; limit?: number};

    let query = db.collection("sessions").limit(limit);

    if (status) {
      query = query.where("status", "==", status);
    }
    if (chefId) {
      query = query.where("chefId", "==", chefId);
    }

    const sessionsSnapshot = await query.get();
    const sessions = sessionsSnapshot.docs.map((doc) => {
      const data = doc.data() as SessionData;
      return serializeSessionData({
        id: doc.id,
        ...data,
      });
    });

    return sessions;
  } catch (error: any) {
    logger.error("Admin get sessions error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get sessions");
  }
});

/**
 * Cancel session (Admin only - emergency)
 */
export const adminCancelSession = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {sessionId, reason} = request.data as {sessionId: string; reason?: string};
    if (!sessionId) {
      throw new HttpsError("invalid-argument", "Session ID is required");
    }

    // Use existing cancelSession logic but with admin override
    const sessionRef = db.collection("sessions").doc(sessionId);
    const sessionDoc = await sessionRef.get();

    if (!sessionDoc.exists) {
      throw new HttpsError("not-found", "Session not found");
    }

    const sessionData = sessionDoc.data() as SessionData;
    if (sessionData.status === "canceled" || sessionData.status === "completed") {
      throw new HttpsError("failed-precondition", `Cannot cancel session with status: ${sessionData.status}`);
    }

    await sessionRef.update({
      status: "canceled",
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Log admin action
    await db.collection("adminActions").add({
      adminId: auth.uid,
      action: "cancel_session",
      sessionId,
      reason: reason || "Admin cancellation",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Trigger refunds for paid attendees (reuse existing cancelSession refund logic)
    // This would call the existing refund logic

    return {success: true, message: "Session canceled by admin"};
  } catch (error: any) {
    logger.error("Admin cancel session error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to cancel session");
  }
});

/**
 * Get all payments (Admin only)
 */
export const adminGetPayments = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {status, chefId, payerId, limit = 100} = request.data as {status?: string; chefId?: string; payerId?: string; limit?: number};

    let query = db.collection("payments").limit(limit);

    if (status) {
      query = query.where("status", "==", status);
    }
    if (chefId) {
      query = query.where("chefId", "==", chefId);
    }
    if (payerId) {
      query = query.where("payerId", "==", payerId);
    }

    const paymentsSnapshot = await query.get();
    const payments = paymentsSnapshot.docs.map((doc) => {
      const data = doc.data() as PaymentData;
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.seconds ? {seconds: data.createdAt.seconds, nanoseconds: data.createdAt.nanoseconds} : data.createdAt,
        paidAt: data.paidAt?.seconds ? {seconds: data.paidAt.seconds, nanoseconds: data.paidAt.nanoseconds} : data.paidAt,
        refundedAt: data.refundedAt?.seconds ? {seconds: data.refundedAt.seconds, nanoseconds: data.refundedAt.nanoseconds} : data.refundedAt,
      };
    });

    return payments;
  } catch (error: any) {
    logger.error("Admin get payments error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get payments");
  }
});

/**
 * Admin refund payment (Admin only)
 */
export const adminRefundPayment = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {paymentId, reason} = request.data as {paymentId: string; reason?: string};
    if (!paymentId) {
      throw new HttpsError("invalid-argument", "Payment ID is required");
    }

    // Use existing processRefund logic but with admin override
    const paymentDoc = await db.collection("payments").doc(paymentId).get();
    if (!paymentDoc.exists) {
      throw new HttpsError("not-found", "Payment not found");
    }

    const paymentData = paymentDoc.data() as PaymentData;
    if (paymentData.status !== "paid") {
      throw new HttpsError("failed-precondition", "Only paid payments can be refunded");
    }

    if (!paymentData.stripePaymentIntentId) {
      throw new HttpsError("failed-precondition", "Payment intent not found");
    }

    // Process refund via Stripe
    const refund = await getStripe().refunds.create({
      payment_intent: paymentData.stripePaymentIntentId,
      reason: "requested_by_customer",
      metadata: {
        adminId: auth.uid,
        reason: reason || "Admin refund",
      },
    });

    // Update payment record
    await paymentDoc.ref.update({
      status: "refunded",
      refundedAt: admin.firestore.FieldValue.serverTimestamp(),
      stripeRefundId: refund.id,
      refundReason: reason || "Admin refund",
    });

    // Log admin action
    await db.collection("adminActions").add({
      adminId: auth.uid,
      action: "refund_payment",
      paymentId,
      reason: reason || "Admin refund",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {success: true, refundId: refund.id, message: "Payment refunded successfully"};
  } catch (error: any) {
    logger.error("Admin refund payment error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to refund payment");
  }
});

/**
 * Get all reviews (Admin only)
 */
export const adminGetReviews = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {status, chefId, sessionId, limit = 100} = request.data as {status?: string; chefId?: string; sessionId?: string; limit?: number};

    let query = db.collection("reviews").limit(limit);

    if (status) {
      query = query.where("status", "==", status);
    }
    if (chefId) {
      query = query.where("chefId", "==", chefId);
    }
    if (sessionId) {
      query = query.where("sessionId", "==", sessionId);
    }

    const reviewsSnapshot = await query.get();
    const reviews = reviewsSnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.seconds ? {seconds: data.createdAt.seconds, nanoseconds: data.createdAt.nanoseconds} : data.createdAt,
      };
    });

    return reviews;
  } catch (error: any) {
    logger.error("Admin get reviews error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get reviews");
  }
});

/**
 * Remove review (Admin only)
 */
export const adminRemoveReview = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {reviewId, reason} = request.data as {reviewId: string; reason?: string};
    if (!reviewId) {
      throw new HttpsError("invalid-argument", "Review ID is required");
    }

    const reviewDoc = await db.collection("reviews").doc(reviewId).get();
    if (!reviewDoc.exists) {
      throw new HttpsError("not-found", "Review not found");
    }

    // Mark as removed instead of deleting (for audit trail)
    await reviewDoc.ref.update({
      status: "removed",
      removedAt: admin.firestore.FieldValue.serverTimestamp(),
      removedBy: auth.uid,
      removalReason: reason || "Admin removal",
    });

    // Log admin action
    await db.collection("adminActions").add({
      adminId: auth.uid,
      action: "remove_review",
      reviewId,
      reason: reason || "Admin removal",
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {success: true, message: "Review removed successfully"};
  } catch (error: any) {
    logger.error("Admin remove review error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to remove review");
  }
});

/**
 * Get all venues (Admin only - includes suspended)
 */
export const adminGetVenues = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {status, limit = 100} = request.data as {status?: string; limit?: number};

    let query = db.collection("venues").limit(limit);

    if (status) {
      query = query.where("status", "==", status);
    }

    const venuesSnapshot = await query.get();
    const venues = venuesSnapshot.docs.map((doc) => {
      const data = doc.data() as VenueData;
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.seconds ? {seconds: data.createdAt.seconds, nanoseconds: data.createdAt.nanoseconds} : data.createdAt,
        updatedAt: data.updatedAt?.seconds ? {seconds: data.updatedAt.seconds, nanoseconds: data.updatedAt.nanoseconds} : data.updatedAt,
      };
    });

    return venues;
  } catch (error: any) {
    logger.error("Admin get venues error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get venues");
  }
});

/**
 * Get failed notifications (Admin only)
 */
export const adminGetFailedNotifications = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    await requireAdmin(auth.uid);

    const {limit = 100} = request.data as {limit?: number};

    const notificationsSnapshot = await db
      .collection("notifications")
      .where("status", "==", "failed")
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    const notifications = notificationsSnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.seconds ? {seconds: data.createdAt.seconds, nanoseconds: data.createdAt.nanoseconds} : data.createdAt,
      };
    });

    return notifications;
  } catch (error: any) {
    logger.error("Admin get failed notifications error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get failed notifications");
  }
});

// ============================================================================
// CONNECTION & MESSAGING SYSTEM
// ============================================================================

/**
 * Helper function to update connection counts on user profiles
 */
async function updateConnectionCounts(userId: string, otherUserRole: "chef" | "fan") {
  try {
    // Count accepted connections by role
    const fanConnections = await db
      .collection("connections")
      .where("fromUserId", "==", userId)
      .where("status", "==", "accepted")
      .where("toRole", "==", "fan")
      .get();

    const fanConnectionsReceived = await db
      .collection("connections")
      .where("toUserId", "==", userId)
      .where("status", "==", "accepted")
      .where("fromRole", "==", "fan")
      .get();

    const chefConnections = await db
      .collection("connections")
      .where("fromUserId", "==", userId)
      .where("status", "==", "accepted")
      .where("toRole", "==", "chef")
      .get();

    const chefConnectionsReceived = await db
      .collection("connections")
      .where("toUserId", "==", userId)
      .where("status", "==", "accepted")
      .where("fromRole", "==", "chef")
      .get();

    const fanCount = fanConnections.size + fanConnectionsReceived.size;
    const chefCount = chefConnections.size + chefConnectionsReceived.size;
    const totalCount = fanCount + chefCount;

    // Update user document with connection counts
    await db.collection("users").doc(userId).update({
      "connections.fanCount": fanCount,
      "connections.chefCount": chefCount,
      "connections.totalCount": totalCount,
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (error: any) {
    logger.error("Update connection counts error", error);
    // Don't throw - this is a background update
  }
}

/**
 * Request a connection with another user
 */
export const requestConnection = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {toUserId} = request.data as {toUserId: string};
    if (!toUserId) {
      throw new HttpsError("invalid-argument", "Target user ID is required");
    }

    if (toUserId === auth.uid) {
      throw new HttpsError("invalid-argument", "Cannot connect to yourself");
    }

    // Get both users' data
    const fromUserDoc = await db.collection("users").doc(auth.uid).get();
    const toUserDoc = await db.collection("users").doc(toUserId).get();

    if (!fromUserDoc.exists || !toUserDoc.exists) {
      throw new HttpsError("not-found", "User not found");
    }

    const fromUserData = fromUserDoc.data() as UserData;
    const toUserData = toUserDoc.data() as UserData;

    if (fromUserData.status !== "active" || toUserData.status !== "active") {
      throw new HttpsError("failed-precondition", "Cannot connect with inactive users");
    }

    // Determine connection type
    let connectionType: "fan_connection" | "fan_chef" | "chef_connection";
    if (fromUserData.role === "fan" && toUserData.role === "fan") {
      connectionType = "fan_connection";
    } else if (fromUserData.role === "chef" && toUserData.role === "chef") {
      connectionType = "chef_connection";
    } else {
      connectionType = "fan_chef";
    }

    // Check if connection already exists
    const existingConnections = await db
      .collection("connections")
      .where("fromUserId", "==", auth.uid)
      .where("toUserId", "==", toUserId)
      .get();

    if (!existingConnections.empty) {
      const existing = existingConnections.docs[0].data() as ConnectionData;
      if (existing.status === "accepted") {
        throw new HttpsError("already-exists", "Connection already accepted");
      }
      if (existing.status === "requested") {
        throw new HttpsError("already-exists", "Connection request already sent");
      }
      if (existing.status === "blocked") {
        throw new HttpsError("permission-denied", "Connection is blocked");
      }
    }

    // Check reverse connection (blocked)
    const reverseConnections = await db
      .collection("connections")
      .where("fromUserId", "==", toUserId)
      .where("toUserId", "==", auth.uid)
      .get();

    if (!reverseConnections.empty) {
      const reverse = reverseConnections.docs[0].data() as ConnectionData;
      if (reverse.status === "blocked") {
        throw new HttpsError("permission-denied", "Connection is blocked");
      }
    }

    // Create connection request
    const now = admin.firestore.Timestamp.now();
    const connectionRef = db.collection("connections").doc();
    const connectionData: ConnectionData = {
      fromUserId: auth.uid,
      toUserId,
      fromRole: fromUserData.role as "chef" | "fan", // Type assertion safe after validation above
      toRole: toUserData.role as "chef" | "fan", // Type assertion safe after validation above
      connectionType,
      status: "requested",
      createdAt: now,
    };

    await connectionRef.set(connectionData);

    // Send notification to target user
    await db.collection("notifications").add({
      userId: toUserId,
      type: "connection_request",
      title: "New Connection Request",
      message: `${fromUserData.role === "chef" ? "A chef" : "A fan"} wants to connect with you`,
      data: {
        connectionId: connectionRef.id,
        fromUserId: auth.uid,
        fromRole: fromUserData.role,
      },
      status: "pending",
      read: false,
      createdAt: now,
    });

    return {
      success: true,
      connectionId: connectionRef.id,
      message: "Connection request sent",
    };
  } catch (error: any) {
    logger.error("Request connection error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to request connection");
  }
});

/**
 * Accept a connection request
 */
export const acceptConnection = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {connectionId} = request.data as {connectionId: string};
    if (!connectionId) {
      throw new HttpsError("invalid-argument", "Connection ID is required");
    }

    const connectionDoc = await db.collection("connections").doc(connectionId).get();
    if (!connectionDoc.exists) {
      throw new HttpsError("not-found", "Connection not found");
    }

    const connectionData = connectionDoc.data() as ConnectionData;

    // Verify this connection is for the current user
    if (connectionData.toUserId !== auth.uid) {
      throw new HttpsError("permission-denied", "You can only accept connections sent to you");
    }

    if (connectionData.status !== "requested") {
      throw new HttpsError("failed-precondition", `Connection is not in requested status: ${connectionData.status}`);
    }

    const now = admin.firestore.Timestamp.now();

    // Update connection status
    await connectionDoc.ref.update({
      status: "accepted",
      acceptedAt: now,
    });

    // Update connection counts for both users
    await updateConnectionCounts(connectionData.fromUserId, connectionData.toRole);
    await updateConnectionCounts(connectionData.toUserId, connectionData.fromRole);

    // Create chat for accepted connection
    const participants = [connectionData.fromUserId, connectionData.toUserId].sort();
    const chatRef = db.collection("chats").doc();
    const chatData: ChatData = {
      participants,
      connectionId: connectionDoc.id,
      updatedAt: now,
      createdAt: now,
    };
    await chatRef.set(chatData);

    // Send notification to requester
    await db.collection("notifications").add({
      userId: connectionData.fromUserId,
      type: "connection_accepted",
      title: "Connection Accepted",
      message: "Your connection request has been accepted",
      data: {
        connectionId: connectionDoc.id,
        chatId: chatRef.id,
        toUserId: auth.uid,
      },
      status: "pending",
      read: false,
      createdAt: now,
    });

    return {
      success: true,
      connectionId: connectionDoc.id,
      chatId: chatRef.id,
      message: "Connection accepted",
    };
  } catch (error: any) {
    logger.error("Accept connection error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to accept connection");
  }
});

/**
 * Reject a connection request
 */
export const rejectConnection = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {connectionId} = request.data as {connectionId: string};
    if (!connectionId) {
      throw new HttpsError("invalid-argument", "Connection ID is required");
    }

    const connectionDoc = await db.collection("connections").doc(connectionId).get();
    if (!connectionDoc.exists) {
      throw new HttpsError("not-found", "Connection not found");
    }

    const connectionData = connectionDoc.data() as ConnectionData;

    if (connectionData.toUserId !== auth.uid) {
      throw new HttpsError("permission-denied", "You can only reject connections sent to you");
    }

    // Delete the connection request
    await connectionDoc.ref.delete();

    return {
      success: true,
      message: "Connection request rejected",
    };
  } catch (error: any) {
    logger.error("Reject connection error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to reject connection");
  }
});

/**
 * Block a connection
 */
export const blockConnection = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {userId} = request.data as {userId: string};
    if (!userId) {
      throw new HttpsError("invalid-argument", "User ID is required");
    }

    if (userId === auth.uid) {
      throw new HttpsError("invalid-argument", "Cannot block yourself");
    }

    const now = admin.firestore.Timestamp.now();

    // Find and update/block any existing connections
    const connections = await db
      .collection("connections")
      .where("fromUserId", "in", [auth.uid, userId])
      .where("toUserId", "in", [auth.uid, userId])
      .get();

    const batch = db.batch();
    connections.docs.forEach((doc) => {
      batch.update(doc.ref, {
        status: "blocked",
        blockedAt: now,
      });
    });

    // If no connection exists, create a blocked one
    if (connections.empty) {
      const fromUserDoc = await db.collection("users").doc(auth.uid).get();
      const toUserDoc = await db.collection("users").doc(userId).get();
      
      if (!fromUserDoc.exists || !toUserDoc.exists) {
        throw new HttpsError("not-found", "User not found");
      }

      const fromUserData = fromUserDoc.data() as UserData;
      const toUserData = toUserDoc.data() as UserData;

      // Only chefs and fans can be in connections
      if (fromUserData.role !== "chef" && fromUserData.role !== "fan") {
        throw new HttpsError("failed-precondition", "Only chefs and fans can create connections");
      }
      if (toUserData.role !== "chef" && toUserData.role !== "fan") {
        throw new HttpsError("failed-precondition", "Cannot connect with this user type");
      }

      let connectionType: "fan_connection" | "fan_chef" | "chef_connection";
      if (fromUserData.role === "fan" && toUserData.role === "fan") {
        connectionType = "fan_connection";
      } else if (fromUserData.role === "chef" && toUserData.role === "chef") {
        connectionType = "chef_connection";
      } else {
        connectionType = "fan_chef";
      }

      const connectionRef = db.collection("connections").doc();
      batch.set(connectionRef, {
        fromUserId: auth.uid,
        toUserId: userId,
        fromRole: fromUserData.role as "chef" | "fan", // Type assertion safe after validation above
        toRole: toUserData.role as "chef" | "fan", // Type assertion safe after validation above
        connectionType,
        status: "blocked",
        createdAt: now,
        blockedAt: now,
      });
    }

    await batch.commit();

    return {
      success: true,
      message: "User blocked",
    };
  } catch (error: any) {
    logger.error("Block connection error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to block connection");
  }
});

/**
 * Get user's connections
 */
export const getConnections = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {status, connectionType, limit = 50} = request.data as {
      status?: "requested" | "accepted" | "blocked";
      connectionType?: "fan_connection" | "fan_chef" | "chef_connection";
      limit?: number;
    };

    // Get connections where user is the requester
    let query1 = db
      .collection("connections")
      .where("fromUserId", "==", auth.uid)
      .limit(limit);

    if (status) {
      query1 = query1.where("status", "==", status);
    }
    if (connectionType) {
      query1 = query1.where("connectionType", "==", connectionType);
    }

    // Get connections where user is the recipient
    let query2 = db
      .collection("connections")
      .where("toUserId", "==", auth.uid)
      .limit(limit);

    if (status) {
      query2 = query2.where("status", "==", status);
    }
    if (connectionType) {
      query2 = query2.where("connectionType", "==", connectionType);
    }

    const [sentConnections, receivedConnections] = await Promise.all([
      query1.get(),
      query2.get(),
    ]);

    const connections = [
      ...sentConnections.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        direction: "sent" as const,
        otherUserId: (doc.data() as ConnectionData).toUserId,
      })),
      ...receivedConnections.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
        direction: "received" as const,
        otherUserId: (doc.data() as ConnectionData).fromUserId,
      })),
    ];

    // Get user profiles for connections
    const userIds = [...new Set(connections.map((c: any) => c.otherUserId))];
    const userProfiles: any = {};
    
    for (const userId of userIds) {
      const userDoc = await db.collection("users").doc(userId).get();
      if (userDoc.exists) {
        const userData = userDoc.data() as UserData;
        userProfiles[userId] = {
          id: userId,
          email: userData.email,
          role: userData.role,
        };

        // Get chef or fan profile for display name/avatar
        if (userData.role === "chef") {
          const chefProfile = await db.collection("chefProfiles").doc(userId).get();
          if (chefProfile.exists) {
            const profileData = chefProfile.data();
            userProfiles[userId].name = profileData?.fullName;
            userProfiles[userId].avatar = profileData?.avatarUrl;
          }
        } else {
          const fanProfile = await db.collection("fanProfiles").doc(userId).get();
          if (fanProfile.exists) {
            const profileData = fanProfile.data();
            userProfiles[userId].name = profileData?.displayName;
            userProfiles[userId].avatar = profileData?.photoURL;
          }
        }
      }
    }

    return connections.map((conn: any) => ({
      ...conn,
      otherUser: userProfiles[conn.otherUserId] || null,
      createdAt: conn.createdAt?.seconds ? {seconds: conn.createdAt.seconds, nanoseconds: conn.createdAt.nanoseconds} : conn.createdAt,
      acceptedAt: conn.acceptedAt?.seconds ? {seconds: conn.acceptedAt.seconds, nanoseconds: conn.acceptedAt.nanoseconds} : conn.acceptedAt,
    }));
  } catch (error: any) {
    logger.error("Get connections error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get connections");
  }
});

/**
 * Get user's chats (only with accepted connections)
 */
export const getChats = onCall(async (request) => {
  try {
    // Validate request
    if (!request || !request.auth) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }
    
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Try to get chats with ordering first, fallback to unordered if index not ready
    let chatsSnapshot;
    try {
      chatsSnapshot = await db
        .collection("chats")
        .where("participants", "array-contains", auth.uid)
        .orderBy("updatedAt", "desc")
        .limit(50)
        .get();
    } catch (queryError: any) {
      // If index error, try without orderBy as fallback
      if (queryError.code === "failed-precondition" || queryError.message?.includes("index")) {
        logger.warn("Index not ready, using fallback query without orderBy");
        try {
          chatsSnapshot = await db
            .collection("chats")
            .where("participants", "array-contains", auth.uid)
            .limit(50)
            .get();
        } catch (fallbackError: any) {
          logger.error("Fallback query also failed", fallbackError);
          throw new HttpsError(
            "failed-precondition",
            `Firestore index required. Please create a composite index for the 'chats' collection with fields: participants (array-contains) and updatedAt (descending). The index may still be building - please wait a few minutes and try again.`
          );
        }
      } else {
        logger.error("Firestore query error in getChats", {
          error: queryError.message,
          code: queryError.code,
        });
        throw new HttpsError("internal", `Database query failed: ${queryError.message}`);
      }
    }
    
    // Sort in memory if we used fallback query
    const chatsDocs = chatsSnapshot.docs;
    if (chatsDocs.length > 0 && !chatsSnapshot.query.orderBy) {
      chatsDocs.sort((a, b) => {
        const aTime = a.data().updatedAt?.toMillis() || 0;
        const bTime = b.data().updatedAt?.toMillis() || 0;
        return bTime - aTime; // Descending order
      });
    }

    const chats = await Promise.all(
      chatsDocs.map(async (doc) => {
        try {
          const chatData = doc.data() as ChatData;
          
          // Validate chat data
          if (!chatData.participants || !Array.isArray(chatData.participants) || chatData.participants.length < 2) {
            return null;
          }

          const otherUserId = chatData.participants.find((id) => id !== auth.uid);
          if (!otherUserId) {
            return null;
          }

          // Verify connection is still accepted
          // Query both directions since connection can be from->to or to->from
          const connectionQuery1 = db
            .collection("connections")
            .where("fromUserId", "==", auth.uid)
            .where("toUserId", "==", otherUserId)
            .where("status", "==", "accepted")
            .limit(1);
          
          const connectionQuery2 = db
            .collection("connections")
            .where("fromUserId", "==", otherUserId)
            .where("toUserId", "==", auth.uid)
            .where("status", "==", "accepted")
            .limit(1);

          const [snapshot1, snapshot2] = await Promise.all([
            connectionQuery1.get(),
            connectionQuery2.get()
          ]);

          if (snapshot1.empty && snapshot2.empty) {
            return null; // Connection no longer accepted
          }

          // Get other user's profile
          const userDoc = await db.collection("users").doc(otherUserId).get();
          let otherUser: any = null;
          if (userDoc.exists) {
            const userData = userDoc.data() as UserData;
            otherUser = {
              id: otherUserId,
              email: userData.email || null,
              role: userData.role || null,
            };

            if (userData.role === "chef") {
              const chefProfile = await db.collection("chefProfiles").doc(otherUserId).get();
              if (chefProfile.exists) {
                const profileData = chefProfile.data();
                otherUser.name = profileData?.fullName || null;
                otherUser.avatar = profileData?.avatarUrl || null;
              }
            } else if (userData.role === "fan") {
              const fanProfile = await db.collection("fanProfiles").doc(otherUserId).get();
              if (fanProfile.exists) {
                const profileData = fanProfile.data();
                otherUser.name = profileData?.displayName || null;
                otherUser.avatar = profileData?.photoURL || null;
              }
            }
          }

          // Serialize timestamps and lastMessage
          const result: any = {
            id: doc.id,
            participants: chatData.participants,
            connectionId: chatData.connectionId || null,
            otherUser,
            updatedAt: chatData.updatedAt?.seconds ? {seconds: chatData.updatedAt.seconds, nanoseconds: chatData.updatedAt.nanoseconds} : null,
            createdAt: chatData.createdAt?.seconds ? {seconds: chatData.createdAt.seconds, nanoseconds: chatData.createdAt.nanoseconds} : null,
          };

          // Include lastMessage if it exists
          if (chatData.lastMessage) {
            result.lastMessage = {
              text: chatData.lastMessage.text || null,
              senderId: chatData.lastMessage.senderId || null,
              createdAt: chatData.lastMessage.createdAt?.seconds ? {seconds: chatData.lastMessage.createdAt.seconds, nanoseconds: chatData.lastMessage.createdAt.nanoseconds} : null,
            };
          }

          return result;
        } catch (error: any) {
          return null; // Skip this chat if there's an error
        }
      })
    );

    const filteredChats = chats.filter((chat) => chat !== null);
    return filteredChats;
  } catch (error: any) {
    logger.error("Get chats error", {
      message: error.message,
      code: error.code,
      stack: error.stack,
    });
    if (error instanceof HttpsError) {
      throw error;
    }
    // If it's a Firestore error, provide more context
    if (error.code === "failed-precondition" || error.message?.includes("index")) {
      throw new HttpsError(
        "failed-precondition",
        `Firestore index required. Please create a composite index for the 'chats' collection with fields: participants (array-contains) and updatedAt (descending).`
      );
    }
    throw new HttpsError("internal", error.message || "Failed to get chats");
  }
});

/**
 * Get messages for a chat
 */
export const getMessages = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {chatId, limit = 50} = request.data as {chatId: string; limit?: number};
    if (!chatId) {
      throw new HttpsError("invalid-argument", "Chat ID is required");
    }

    const chatDoc = await db.collection("chats").doc(chatId).get();
    if (!chatDoc.exists) {
      throw new HttpsError("not-found", "Chat not found");
    }

    const chatData = chatDoc.data() as ChatData;

    // Verify user is a participant
    if (!chatData.participants.includes(auth.uid)) {
      throw new HttpsError("permission-denied", "You are not a participant in this chat");
    }

    // Verify connection is still accepted
    const connectionDoc = await db.collection("connections").doc(chatData.connectionId).get();
    if (!connectionDoc.exists) {
      throw new HttpsError("not-found", "Connection not found");
    }

    const connectionData = connectionDoc.data() as ConnectionData;
    if (connectionData.status !== "accepted") {
      throw new HttpsError("permission-denied", "Connection is not accepted");
    }

    const messagesSnapshot = await chatDoc.ref
      .collection("messages")
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    const messages = messagesSnapshot.docs.map((doc) => {
      const data = doc.data() as MessageData;
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.seconds ? {seconds: data.createdAt.seconds, nanoseconds: data.createdAt.nanoseconds} : data.createdAt,
      };
    });

    return messages.reverse(); // Return in chronological order
  } catch (error: any) {
    logger.error("Get messages error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get messages");
  }
});

/**
 * Send a message
 */
export const sendMessage = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {chatId, text} = request.data as {chatId: string; text: string};
    if (!chatId || !text) {
      throw new HttpsError("invalid-argument", "Chat ID and message text are required");
    }

    if (text.trim().length === 0) {
      throw new HttpsError("invalid-argument", "Message cannot be empty");
    }

    if (text.length > 1000) {
      throw new HttpsError("invalid-argument", "Message is too long (max 1000 characters)");
    }

    const chatDoc = await db.collection("chats").doc(chatId).get();
    if (!chatDoc.exists) {
      throw new HttpsError("not-found", "Chat not found");
    }

    const chatData = chatDoc.data() as ChatData;

    // Verify user is a participant
    if (!chatData.participants.includes(auth.uid)) {
      throw new HttpsError("permission-denied", "You are not a participant in this chat");
    }

    // Verify connection is still accepted
    const connectionDoc = await db.collection("connections").doc(chatData.connectionId).get();
    if (!connectionDoc.exists) {
      throw new HttpsError("not-found", "Connection not found");
    }

    const connectionData = connectionDoc.data() as ConnectionData;
    if (connectionData.status !== "accepted") {
      throw new HttpsError("permission-denied", "Connection is not accepted");
    }

    const now = admin.firestore.Timestamp.now();
    const otherUserId = chatData.participants.find((id) => id !== auth.uid)!;

    // Create message
    const messageRef = chatDoc.ref.collection("messages").doc();
    const messageData: MessageData = {
      senderId: auth.uid,
      text: text.trim(),
      createdAt: now,
      readBy: [auth.uid], // Sender has read their own message
    };

    await messageRef.set(messageData);

    // Update chat's last message and updatedAt
    await chatDoc.ref.update({
      lastMessage: {
        text: text.trim(),
        senderId: auth.uid,
        createdAt: now,
      },
      updatedAt: now,
    });

    // Send notification to other participant
    await db.collection("notifications").add({
      userId: otherUserId,
      type: "new_message",
      title: "New Message",
      message: text.trim().length > 50 ? text.trim().substring(0, 50) + "..." : text.trim(),
      read: false,
      data: {
        chatId,
        senderId: auth.uid,
      },
      status: "pending",
      createdAt: now,
    });

    return {
      success: true,
      messageId: messageRef.id,
      message: "Message sent",
    };
  } catch (error: any) {
    logger.error("Send message error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to send message");
  }
});

/**
 * Update typing status
 */
export const updateTypingStatus = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {chatId, isTyping} = request.data as {chatId: string; isTyping: boolean};
    if (!chatId) {
      throw new HttpsError("invalid-argument", "Chat ID is required");
    }

    const chatDoc = await db.collection("chats").doc(chatId).get();
    if (!chatDoc.exists) {
      throw new HttpsError("not-found", "Chat not found");
    }

    const chatData = chatDoc.data() as ChatData;
    if (!chatData.participants.includes(auth.uid)) {
      throw new HttpsError("permission-denied", "You are not a participant in this chat");
    }

    const updateData: any = {};
    if (isTyping) {
      updateData[`typing.${auth.uid}`] = admin.firestore.FieldValue.serverTimestamp();
    } else {
      updateData[`typing.${auth.uid}`] = admin.firestore.FieldValue.delete();
    }

    await chatDoc.ref.update(updateData);

    return {success: true};
  } catch (error: any) {
    logger.error("Update typing status error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to update typing status");
  }
});

/**
 * Mark messages as read
 */
export const markMessagesAsRead = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {chatId} = request.data as {chatId: string};
    if (!chatId) {
      throw new HttpsError("invalid-argument", "Chat ID is required");
    }

    const chatDoc = await db.collection("chats").doc(chatId).get();
    if (!chatDoc.exists) {
      throw new HttpsError("not-found", "Chat not found");
    }

    const chatData = chatDoc.data() as ChatData;
    if (!chatData.participants.includes(auth.uid)) {
      throw new HttpsError("permission-denied", "You are not a participant in this chat");
    }

    // Get unread messages (messages not read by current user)
    const allMessages = await chatDoc.ref
      .collection("messages")
      .where("senderId", "!=", auth.uid)
      .get();

    const batch = db.batch();
    allMessages.docs.forEach((doc) => {
      const messageData = doc.data() as MessageData;
      if (!messageData.readBy.includes(auth.uid)) {
        batch.update(doc.ref, {
          readBy: admin.firestore.FieldValue.arrayUnion(auth.uid),
        });
      }
    });

    if (allMessages.docs.length > 0) {
      await batch.commit();
    }

    return {
      success: true,
      message: "Messages marked as read",
    };
  } catch (error: any) {
    logger.error("Mark messages as read error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to mark messages as read");
  }
});

/**
 * Get user's notifications
 */
export const getNotifications = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {limit = 50} = request.data as {limit?: number};

    const notificationsSnapshot = await db
      .collection("notifications")
      .where("userId", "==", auth.uid)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    const notifications = notificationsSnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.seconds ? {seconds: data.createdAt.seconds, nanoseconds: data.createdAt.nanoseconds} : data.createdAt,
        readAt: data.readAt?.seconds ? {seconds: data.readAt.seconds, nanoseconds: data.readAt.nanoseconds} : data.readAt,
        sentAt: data.sentAt?.seconds ? {seconds: data.sentAt.seconds, nanoseconds: data.sentAt.nanoseconds} : data.sentAt,
      };
    });

    return notifications;
  } catch (error: any) {
    logger.error("Get notifications error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get notifications");
  }
});

/**
 * Mark notification as read
 */
export const markNotificationAsRead = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {notificationId} = request.data as {notificationId: string};
    if (!notificationId) {
      throw new HttpsError("invalid-argument", "Notification ID is required");
    }

    const notificationDoc = await db.collection("notifications").doc(notificationId).get();
    if (!notificationDoc.exists) {
      throw new HttpsError("not-found", "Notification not found");
    }

    const notificationData = notificationDoc.data() as NotificationData;
    if (notificationData.userId !== auth.uid) {
      throw new HttpsError("permission-denied", "You can only mark your own notifications as read");
    }

    if (notificationData.read) {
      return {
        success: true,
        message: "Notification already marked as read",
      };
    }

    await notificationDoc.ref.update({
      read: true,
      readAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    return {
      success: true,
      message: "Notification marked as read",
    };
  } catch (error: any) {
    logger.error("Mark notification as read error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to mark notification as read");
  }
});

/**
 * Mark all notifications as read for a user
 */
export const markAllNotificationsAsRead = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    // Get all notifications for the user (not just unread ones)
    // We'll filter in memory to handle cases where read field might be undefined
    const allNotifications = await db
      .collection("notifications")
      .where("userId", "==", auth.uid)
      .get();

    // Filter for unread notifications (read === false or read === undefined)
    const unreadNotifications = allNotifications.docs.filter((doc) => {
      const data = doc.data();
      return data.read === false || data.read === undefined;
    });

    logger.info(`[markAllNotificationsAsRead] Found ${unreadNotifications.length} unread notifications out of ${allNotifications.docs.length} total`);

    const batch = db.batch();
    unreadNotifications.forEach((doc) => {
      batch.update(doc.ref, {
        read: true,
        readAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    });

    if (unreadNotifications.length > 0) {
      await batch.commit();
      logger.info(`[markAllNotificationsAsRead] Successfully marked ${unreadNotifications.length} notifications as read`);
    }

    return {
      success: true,
      count: unreadNotifications.length,
      message: `Marked ${unreadNotifications.length} notification(s) as read`,
    };
  } catch (error: any) {
    logger.error("Mark all notifications as read error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to mark all notifications as read");
  }
});

/**
 * Get or create chat for a connection
 */
export const getOrCreateChat = onCall(async (request) => {
  try {
    const {auth} = request;
    if (!auth || !auth.uid) {
      throw new HttpsError("unauthenticated", "User must be authenticated");
    }

    const {connectionId} = request.data as {connectionId: string};
    if (!connectionId) {
      throw new HttpsError("invalid-argument", "Connection ID is required");
    }

    // Get connection
    const connectionDoc = await db.collection("connections").doc(connectionId).get();
    if (!connectionDoc.exists) {
      throw new HttpsError("not-found", "Connection not found");
    }

    const connectionData = connectionDoc.data() as ConnectionData;
    
    // Verify user is part of this connection
    if (connectionData.fromUserId !== auth.uid && connectionData.toUserId !== auth.uid) {
      throw new HttpsError("permission-denied", "You are not part of this connection");
    }

    // Verify connection is accepted
    if (connectionData.status !== "accepted") {
      throw new HttpsError("failed-precondition", "Connection must be accepted to chat");
    }

    // Check if chat already exists
    const participants = [connectionData.fromUserId, connectionData.toUserId].sort();
    const existingChats = await db
      .collection("chats")
      .where("connectionId", "==", connectionId)
      .limit(1)
      .get();

    if (!existingChats.empty) {
      const chatDoc = existingChats.docs[0];
      const chatData = chatDoc.data() as ChatData;
      
      // Get other user's profile
      const otherUserId = chatData.participants.find((id) => id !== auth.uid)!;
      const userDoc = await db.collection("users").doc(otherUserId).get();
      let otherUser: any = null;
      if (userDoc.exists) {
        const userData = userDoc.data() as UserData;
        otherUser = {
          id: otherUserId,
          email: userData.email,
          role: userData.role,
        };

        if (userData.role === "chef") {
          const chefProfile = await db.collection("chefProfiles").doc(otherUserId).get();
          if (chefProfile.exists) {
            const profileData = chefProfile.data();
            otherUser.name = profileData?.fullName;
            otherUser.avatar = profileData?.avatarUrl;
          }
        } else {
          const fanProfile = await db.collection("fanProfiles").doc(otherUserId).get();
          if (fanProfile.exists) {
            const profileData = fanProfile.data();
            otherUser.name = profileData?.displayName;
            otherUser.avatar = profileData?.photoURL;
          }
        }
      }

      return {
        id: chatDoc.id,
        ...chatData,
        otherUser,
        updatedAt: chatData.updatedAt?.seconds ? {seconds: chatData.updatedAt.seconds, nanoseconds: chatData.updatedAt.nanoseconds} : chatData.updatedAt,
        createdAt: chatData.createdAt?.seconds ? {seconds: chatData.createdAt.seconds, nanoseconds: chatData.createdAt.nanoseconds} : chatData.createdAt,
      };
    }

    // Create new chat
    const now = admin.firestore.Timestamp.now();
    const chatRef = db.collection("chats").doc();
    const chatData: ChatData = {
      participants,
      connectionId: connectionDoc.id,
      updatedAt: now,
      createdAt: now,
    };
    await chatRef.set(chatData);

    // Get other user's profile
    const otherUserId = participants.find((id) => id !== auth.uid)!;
    const userDoc = await db.collection("users").doc(otherUserId).get();
    let otherUser: any = null;
    if (userDoc.exists) {
      const userData = userDoc.data() as UserData;
      otherUser = {
        id: otherUserId,
        email: userData.email,
        role: userData.role,
      };

      if (userData.role === "chef") {
        const chefProfile = await db.collection("chefProfiles").doc(otherUserId).get();
        if (chefProfile.exists) {
          const profileData = chefProfile.data();
          otherUser.name = profileData?.fullName;
          otherUser.avatar = profileData?.avatarUrl;
        }
      } else {
        const fanProfile = await db.collection("fanProfiles").doc(otherUserId).get();
        if (fanProfile.exists) {
          const profileData = fanProfile.data();
          otherUser.name = profileData?.displayName;
          otherUser.avatar = profileData?.photoURL;
        }
      }
    }

    return {
      id: chatRef.id,
      ...chatData,
      otherUser,
      updatedAt: chatData.updatedAt?.seconds ? {seconds: chatData.updatedAt.seconds, nanoseconds: chatData.updatedAt.nanoseconds} : chatData.updatedAt,
      createdAt: chatData.createdAt?.seconds ? {seconds: chatData.createdAt.seconds, nanoseconds: chatData.createdAt.nanoseconds} : chatData.createdAt,
    };
  } catch (error: any) {
    logger.error("Get or create chat error", error);
    if (error instanceof HttpsError) {
      throw error;
    }
    throw new HttpsError("internal", error.message || "Failed to get or create chat");
  }
});
