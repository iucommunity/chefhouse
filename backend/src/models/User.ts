import mongoose, { Schema, Document } from 'mongoose'

/**
 * Users Collection - AUTH + IDENTITY ROOT
 * One document per person
 * Never store profile info here
 */
export interface IUser extends Document {
  email: string
  emailVerified: boolean
  role: 'chef' | 'fan' | 'restaurant_admin'
  status: 'active' | 'suspended' | 'deleted'
  createdAt: Date
  updatedAt: Date
  lastLoginAt?: Date
  authProvider: 'email' | 'google' | 'apple'
  onboardingCompleted: boolean
  // Auth tokens (temporary)
  emailVerificationToken?: string
  magicLinkToken?: string
  magicLinkExpires?: Date
}

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: ['chef', 'fan', 'restaurant_admin'],
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'suspended', 'deleted'],
      default: 'active',
    },
    lastLoginAt: {
      type: Date,
    },
    authProvider: {
      type: String,
      enum: ['email', 'google', 'apple'],
      default: 'email',
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
    // Temporary auth tokens
    emailVerificationToken: {
      type: String,
      select: false,
    },
    magicLinkToken: {
      type: String,
      select: false,
    },
    magicLinkExpires: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
  }
)

// Indexes
UserSchema.index({ email: 1 }, { unique: true })
UserSchema.index({ status: 1 })
UserSchema.index({ role: 1 })

export default mongoose.model<IUser>('User', UserSchema)
