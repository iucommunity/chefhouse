import mongoose, { Schema, Document } from 'mongoose'

/**
 * Posts Collection
 * CHEF CONTENT
 */
export interface IPost extends Document {
  authorId: mongoose.Types.ObjectId // chef userId
  type: 'story' | 'announcement'
  content: string
  mediaUrls: string[]
  visibility: 'public' | 'followers'
  createdAt: Date
  updatedAt: Date
}

const PostSchema = new Schema<IPost>(
  {
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['story', 'announcement'],
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
    },
    mediaUrls: [{
      type: String,
    }],
    visibility: {
      type: String,
      enum: ['public', 'followers'],
      default: 'public',
    },
  },
  {
    timestamps: true,
  }
)

// Indexes
PostSchema.index({ authorId: 1, createdAt: -1 })
PostSchema.index({ visibility: 1, createdAt: -1 })
PostSchema.index({ type: 1, createdAt: -1 })

export default mongoose.model<IPost>('Post', PostSchema)
