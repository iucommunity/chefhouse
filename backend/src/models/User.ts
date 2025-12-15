import mongoose, { Schema, Document } from 'mongoose'
import bcrypt from 'bcryptjs'

export interface IUser extends Document {
  email: string
  username: string
  password: string
  name: string
  avatar?: string
  bio?: string
  role: 'user' | 'chef' | 'restaurant_owner' | 'admin'
  location?: {
    city: string
    country: string
    coordinates?: [number, number] // [longitude, latitude]
  }
  preferences?: {
    dietaryRestrictions: string[]
    favoriteCuisines: string[]
    priceRange: string
  }
  followers: mongoose.Types.ObjectId[]
  following: mongoose.Types.ObjectId[]
  isVerified: boolean
  emailVerified: boolean
  emailVerificationToken?: string
  magicLinkToken?: string
  magicLinkExpires?: Date
  createdAt: Date
  updatedAt: Date
  comparePassword(candidatePassword: string): Promise<boolean>
}

const UserSchema = new Schema<IUser>(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      minlength: [3, 'Username must be at least 3 characters'],
    },
    password: {
      type: String,
      required: false, // Optional for magic link flow
      minlength: [6, 'Password must be at least 6 characters'],
      select: false, // Don't return password by default
    },
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
    },
    avatar: {
      type: String,
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio must be less than 500 characters'],
    },
    role: {
      type: String,
      enum: ['user', 'chef', 'restaurant_owner', 'admin'],
      default: 'user',
    },
    location: {
      city: String,
      country: String,
      coordinates: {
        type: [Number],
        index: '2dsphere',
      },
    },
    preferences: {
      dietaryRestrictions: [String],
      favoriteCuisines: [String],
      priceRange: String,
    },
    followers: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    following: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    isVerified: {
      type: Boolean,
      default: false,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationToken: {
      type: String,
    },
    magicLinkToken: {
      type: String,
    },
    magicLinkExpires: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
)

// Indexes
UserSchema.index({ email: 1 }, { unique: true })
UserSchema.index({ username: 1 }, { unique: true })
UserSchema.index({ 'location.coordinates': '2dsphere' })

// Hash password before saving
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next()
  
  const salt = await bcrypt.genSalt(10)
  this.password = await bcrypt.hash(this.password, salt)
  next()
})

// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.password)
}

export default mongoose.model<IUser>('User', UserSchema)

