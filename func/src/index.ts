/**
 * Firebase Cloud Functions for ChefHouse
 * Authentication functions: register, magic link, email verification
 * Chef Profile functions: create, update, get, publish
 */

import {setGlobalOptions} from "firebase-functions/v2";
import {onCall, HttpsError} from "firebase-functions/v2/https";
import * as logger from "firebase-functions/logger";
import * as admin from "firebase-admin";
import emailService from "./services/emailService";

// Initialize Firebase Admin
if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();
const auth = admin.auth();

// Set global options for all functions
setGlobalOptions({
  maxInstances: 10,
  region: "us-central1",
});

// Types
interface UserData {
  email: string;
  emailVerified: boolean;
  role: "chef" | "fan" | "restaurant_admin";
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
  experienceLevel: "0-2" | "3-5" | "6-10" | "10+" | null;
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
}

// Register user (creates Firebase Auth user + Firestore user doc)
export const register = onCall(async (request) => {
  try {
    const {email, name, role = "fan", cookingLocation, yearsExperience, purpose} =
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
        experienceLevel: yearsExperience || null,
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
    if (profileData.experienceLevel !== undefined) updateData.experienceLevel = profileData.experienceLevel || null;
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

// Check if chef profile is complete (for blocking experiences)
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
