import mongoose, { Schema, Document } from 'mongoose'

/**
 * Fan Profiles Collection
 */
export interface IFanProfile extends Document {
  userId: mongoose.Types.ObjectId
  fullName: string
  preferences: string[]
  avatarUrl?: string
  createdAt: Date
  updatedAt: Date
}

const FanProfileSchema = new Schema<IFanProfile>(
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
    preferences: [{
      type: String,
      trim: true,
    }],
    avatarUrl: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
)

// Indexes
FanProfileSchema.index({ userId: 1 }, { unique: true })

export default mongoose.model<IFanProfile>('FanProfile', FanProfileSchema)

