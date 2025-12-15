import mongoose, { Schema, Document } from 'mongoose'

/**
 * Restaurants Collection
 * Organization entity
 * No login credentials here
 */
export interface IRestaurant extends Document {
  name: string
  description: string
  address: {
    street: string
    city: string
    country: string
  }
  location: {
    type: 'Point'
    coordinates: [number, number] // [longitude, latitude]
  }
  capacity: number
  photos: string[]
  verified: boolean
  createdAt: Date
  updatedAt: Date
}

const RestaurantSchema = new Schema<IRestaurant>(
  {
    name: {
      type: String,
      required: [true, 'Restaurant name is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    address: {
      street: {
        type: String,
        required: true,
      },
      city: {
        type: String,
        required: true,
      },
      country: {
        type: String,
        required: true,
      },
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: function (v: number[]) {
            return v.length === 2 && v[0] >= -180 && v[0] <= 180 && v[1] >= -90 && v[1] <= 90
          },
          message: 'Coordinates must be [longitude, latitude]',
        },
      },
    },
    capacity: {
      type: Number,
      required: true,
      min: [1, 'Capacity must be at least 1'],
    },
    photos: [{
      type: String,
    }],
    verified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
)

// Indexes
RestaurantSchema.index({ location: '2dsphere' })
RestaurantSchema.index({ verified: 1 })
RestaurantSchema.index({ 'address.city': 1, 'address.country': 1 })

export default mongoose.model<IRestaurant>('Restaurant', RestaurantSchema)
