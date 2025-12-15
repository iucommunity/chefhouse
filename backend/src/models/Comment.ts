import mongoose, { Schema, Document } from 'mongoose'

/**
 * Comments Collection
 */
export interface IComment extends Document {
  postId?: mongoose.Types.ObjectId
  experienceId?: mongoose.Types.ObjectId
  authorId: mongoose.Types.ObjectId
  content: string
  createdAt: Date
  updatedAt: Date
}

const CommentSchema = new Schema<IComment>(
  {
    postId: {
      type: Schema.Types.ObjectId,
      ref: 'Post',
      index: true,
    },
    experienceId: {
      type: Schema.Types.ObjectId,
      ref: 'Experience',
      index: true,
    },
    authorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: [true, 'Content is required'],
      maxlength: [1000, 'Comment must be less than 1000 characters'],
    },
  },
  {
    timestamps: true,
  }
)

// Validation: Must have either postId or experienceId
CommentSchema.pre('validate', function (next) {
  if (!this.postId && !this.experienceId) {
    next(new Error('Comment must be associated with either a post or experience'))
  } else {
    next()
  }
})

// Indexes
CommentSchema.index({ postId: 1, createdAt: -1 })
CommentSchema.index({ experienceId: 1, createdAt: -1 })
CommentSchema.index({ authorId: 1 })

export default mongoose.model<IComment>('Comment', CommentSchema)

