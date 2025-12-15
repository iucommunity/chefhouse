/**
 * Firebase Cloud Functions for ChefHouse
 * Authentication functions: register, magic link, email verification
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
  region: "us-central1", // Specify region for v2 functions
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
        experienceLevel: yearsExperience || null,
        primaryLocation: cookingLocation
          ? {
              city: cookingLocation,
              country: "",
            }
          : null,
        cookingStyles: [],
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

    // Clear magic link token (userData used below for return)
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
