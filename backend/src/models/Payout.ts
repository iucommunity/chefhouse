import mongoose, { Schema, Document } from 'mongoose'

/**
 * Payouts Collection
 * CHEF EARNINGS
 */
export interface IPayout extends Document {
  chefId: mongoose.Types.ObjectId
  amount: number
  currency: string
  periodStart: Date
  periodEnd: Date
  status: 'pending' | 'paid'
  createdAt: Date
}

const PayoutSchema = new Schema<IPayout>(
  {
    chefId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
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
    periodStart: {
      type: Date,
      required: true,
    },
    periodEnd: {
      type: Date,
      required: true,
      validate: {
        validator: function (this: IPayout, value: Date) {
          return value > this.periodStart
        },
        message: 'Period end must be after period start',
      },
    },
    status: {
      type: String,
      enum: ['pending', 'paid'],
      default: 'pending',
      index: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
)

// Indexes
PayoutSchema.index({ chefId: 1, createdAt: -1 })
PayoutSchema.index({ status: 1, createdAt: -1 })
PayoutSchema.index({ periodStart: 1, periodEnd: 1 })

export default mongoose.model<IPayout>('Payout', PayoutSchema)

