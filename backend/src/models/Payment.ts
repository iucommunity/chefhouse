import mongoose, { Schema, Document } from 'mongoose'

/**
 * Payments Collection
 */
export interface IPayment extends Document {
  userId: mongoose.Types.ObjectId
  experienceId: mongoose.Types.ObjectId
  amount: number
  currency: string
  provider: 'stripe'
  status: 'pending' | 'completed' | 'failed'
  createdAt: Date
}

const PaymentSchema = new Schema<IPayment>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    experienceId: {
      type: Schema.Types.ObjectId,
      ref: 'Experience',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [0, 'Amount must be non-negative'],
    },
    currency: {
      type: String,
      required: true,
      default: 'USD',
      uppercase: true,
    },
    provider: {
      type: String,
      enum: ['stripe'],
      default: 'stripe',
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
)

// Indexes
PaymentSchema.index({ userId: 1, createdAt: -1 })
PaymentSchema.index({ experienceId: 1 })
PaymentSchema.index({ status: 1, createdAt: -1 })

export default mongoose.model<IPayment>('Payment', PaymentSchema)

