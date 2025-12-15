import mongoose, { Schema, Document } from 'mongoose'

export interface IRestaurant extends Document {
  name: string
  slug: string
  owner: mongoose.Types.ObjectId
  chefs: mongoose.Types.ObjectId[]
  description: string
  images: string[]
  coverImage?: string
  logo?: string
  cuisine: string[]
  location: {
    address: string
    city: string
    country: string
    coordinates?: [number, number] // [longitude, latitude]
  }
  contact: {
    phone?: string
    email?: string
    website?: string
  }
  hours: {
    [key: string]: {
      open: string
      close: string
      closed: boolean
    }
  }
  priceRange: '$' | '$$' | '$$$' | '$$$$'
  features: string[]
  rating: number
  reviewCount: number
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
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    chefs: [{
      type: Schema.Types.ObjectId,
      ref: 'Chef',
    }],
    description: {
      type: String,
      required: [true, 'Description is required'],
    },
    images: [{
      type: String,
    }],
    coverImage: {
      type: String,
    },
    logo: {
      type: String,
    },
    cuisine: [{
      type: String,
    }],
    location: {
      address: {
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
      coordinates: {
        type: [Number],
        index: '2dsphere',
      },
    },
    contact: {
      phone: String,
      email: String,
      website: String,
    },
    hours: {
      type: Map,
      of: {
        open: String,
        close: String,
        closed: Boolean,
      },
    },
    priceRange: {
      type: String,
      enum: ['$', '$$', '$$$', '$$$$'],
      required: true,
    },
    features: [String],
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
    },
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
RestaurantSchema.index({ slug: 1 }, { unique: true })
RestaurantSchema.index({ 'location.coordinates': '2dsphere' })
RestaurantSchema.index({ cuisine: 1, rating: -1 })
RestaurantSchema.index({ verified: 1, rating: -1 })

// Generate slug before saving
RestaurantSchema.pre('save', function (next) {
  if (this.isModified('name') && !this.slug) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  }
  next()
})

export default mongoose.model<IRestaurant>('Restaurant', RestaurantSchema)

