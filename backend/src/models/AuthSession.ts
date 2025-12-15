import mongoose, { Schema, Document } from 'mongoose'

/**
 * Auth Sessions Collection
 * Professional session management
 */
export interface IAuthSession extends Document {
  userId: mongoose.Types.ObjectId
  tokenHash: string
  ipAddress: string
  userAgent: string
  expiresAt: Date
  createdAt: Date
}

const AuthSessionSchema = new Schema<IAuthSession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tokenHash: {
      type: String,
      required: true,
      index: true,
    },
    ipAddress: {
      type: String,
      required: true,
    },
    userAgent: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 }, // TTL index
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
)

// Indexes
AuthSessionSchema.index({ userId: 1, expiresAt: 1 })
AuthSessionSchema.index({ tokenHash: 1 }, { unique: true })

export default mongoose.model<IAuthSession>('AuthSession', AuthSessionSchema)

