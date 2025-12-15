import mongoose, { Schema, Document } from 'mongoose'

/**
 * Restaurant Members Collection
 * RBAC for restaurants
 */
export interface IRestaurantMember extends Document {
  restaurantId: mongoose.Types.ObjectId
  userId: mongoose.Types.ObjectId
  role: 'owner' | 'manager' | 'staff'
  createdAt: Date
}

const RestaurantMemberSchema = new Schema<IRestaurantMember>(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['owner', 'manager', 'staff'],
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
)

// Indexes
RestaurantMemberSchema.index({ restaurantId: 1, userId: 1 }, { unique: true })
RestaurantMemberSchema.index({ userId: 1 })
RestaurantMemberSchema.index({ role: 1 })

export default mongoose.model<IRestaurantMember>('RestaurantMember', RestaurantMemberSchema)

