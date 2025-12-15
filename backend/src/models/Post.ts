import mongoose, { Schema, Document } from 'mongoose'

export interface IPost extends Document {
  author: mongoose.Types.ObjectId
  chef?: mongoose.Types.ObjectId
  restaurant?: mongoose.Types.ObjectId
  type: 'review' | 'story' | 'recipe' | 'experience'
  content: string
  images: string[]
  videos: string[]
  rating?: number
  tags: string[]
  likes: mongoose.Types.ObjectId[]
  comments: mongoose.Types.ObjectId[]
  shares: number
  createdAt: Date
  updatedAt: Date
}

const PostSchema = new Schema<IPost>(
  {
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    chef: {
      type: Schema.Types.ObjectId,
      ref: 'Chef',
    },
    restaurant: {
      type: Schema.Types.ObjectId,
      ref: 'Restaurant',
    },
    type: {
      type: String,
      enum: ['review', 'story', 'recipe', 'experience'],
      default: 'experience',
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
    },
    images: [{
      type: String,
    }],
    videos: [{
      type: String,
    }],
    rating: {
      type: Number,
      min: 1,
      max: 5,
    },
    tags: [String],
    likes: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    comments: [{
      type: Schema.Types.ObjectId,
      ref: 'Comment',
    }],
    shares: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
)

// Indexes
PostSchema.index({ author: 1, createdAt: -1 })
PostSchema.index({ restaurant: 1, createdAt: -1 })
PostSchema.index({ createdAt: -1 })
PostSchema.index({ tags: 1 })

export default mongoose.model<IPost>('Post', PostSchema)

