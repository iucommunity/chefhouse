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
import { signInWithCustomToken } from 'firebase/auth'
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

  // Session operations
  getSessions: async (chefId?: string, limitCount: number = 20) => {
    const constraints: QueryConstraint[] = [orderBy('startTime', 'asc'), limit(limitCount)]
    if (chefId) {
      constraints.unshift(where('chefId', '==', chefId))
    }
    return firestoreService.getCollection('sessions', ...constraints)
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

  // Upload venue image
  uploadVenueImage: async (venueId: string, file: File): Promise<string> => {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      throw new Error('File must be an image')
    }
    
    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      throw new Error('Image size must be less than 10MB')
    }
    
    const path = `venues/${venueId}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
    return storageService.uploadFile(path, file)
  },
}

// Venue Service (Public)
export const venueService = {
  // Get all approved venues
  getVenues: async (params?: {city?: string; country?: string}) => {
    const getVenuesFn = httpsCallable(functions, 'getVenues')
    const result = await getVenuesFn(params || {})
    return result.data as any[]
  },
  // Get venue by ID
  getVenue: async (venueId: string) => {
    const getVenueFn = httpsCallable(functions, 'getVenue')
    const result = await getVenueFn({ venueId })
    return result.data as any
  },
}

// Connection Service
export const connectionService = {
  requestConnection: async (toUserId: string) => {
    const requestConnectionFn = httpsCallable(functions, 'requestConnection')
    const result = await requestConnectionFn({ toUserId })
    return result.data as { success: boolean; connectionId: string; message: string }
  },
  acceptConnection: async (connectionId: string) => {
    const acceptConnectionFn = httpsCallable(functions, 'acceptConnection')
    const result = await acceptConnectionFn({ connectionId })
    return result.data as { success: boolean; connectionId: string; chatId: string; message: string }
  },
  rejectConnection: async (connectionId: string) => {
    const rejectConnectionFn = httpsCallable(functions, 'rejectConnection')
    const result = await rejectConnectionFn({ connectionId })
    return result.data as { success: boolean; message: string }
  },
  blockConnection: async (userId: string) => {
    const blockConnectionFn = httpsCallable(functions, 'blockConnection')
    const result = await blockConnectionFn({ userId })
    return result.data as { success: boolean; message: string }
  },
  getConnections: async (params?: {
    status?: 'requested' | 'accepted' | 'blocked'
    connectionType?: 'fan_connection' | 'fan_chef' | 'chef_connection'
    limit?: number
  }) => {
    const getConnectionsFn = httpsCallable(functions, 'getConnections')
    const result = await getConnectionsFn(params || {})
    return result.data as any[]
  },
}

// Messaging Service
export const messagingService = {
  getChats: async () => {
    const getChatsFn = httpsCallable(functions, 'getChats')
    try {
      const result = await getChatsFn({})
      return result.data as any[]
    } catch (error: any) {
      // Log the full error for debugging
      console.error('getChats error:', {
        code: error.code,
        message: error.message,
        details: error.details,
      })
      
      // Re-throw with more context
      if (error.code === 'unauthenticated' || error.message?.includes('authenticated')) {
        throw new Error('User must be authenticated to get chats')
      }
      if (error.code === 'functions/not-found') {
        throw new Error('Function not found. Please check if the function is deployed.')
      }
      if (error.code === 'functions/invalid-argument') {
        throw new Error('Invalid request. Please try again.')
      }
      if (error.code === 'functions/failed-precondition') {
        throw new Error('Database index is still building. Please wait a few minutes and try again.')
      }
      throw error
    }
  },
  getOrCreateChat: async (connectionId: string) => {
    const getOrCreateChatFn = httpsCallable(functions, 'getOrCreateChat')
    const result = await getOrCreateChatFn({ connectionId })
    return result.data as any
  },
  getMessages: async (chatId: string, limit?: number) => {
    const getMessagesFn = httpsCallable(functions, 'getMessages')
    const result = await getMessagesFn({ chatId, limit })
    return result.data as any[]
  },
  sendMessage: async (chatId: string, text: string) => {
    const sendMessageFn = httpsCallable(functions, 'sendMessage')
    const result = await sendMessageFn({ chatId, text })
    return result.data as { success: boolean; messageId: string; message: string }
  },
  markMessagesAsRead: async (chatId: string) => {
    const markMessagesAsReadFn = httpsCallable(functions, 'markMessagesAsRead')
    const result = await markMessagesAsReadFn({ chatId })
    return result.data as { success: boolean; message: string }
  },
  updateTypingStatus: async (chatId: string, isTyping: boolean) => {
    const updateTypingStatusFn = httpsCallable(functions, 'updateTypingStatus')
    const result = await updateTypingStatusFn({ chatId, isTyping })
    return result.data as { success: boolean }
  },
}

// Session Service
export const sessionService = {
  // Create session
  createSession: async (sessionData: any) => {
    const createSessionFn = httpsCallable(functions, 'createSession')
    const result = await createSessionFn(sessionData)
    return result.data as any
  },

  // Update session
  updateSession: async (sessionId: string, sessionData: any) => {
    const updateSessionFn = httpsCallable(functions, 'updateSession')
    const result = await updateSessionFn({ sessionId, ...sessionData })
    return result.data as any
  },

  // Publish session
  publishSession: async (sessionId: string) => {
    const publishSessionFn = httpsCallable(functions, 'publishSession')
    const result = await publishSessionFn({ sessionId })
    return result.data as any
  },

  // Mark session as completed
  completeSession: async (sessionId: string) => {
    const completeSessionFn = httpsCallable(functions, 'completeSession')
    const result = await completeSessionFn({ sessionId })
    return result.data as any
  },

  // Unpublish session
  unpublishSession: async (sessionId: string) => {
    const unpublishSessionFn = httpsCallable(functions, 'unpublishSession')
    const result = await unpublishSessionFn({ sessionId })
    return result.data as any
  },

  // Cancel session
  cancelSession: async (sessionId: string) => {
    const cancelSessionFn = httpsCallable(functions, 'cancelSession')
    const result = await cancelSessionFn({ sessionId })
    return result.data as any
  },

  // Get single session
  getSession: async (sessionId: string) => {
    const getSessionFn = httpsCallable(functions, 'getSession')
    const result = await getSessionFn({ sessionId })
    return result.data as any
  },

  // Get chef sessions
  getChefSessions: async (chefId: string, status?: string) => {
    const getChefSessionsFn = httpsCallable(functions, 'getChefSessions')
    const result = await getChefSessionsFn({ chefId, status })
    return result.data as any[]
  },

  // Get discoverable sessions (for discovery/explore page)
  getDiscoverableSessions: async (filters?: {
    timeFilter?: 'thisWeek' | 'thisMonth' | 'later'
    categoryFilter?: string
    skillLevelFilter?: string
    city?: string
    limit?: number
  }) => {
    const getDiscoverableSessionsFn = httpsCallable(functions, 'getDiscoverableSessions')
    const result = await getDiscoverableSessionsFn(filters || {})
    return result.data as any[]
  },

  // Save a session (bookmark)
  saveSession: async (sessionId: string) => {
    const saveSessionFn = httpsCallable(functions, 'saveSession')
    const result = await saveSessionFn({ sessionId })
    return result.data as any
  },

  // Unsave a session (remove bookmark)
  unsaveSession: async (sessionId: string) => {
    const unsaveSessionFn = httpsCallable(functions, 'unsaveSession')
    const result = await unsaveSessionFn({ sessionId })
    return result.data as any
  },

  // Get saved sessions for current user
  getSavedSessions: async () => {
    const getSavedSessionsFn = httpsCallable(functions, 'getSavedSessions')
    const result = await getSavedSessionsFn({})
    return result.data as any[]
  },

  // Join a session
  joinSession: async (sessionId: string) => {
    const joinSessionFn = httpsCallable(functions, 'joinSession')
    const result = await joinSessionFn({ sessionId })
    return result.data as any
  },

  // Cancel join
  cancelJoin: async (sessionId: string) => {
    const cancelJoinFn = httpsCallable(functions, 'cancelJoin')
    const result = await cancelJoinFn({ sessionId })
    return result.data as any
  },

  // Get session attendees (chef view)
  getSessionAttendees: async (sessionId: string) => {
    const getSessionAttendeesFn = httpsCallable(functions, 'getSessionAttendees')
    const result = await getSessionAttendeesFn({ sessionId })
    return result.data as any[]
  },

  // Get user's joined sessions
  getUserJoinedSessions: async () => {
    const getUserJoinedSessionsFn = httpsCallable(functions, 'getUserJoinedSessions')
    const result = await getUserJoinedSessionsFn({})
    return result.data as any[]
  },
}

// Payment Service
export const paymentService = {
  // Create checkout session
  createCheckoutSession: async (sessionId: string, attendanceId: string) => {
    const createCheckoutSessionFn = httpsCallable(functions, 'createCheckoutSession')
    const result = await createCheckoutSessionFn({ sessionId, attendanceId })
    return result.data as { checkoutUrl: string; paymentId: string }
  },

  // Get payment details
  getPayment: async (paymentId: string) => {
    const getPaymentFn = httpsCallable(functions, 'getPayment')
    const result = await getPaymentFn({ paymentId })
    return result.data as any
  },

  // Get user payments
  getUserPayments: async (role?: 'payer' | 'chef') => {
    const getUserPaymentsFn = httpsCallable(functions, 'getUserPayments')
    const result = await getUserPaymentsFn({ role })
    return result.data as any[]
  },

  // Process refund
  processRefund: async (paymentId: string, reason?: string) => {
    const processRefundFn = httpsCallable(functions, 'processRefund')
    const result = await processRefundFn({ paymentId, reason })
    return result.data as { success: boolean; refundId: string }
  },
  
  // Get chef earnings summary
  getChefEarnings: async () => {
    const getChefEarningsFn = httpsCallable(functions, 'getChefEarnings')
    const result = await getChefEarningsFn({})
    return result.data as any
  },
  
  // Schedule payouts for eligible payments
  schedulePayouts: async (chefId?: string) => {
    const schedulePayoutsFn = httpsCallable(functions, 'schedulePayouts')
    const result = await schedulePayoutsFn({ chefId })
    return result.data as any
  },
  
  // Process manual payout (mark as paid_out)
  processPayout: async (paymentIds: string[], chefId?: string) => {
    const processPayoutFn = httpsCallable(functions, 'processPayout')
    const result = await processPayoutFn({ paymentIds, chefId })
    return result.data as any
  },
  
  // Process payout using Stripe Connect transfer
  processPayoutWithStripe: async (paymentIds: string[], chefId?: string) => {
    const processPayoutWithStripeFn = httpsCallable(functions, 'processPayoutWithStripe')
    const result = await processPayoutWithStripeFn({ paymentIds, chefId })
    return result.data as any
  },
}

// Review Service
export const reviewService = {
  // Create review
  createReview: async (reviewData: {
    sessionId: string
    rating: number
    whatStoodOut?: string
    asDescribed?: string
    wouldAttendAgain?: string
    privateFeedback?: string
  }) => {
    const createReviewFn = httpsCallable(functions, 'createReview')
    const result = await createReviewFn(reviewData)
    return result.data as any
  },

  // Get session reviews
  getSessionReviews: async (sessionId: string) => {
    const getSessionReviewsFn = httpsCallable(functions, 'getSessionReviews')
    const result = await getSessionReviewsFn({ sessionId })
    return result.data as any
  },

  // Get chef reviews
  getChefReviews: async (chefId: string) => {
    const getChefReviewsFn = httpsCallable(functions, 'getChefReviews')
    const result = await getChefReviewsFn({ chefId })
    return result.data as any
  },

  // Get chef private feedback
  getChefPrivateFeedback: async () => {
    const getChefPrivateFeedbackFn = httpsCallable(functions, 'getChefPrivateFeedback')
    const result = await getChefPrivateFeedbackFn({})
    return result.data as any
  },
}

// Stripe Connect Service
export const stripeConnectService = {
  createConnectAccount: async () => {
    const createConnectAccountFn = httpsCallable(functions, 'createStripeConnectAccount')
    const result = await createConnectAccountFn({})
    return result.data as { accountId: string; message: string }
  },
  
  createOnboardingLink: async () => {
    const createOnboardingLinkFn = httpsCallable(functions, 'createStripeConnectOnboardingLink')
    const result = await createOnboardingLinkFn({})
    return result.data as { url: string; expiresAt: number }
  },
  
  getAccountStatus: async () => {
    const getAccountStatusFn = httpsCallable(functions, 'getStripeConnectAccountStatus')
    const result = await getAccountStatusFn({})
    return result.data as {
      hasAccount: boolean
      accountId: string | null
      status: string | null
      detailsSubmitted: boolean
      chargesEnabled: boolean
      payoutsEnabled: boolean
    }
  },
}

// Fan Profile Service
export const fanProfileService = {
  // Create fan profile
  createProfile: async (profileData: {
    displayName: string
    location?: { city: string; country?: string }
    cuisineInterests?: string[]
    dietaryPreferences?: string[]
    experienceTypeInterests?: string[]
    bio?: string
    photoURL?: string
  }) => {
    const createProfileFn = httpsCallable(functions, 'createFanProfile')
    const result = await createProfileFn(profileData)
    return result.data as { message: string; profileId: string }
  },

  // Update fan profile
  updateProfile: async (profileData: {
    displayName?: string
    location?: { city: string; country?: string }
    cuisineInterests?: string[]
    dietaryPreferences?: string[]
    experienceTypeInterests?: string[]
    bio?: string
    photoURL?: string
  }) => {
    const updateProfileFn = httpsCallable(functions, 'updateFanProfile')
    const result = await updateProfileFn(profileData)
    return result.data as { message: string; profileCompleted: boolean }
  },

  // Get fan profile
  getProfile: async (fanId: string) => {
    const getProfileFn = httpsCallable(functions, 'getFanProfile')
    const result = await getProfileFn({ fanId })
    return result.data as any
  },

  // Check if fan profile is complete
  checkComplete: async () => {
    const checkCompleteFn = httpsCallable(functions, 'checkFanProfileComplete')
    const result = await checkCompleteFn({})
    return result.data as {
      exists: boolean
      complete: boolean
      reason?: string
      fields?: {
        displayName: boolean
        location: boolean
        cuisineInterests: boolean
        experienceTypeInterests: boolean
      }
    }
  },
}

// Admin Service
const adminService = {
  getUsers: async (params?: {role?: string; status?: string; limit?: number}) => {
    const getUsersFn = httpsCallable(functions, 'adminGetUsers')
    const result = await getUsersFn(params || {})
    return result.data as any[]
  },
  updateUserStatus: async (params: {userId: string; status: 'active' | 'suspended'; reason?: string}) => {
    const updateUserStatusFn = httpsCallable(functions, 'adminUpdateUserStatus')
    const result = await updateUserStatusFn(params)
    return result.data as { success: boolean; message: string }
  },
  getSessions: async (params?: {status?: string; chefId?: string; limit?: number}) => {
    const getSessionsFn = httpsCallable(functions, 'adminGetSessions')
    const result = await getSessionsFn(params || {})
    return result.data as any[]
  },
  cancelSession: async (params: {sessionId: string; reason?: string}) => {
    const cancelSessionFn = httpsCallable(functions, 'adminCancelSession')
    const result = await cancelSessionFn(params)
    return result.data as { success: boolean; message: string }
  },
  getPayments: async (params?: {status?: string; chefId?: string; payerId?: string; limit?: number}) => {
    const getPaymentsFn = httpsCallable(functions, 'adminGetPayments')
    const result = await getPaymentsFn(params || {})
    return result.data as any[]
  },
  refundPayment: async (params: {paymentId: string; reason?: string}) => {
    const refundPaymentFn = httpsCallable(functions, 'adminRefundPayment')
    const result = await refundPaymentFn(params)
    return result.data as { success: boolean; refundId: string; message: string }
  },
  getReviews: async (params?: {status?: string; chefId?: string; sessionId?: string; limit?: number}) => {
    const getReviewsFn = httpsCallable(functions, 'adminGetReviews')
    const result = await getReviewsFn(params || {})
    return result.data as any[]
  },
  removeReview: async (params: {reviewId: string; reason?: string}) => {
    const removeReviewFn = httpsCallable(functions, 'adminRemoveReview')
    const result = await removeReviewFn(params)
    return result.data as { success: boolean; message: string }
  },
  getVenues: async (params?: {status?: string; limit?: number}) => {
    const getVenuesFn = httpsCallable(functions, 'adminGetVenues')
    const result = await getVenuesFn(params || {})
    return result.data as any[]
  },
  createVenue: async (params: {
    name: string
    type?: 'restaurant' | 'private_venue' | 'event_space' | 'cooking_studio' | 'other'
    address: {
      street?: string
      city: string
      state?: string
      country: string
      zipCode?: string
    }
    location?: { lat: number; lng: number }
    capacity?: number
    amenities?: string[]
    description?: string
    images?: string[]
    defaultVenueShare?: number
  }) => {
    const createVenueFn = httpsCallable(functions, 'createVenue')
    const result = await createVenueFn(params)
    return result.data as { success: boolean; venueId: string; message: string }
  },
  updateVenue: async (params: {
    venueId: string
    name?: string
    type?: 'restaurant' | 'private_venue' | 'event_space' | 'cooking_studio' | 'other'
    address?: {
      street?: string
      city?: string
      state?: string
      country?: string
      zipCode?: string
    }
    location?: { lat: number; lng: number }
    capacity?: number
    amenities?: string[]
    description?: string
    images?: string[]
    defaultVenueShare?: number
  }) => {
    const updateVenueFn = httpsCallable(functions, 'updateVenue')
    const result = await updateVenueFn(params)
    return result.data as { success: boolean; message: string }
  },
  getFailedNotifications: async (params?: {limit?: number}) => {
    const getFailedNotificationsFn = httpsCallable(functions, 'adminGetFailedNotifications')
    const result = await getFailedNotificationsFn(params || {})
    return result.data as any[]
  },
}

export const notificationService = {
  getNotifications: async (params?: {limit?: number}) => {
    const getNotificationsFn = httpsCallable(functions, 'getNotifications')
    const result = await getNotificationsFn(params || {})
    return result.data as any[]
  },
  markAsRead: async (notificationId: string) => {
    const markAsReadFn = httpsCallable(functions, 'markNotificationAsRead')
    const result = await markAsReadFn({ notificationId })
    return result.data as { success: boolean; message: string }
  },
  markAllAsRead: async () => {
    const markAllAsReadFn = httpsCallable(functions, 'markAllNotificationsAsRead')
    const result = await markAllAsReadFn({})
    return result.data as { success: boolean; count: number; message: string }
  },
}

export default {
  auth: authService,
  firestore: firestoreService,
  storage: storageService,
  chefProfile: chefProfileService,
  session: sessionService,
  payment: paymentService,
  review: reviewService,
  stripeConnect: stripeConnectService,
  fanProfile: fanProfileService,
  admin: adminService,
  venue: venueService,
  connection: connectionService,
  messaging: messagingService,
  notification: notificationService,
}

