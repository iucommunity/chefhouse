import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
  QueryConstraint,
  DocumentData,
} from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { signInWithCustomToken, User as FirebaseUser } from 'firebase/auth'
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { db, auth, storage, functions } from '../config/firebase'

// Auth Functions
export const authService = {
  // Register user
  register: async (data: {
    email: string
    name: string
    role?: 'chef' | 'fan'
    cookingLocation?: string
    yearsExperience?: string
    purpose?: string
  }) => {
    const registerFn = httpsCallable(functions, 'register')
    return await registerFn(data)
  },

  // Send magic link
  sendMagicLink: async (email: string) => {
    const sendMagicLinkFn = httpsCallable(functions, 'sendMagicLinkEmail')
    return await sendMagicLinkFn({ email })
  },

  // Verify magic link token
  verifyMagicLink: async (token: string) => {
    const verifyMagicLinkFn = httpsCallable(functions, 'verifyMagicLink')
    const result = await verifyMagicLinkFn({ token })
    const data = result.data as { customToken: string; userId: string; email: string; role: string; emailVerified: boolean }
    
    // Sign in with custom token
    const userCredential = await signInWithCustomToken(auth, data.customToken)
    return {
      user: userCredential.user,
      userData: data,
    }
  },

  // Verify email token
  verifyEmail: async (token: string) => {
    const verifyEmailFn = httpsCallable(functions, 'verifyEmail')
    const result = await verifyEmailFn({ token })
    const data = result.data as { customToken: string; userId: string; email: string; role: string; emailVerified: boolean }
    
    // Sign in with custom token
    const userCredential = await signInWithCustomToken(auth, data.customToken)
    return {
      user: userCredential.user,
      userData: data,
    }
  },

  // Resend verification email
  resendVerification: async (email: string) => {
    const resendVerificationFn = httpsCallable(functions, 'resendVerification')
    return await resendVerificationFn({ email })
  },
}

// Chef Profile Service
export const chefProfileService = {
  // Get chef profile
  getProfile: async (chefId: string) => {
    const getProfileFn = httpsCallable(functions, 'getChefProfile')
    const result = await getProfileFn({ chefId })
    return result.data as any
  },

  // Update chef profile
  updateProfile: async (profileData: any) => {
    const updateProfileFn = httpsCallable(functions, 'updateChefProfile')
    return await updateProfileFn(profileData)
  },

  // Publish chef profile
  publishProfile: async () => {
    const publishProfileFn = httpsCallable(functions, 'publishChefProfile')
    return await publishProfileFn({})
  },

  // Check if profile is complete
  checkComplete: async () => {
    const checkCompleteFn = httpsCallable(functions, 'checkChefProfileComplete')
    const result = await checkCompleteFn({})
    return result.data as { complete: boolean; published: boolean; hasRequiredFields: boolean }
  },
}

// Firestore Service
export const firestoreService = {
  // Generic get document
  getDoc: async <T>(collectionName: string, docId: string): Promise<T | null> => {
    const docRef = doc(db, collectionName, docId)
    const docSnap = await getDoc(docRef)
    if (docSnap.exists()) {
      return { id: docSnap.id, ...docSnap.data() } as T
    }
    return null
  },

  // Generic get collection
  getCollection: async <T>(
    collectionName: string,
    ...queryConstraints: QueryConstraint[]
  ): Promise<T[]> => {
    const collectionRef = collection(db, collectionName)
    const q = query(collectionRef, ...queryConstraints)
    const querySnapshot = await getDocs(q)
    return querySnapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as T))
  },

  // Generic set document
  setDoc: async (collectionName: string, docId: string, data: DocumentData) => {
    const docRef = doc(db, collectionName, docId)
    await setDoc(docRef, {
      ...data,
      updatedAt: Timestamp.now(),
    })
  },

  // Generic update document
  updateDoc: async (collectionName: string, docId: string, data: Partial<DocumentData>) => {
    const docRef = doc(db, collectionName, docId)
    await updateDoc(docRef, {
      ...data,
      updatedAt: Timestamp.now(),
    })
  },

  // Generic delete document
  deleteDoc: async (collectionName: string, docId: string) => {
    const docRef = doc(db, collectionName, docId)
    await deleteDoc(docRef)
  },

  // User operations
  getUser: async (userId: string) => {
    return firestoreService.getDoc('users', userId)
  },

  // Chef Profile operations
  getChefProfile: async (userId: string) => {
    const profiles = await firestoreService.getCollection('chefProfiles', where('userId', '==', userId), limit(1))
    return profiles[0] || null
  },

  // Fan Profile operations
  getFanProfile: async (userId: string) => {
    const profiles = await firestoreService.getCollection('fanProfiles', where('userId', '==', userId), limit(1))
    return profiles[0] || null
  },

  // Post operations
  getPosts: async (authorId?: string, limitCount: number = 20) => {
    const constraints: QueryConstraint[] = [orderBy('createdAt', 'desc'), limit(limitCount)]
    if (authorId) {
      constraints.unshift(where('authorId', '==', authorId))
    }
    return firestoreService.getCollection('posts', ...constraints)
  },

  // Experience operations
  getExperiences: async (chefId?: string, limitCount: number = 20) => {
    const constraints: QueryConstraint[] = [orderBy('startTime', 'asc'), limit(limitCount)]
    if (chefId) {
      constraints.unshift(where('chefId', '==', chefId))
    }
    return firestoreService.getCollection('experiences', ...constraints)
  },
}

// Storage Service
export const storageService = {
  // Upload file
  uploadFile: async (path: string, file: File): Promise<string> => {
    try {
      const storageRef = ref(storage, path)
      await uploadBytes(storageRef, file)
      return await getDownloadURL(storageRef)
    } catch (error: any) {
      console.error('Storage upload error:', error)
      throw new Error(`Failed to upload file: ${error.message || 'Unknown error'}`)
    }
  },

  // Delete file
  deleteFile: async (path: string): Promise<void> => {
    try {
      const storageRef = ref(storage, path)
      await deleteObject(storageRef)
    } catch (error: any) {
      console.error('Storage delete error:', error)
      // Don't throw - deletion failures are not critical
    }
  },

  // Upload avatar
  uploadAvatar: async (userId: string, file: File): Promise<string> => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      throw new Error('File must be an image')
    }
    
    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      throw new Error('Image size must be less than 5MB')
    }
    
    const path = `avatars/${userId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
    return storageService.uploadFile(path, file)
  },

  // Upload cover image
  uploadCover: async (userId: string, file: File): Promise<string> => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      throw new Error('File must be an image')
    }
    
    // Validate file size (max 10MB for covers)
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Cover image size must be less than 10MB')
    }
    
    const path = `covers/${userId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
    return storageService.uploadFile(path, file)
  },

  // Upload post media
  uploadPostMedia: async (postId: string, file: File): Promise<string> => {
    const path = `posts/${postId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
    return storageService.uploadFile(path, file)
  },
}

// Experience Service
export const experienceService = {
  // Create experience
  createExperience: async (experienceData: any) => {
    const createExperienceFn = httpsCallable(functions, 'createExperience')
    const result = await createExperienceFn(experienceData)
    return result.data as any
  },

  // Update experience
  updateExperience: async (experienceId: string, experienceData: any) => {
    const updateExperienceFn = httpsCallable(functions, 'updateExperience')
    const result = await updateExperienceFn({ experienceId, ...experienceData })
    return result.data as any
  },

  // Publish experience
  publishExperience: async (experienceId: string) => {
    const publishExperienceFn = httpsCallable(functions, 'publishExperience')
    const result = await publishExperienceFn({ experienceId })
    return result.data as any
  },

  // Unpublish experience
  unpublishExperience: async (experienceId: string) => {
    const unpublishExperienceFn = httpsCallable(functions, 'unpublishExperience')
    const result = await unpublishExperienceFn({ experienceId })
    return result.data as any
  },

  // Cancel experience
  cancelExperience: async (experienceId: string) => {
    const cancelExperienceFn = httpsCallable(functions, 'cancelExperience')
    const result = await cancelExperienceFn({ experienceId })
    return result.data as any
  },

  // Get single experience
  getExperience: async (experienceId: string) => {
    const getExperienceFn = httpsCallable(functions, 'getExperience')
    const result = await getExperienceFn({ experienceId })
    return result.data as any
  },

  // Get chef experiences
  getChefExperiences: async (chefId: string, status?: string) => {
    const getChefExperiencesFn = httpsCallable(functions, 'getChefExperiences')
    const result = await getChefExperiencesFn({ chefId, status })
    return result.data as any[]
  },
}

export default {
  auth: authService,
  firestore: firestoreService,
  storage: storageService,
  chefProfile: chefProfileService,
  experience: experienceService,
}

