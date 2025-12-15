import mongoose, { Schema, Document } from 'mongoose'

/**
 * Experience Attendees Collection
 */
export interface IExperienceAttendee extends Document {
  experienceId: mongoose.Types.ObjectId
  userId: mongoose.Types.ObjectId
  role: 'attendee' | 'host'
  ticketPrice: number
  checkedIn: boolean
  createdAt: Date
}

const ExperienceAttendeeSchema = new Schema<IExperienceAttendee>(
  {
    experienceId: {
      type: Schema.Types.ObjectId,
      ref: 'Experience',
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
      enum: ['attendee', 'host'],
      default: 'attendee',
    },
    ticketPrice: {
      type: Number,
      required: true,
      min: [0, 'Ticket price must be non-negative'],
    },
    checkedIn: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
)

// Indexes
ExperienceAttendeeSchema.index({ experienceId: 1, userId: 1 }, { unique: true })
ExperienceAttendeeSchema.index({ experienceId: 1 })
ExperienceAttendeeSchema.index({ userId: 1 })

export default mongoose.model<IExperienceAttendee>('ExperienceAttendee', ExperienceAttendeeSchema)

