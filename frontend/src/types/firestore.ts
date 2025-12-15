import { Timestamp } from 'firebase/firestore'

// User - Auth + Identity Root
export interface User {
  id: string
  email: string
  emailVerified: boolean
  role: 'chef' | 'fan' | 'restaurant_admin'
  status: 'active' | 'suspended' | 'deleted'
  createdAt: Timestamp
  updatedAt: Timestamp
  lastLoginAt?: Timestamp
  authProvider: 'email' | 'google' | 'apple'
  onboardingCompleted: boolean
}

// Chef Profile
export interface ChefProfile {
  id: string
  userId: string
  fullName: string
  bio?: string
  culinaryPhilosophy?: string
  experienceLevel?: '0-2' | '3-5' | '6-10' | '10+'
  primaryLocation?: {
    city: string
    country: string
  }
  cookingStyles: string[]
  avatarUrl?: string
  coverImageUrl?: string
  verified: boolean
  socialLinks?: {
    instagram?: string
    website?: string
  }
  createdAt: Timestamp
  updatedAt: Timestamp
}

// Fan Profile
export interface FanProfile {
  id: string
  userId: string
  fullName: string
  preferences: string[]
  avatarUrl?: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

// Restaurant
export interface Restaurant {
  id: string
  name: string
  description?: string
  address: {
    street: string
    city: string
    country: string
    zipCode?: string
  }
  location: {
    latitude: number
    longitude: number
  }
  capacity?: number
  photos: string[]
  verified: boolean
  createdAt: Timestamp
  updatedAt: Timestamp
}

// Restaurant Member
export interface RestaurantMember {
  id: string
  restaurantId: string
  userId: string
  role: 'owner' | 'manager' | 'chef' | 'staff'
  createdAt: Timestamp
}

// Experience
export interface Experience {
  id: string
  chefId: string
  restaurantId?: string
  title: string
  description: string
  type: 'cooking_class' | 'dining_experience' | 'workshop' | 'private_event'
  price: number
  currency: string
  capacity: number
  startTime: Timestamp
  endTime: Timestamp
  status: 'draft' | 'published' | 'cancelled' | 'completed'
  coverImageUrl?: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

// Experience Attendee
export interface ExperienceAttendee {
  id: string
  experienceId: string
  userId: string
  role: 'attendee' | 'waitlist'
  ticketPrice: number
  checkedIn: boolean
  createdAt: Timestamp
}

// Post
export interface Post {
  id: string
  authorId: string
  type: 'story' | 'recipe' | 'tip' | 'experience_highlight'
  content: string
  mediaUrls: string[]
  visibility: 'public' | 'followers' | 'private'
  createdAt: Timestamp
  updatedAt: Timestamp
}

// Comment
export interface Comment {
  id: string
  postId?: string
  experienceId?: string
  authorId: string
  content: string
  createdAt: Timestamp
  updatedAt: Timestamp
}

// Follow
export interface Follow {
  id: string
  followerId: string
  followingChefId: string
  createdAt: Timestamp
}

// Payment
export interface Payment {
  id: string
  userId: string
  experienceId: string
  amount: number
  currency: string
  provider: 'stripe' | 'paypal' | 'other'
  status: 'pending' | 'completed' | 'failed' | 'refunded'
  createdAt: Timestamp
}

// Payout
export interface Payout {
  id: string
  chefId: string
  amount: number
  currency: string
  periodStart: Timestamp
  periodEnd: Timestamp
  status: 'pending' | 'processing' | 'completed' | 'failed'
  createdAt: Timestamp
}

// Notification
export interface Notification {
  id: string
  userId: string
  type: string
  payload: Record<string, any>
  read: boolean
  createdAt: Timestamp
}

