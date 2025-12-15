import * as functions from 'firebase-functions'
import * as admin from 'firebase-admin'
import { sendVerificationEmail, sendMagicLink } from './services/emailService'

admin.initializeApp()

const db = admin.firestore()
const auth = admin.auth()

// Types
interface UserData {
  email: string
  emailVerified: boolean
  role: 'chef' | 'fan' | 'restaurant_admin'
  status: 'active' | 'suspended' | 'deleted'
  createdAt: admin.firestore.Timestamp
  updatedAt: admin.firestore.Timestamp
  lastLoginAt?: admin.firestore.Timestamp
  authProvider: 'email' | 'google' | 'apple'
  onboardingCompleted: boolean
  emailVerificationToken?: string
  magicLinkToken?: string
  magicLinkExpires?: admin.firestore.Timestamp
}

// Register user (creates Firebase Auth user + Firestore user doc)
export const register = functions.https.onCall(async (data, context) => {
  try {
    const { email, name, role = 'fan', cookingLocation, yearsExperience, purpose } = data

    if (!email || !name) {
      throw new functions.https.HttpsError('invalid-argument', 'Email and name are required')
    }

    // Check if user already exists in Firestore
    const usersRef = db.collection('users')
    const existingUserQuery = await usersRef.where('email', '==', email.toLowerCase()).limit(1).get()

    if (!existingUserQuery.empty) {
      throw new functions.https.HttpsError('already-exists', 'User already exists. Please sign in instead.')
    }

    // Create Firebase Auth user (temporary, will be verified via email)
    const userRecord = await auth.createUser({
      email: email.toLowerCase(),
      emailVerified: false,
      disabled: false,
    })

    // Generate verification token
    const verificationToken = admin.firestore().collection('_').doc().id

    // Create user document in Firestore
    const now = admin.firestore.Timestamp.now()
    const userData: UserData = {
      email: email.toLowerCase(),
      emailVerified: false,
      role: role === 'chef' ? 'chef' : 'fan',
      status: 'active',
      createdAt: now,
      updatedAt: now,
      authProvider: 'email',
      onboardingCompleted: false,
      emailVerificationToken: verificationToken,
    }

    await db.collection('users').doc(userRecord.uid).set(userData)

    // Create profile based on role
    if (role === 'chef') {
      await db.collection('chefProfiles').doc(userRecord.uid).set({
        userId: userRecord.uid,
        fullName: name,
        experienceLevel: yearsExperience || null,
        primaryLocation: cookingLocation ? {
          city: cookingLocation,
          country: '',
        } : null,
        cookingStyles: [],
        verified: false,
        createdAt: now,
        updatedAt: now,
      })
    } else {
      await db.collection('fanProfiles').doc(userRecord.uid).set({
        userId: userRecord.uid,
        fullName: name,
        preferences: purpose ? [purpose] : [],
        createdAt: now,
        updatedAt: now,
      })
    }

    // Send verification email
    await sendVerificationEmail(email, verificationToken, userRecord.uid)

    return {
      message: 'Verification email sent',
      email: userData.email,
      role: userData.role,
    }
  } catch (error: any) {
    if (error instanceof functions.https.HttpsError) {
      throw error
    }
    throw new functions.https.HttpsError('internal', error.message || 'Registration failed')
  }
})

// Send magic link
export const sendMagicLinkEmail = functions.https.onCall(async (data, context) => {
  try {
    const { email } = data

    if (!email) {
      throw new functions.https.HttpsError('invalid-argument', 'Email is required')
    }

    const usersRef = db.collection('users')
    const userQuery = await usersRef.where('email', '==', email.toLowerCase()).limit(1).get()

    if (userQuery.empty) {
      // Don't reveal if user exists for security
      return {
        message: 'If an account exists, a login link has been sent',
        email,
      }
    }

    const userDoc = userQuery.docs[0]
    const userData = userDoc.data() as UserData

    // Generate magic link token
    const magicLinkToken = admin.firestore().collection('_').doc().id
    const magicLinkExpires = admin.firestore.Timestamp.fromMillis(Date.now() + 15 * 60 * 1000) // 15 minutes

    await userDoc.ref.update({
      magicLinkToken,
      magicLinkExpires,
      updatedAt: admin.firestore.Timestamp.now(),
    })

    // Send magic link email
    await sendMagicLink(email, magicLinkToken, userDoc.id)

    return {
      message: 'Login link sent to your email',
      email,
    }
  } catch (error: any) {
    if (error instanceof functions.https.HttpsError) {
      throw error
    }
    throw new functions.https.HttpsError('internal', error.message || 'Failed to send magic link')
  }
})

// Verify magic link token
export const verifyMagicLink = functions.https.onCall(async (data, context) => {
  try {
    const { token } = data

    if (!token) {
      throw new functions.https.HttpsError('invalid-argument', 'Token is required')
    }

    const usersRef = db.collection('users')
    const userQuery = await usersRef
      .where('magicLinkToken', '==', token)
      .where('magicLinkExpires', '>', admin.firestore.Timestamp.now())
      .limit(1)
      .get()

    if (userQuery.empty) {
      throw new functions.https.HttpsError('unauthenticated', 'Invalid or expired link')
    }

    const userDoc = userQuery.docs[0]
    const userData = userDoc.data() as UserData

    // Clear magic link token
    await userDoc.ref.update({
      magicLinkToken: admin.firestore.FieldValue.delete(),
      magicLinkExpires: admin.firestore.FieldValue.delete(),
      lastLoginAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
    })

    // Create custom token for Firebase Auth
    const customToken = await auth.createCustomToken(userDoc.id)

    return {
      customToken,
      userId: userDoc.id,
      email: userData.email,
      role: userData.role,
      emailVerified: userData.emailVerified,
    }
  } catch (error: any) {
    if (error instanceof functions.https.HttpsError) {
      throw error
    }
    throw new functions.https.HttpsError('internal', error.message || 'Verification failed')
  }
})

// Verify email token
export const verifyEmail = functions.https.onCall(async (data, context) => {
  try {
    const { token } = data

    if (!token) {
      throw new functions.https.HttpsError('invalid-argument', 'Token is required')
    }

    const usersRef = db.collection('users')
    const userQuery = await usersRef
      .where('emailVerificationToken', '==', token)
      .limit(1)
      .get()

    if (userQuery.empty) {
      throw new functions.https.HttpsError('unauthenticated', 'Invalid verification token')
    }

    const userDoc = userQuery.docs[0]
    const userData = userDoc.data() as UserData

    // Mark email as verified
    await userDoc.ref.update({
      emailVerified: true,
      emailVerificationToken: admin.firestore.FieldValue.delete(),
      lastLoginAt: admin.firestore.Timestamp.now(),
      updatedAt: admin.firestore.Timestamp.now(),
    })

    // Also verify in Firebase Auth
    await auth.updateUser(userDoc.id, {
      emailVerified: true,
    })

    // Create custom token for Firebase Auth
    const customToken = await auth.createCustomToken(userDoc.id)

    return {
      customToken,
      userId: userDoc.id,
      email: userData.email,
      role: userData.role,
      emailVerified: true,
    }
  } catch (error: any) {
    if (error instanceof functions.https.HttpsError) {
      throw error
    }
    throw new functions.https.HttpsError('internal', error.message || 'Verification failed')
  }
})

// Resend verification email
export const resendVerification = functions.https.onCall(async (data, context) => {
  try {
    const { email } = data

    if (!email) {
      throw new functions.https.HttpsError('invalid-argument', 'Email is required')
    }

    const usersRef = db.collection('users')
    const userQuery = await usersRef.where('email', '==', email.toLowerCase()).limit(1).get()

    if (userQuery.empty) {
      throw new functions.https.HttpsError('not-found', 'User not found')
    }

    const userDoc = userQuery.docs[0]
    const userData = userDoc.data() as UserData

    if (userData.emailVerified) {
      return { message: 'Email already verified' }
    }

    // Generate new verification token
    const verificationToken = admin.firestore().collection('_').doc().id

    await userDoc.ref.update({
      emailVerificationToken: verificationToken,
      updatedAt: admin.firestore.Timestamp.now(),
    })

    // Send verification email
    await sendVerificationEmail(email, verificationToken, userDoc.id)

    return { message: 'Verification email sent' }
  } catch (error: any) {
    if (error instanceof functions.https.HttpsError) {
      throw error
    }
    throw new functions.https.HttpsError('internal', error.message || 'Failed to resend verification')
  }
})

