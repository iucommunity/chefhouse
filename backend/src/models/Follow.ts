import mongoose, { Schema, Document } from 'mongoose'

/**
 * Follows Collection
 */
export interface IFollow extends Document {
  followerId: mongoose.Types.ObjectId
  followingChefId: mongoose.Types.ObjectId
  createdAt: Date
}

const FollowSchema = new Schema<IFollow>(
  {
    followerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    followingChefId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
)

// Indexes
FollowSchema.index({ followerId: 1, followingChefId: 1 }, { unique: true })
FollowSchema.index({ followerId: 1 })
FollowSchema.index({ followingChefId: 1 })

export default mongoose.model<IFollow>('Follow', FollowSchema)

