import mongoose, { Schema, Document } from 'mongoose'

/**
 * Chef Profiles Collection
 * Chef = human creator
 */
export interface IChefProfile extends Document {
  userId: mongoose.Types.ObjectId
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
  createdAt: Date
  updatedAt: Date
}

const ChefProfileSchema = new Schema<IChefProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    bio: {
      type: String,
      maxlength: [1000, 'Bio must be less than 1000 characters'],
    },
    culinaryPhilosophy: {
      type: String,
      maxlength: [500, 'Culinary philosophy must be less than 500 characters'],
    },
    experienceLevel: {
      type: String,
      enum: ['0-2', '3-5', '6-10', '10+'],
    },
    primaryLocation: {
      city: String,
      country: String,
    },
    cookingStyles: [{
      type: String,
      trim: true,
    }],
    avatarUrl: {
      type: String,
    },
    coverImageUrl: {
      type: String,
    },
    verified: {
      type: Boolean,
      default: false,
    },
    socialLinks: {
      instagram: String,
      website: String,
    },
  },
  {
    timestamps: true,
  }
)

// Indexes
ChefProfileSchema.index({ userId: 1 }, { unique: true })
ChefProfileSchema.index({ verified: 1 })
ChefProfileSchema.index({ 'primaryLocation.city': 1, 'primaryLocation.country': 1 })

export default mongoose.model<IChefProfile>('ChefProfile', ChefProfileSchema)

