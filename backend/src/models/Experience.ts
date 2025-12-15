import mongoose, { Schema, Document } from 'mongoose'

/**
 * Experiences Collection
 * MOST IMPORTANT COLLECTION
 * Drives revenue
 */
export interface IExperience extends Document {
  chefId: mongoose.Types.ObjectId
  restaurantId?: mongoose.Types.ObjectId
  title: string
  description: string
  type: 'live_class' | 'tasting' | 'private_event'
  price: number
  currency: string
  capacity: number
  startTime: Date
  endTime: Date
  status: 'draft' | 'published' | 'completed' | 'cancelled'
  coverImageUrl?: string
  createdAt: Date
  updatedAt: Date
}

const ExperienceSchema = new Schema<IExperience>(
  {
    chefId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    type: {
      type: String,
      enum: ['live_class', 'tasting', 'private_event'],
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: [0, 'Price must be non-negative'],
    },
    currency: {
      type: String,
      required: true,
      default: 'USD',
      uppercase: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: [1, 'Capacity must be at least 1'],
    },
    startTime: {
      type: Date,
      required: true,
      index: true,
    },
    endTime: {
      type: Date,
      required: true,
      validate: {
        validator: function (this: IExperience, value: Date) {
          return value > this.startTime
        },
        message: 'End time must be after start time',
      },
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'completed', 'cancelled'],
      default: 'draft',
      index: true,
    },
    coverImageUrl: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
)

// Indexes
ExperienceSchema.index({ chefId: 1, startTime: -1 })
ExperienceSchema.index({ restaurantId: 1, startTime: -1 })
ExperienceSchema.index({ startTime: 1 })
ExperienceSchema.index({ status: 1, startTime: 1 })
ExperienceSchema.index({ type: 1, status: 1 })

export default mongoose.model<IExperience>('Experience', ExperienceSchema)

