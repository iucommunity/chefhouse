import mongoose, { Schema, Document } from 'mongoose'

/**
 * Audit Logs Collection
 * PROFESSIONAL TOUCH
 */
export interface IAuditLog extends Document {
  userId: mongoose.Types.ObjectId
  action: string
  entityType: string
  entityId: mongoose.Types.ObjectId
  metadata?: Record<string, any>
  createdAt: Date
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      index: true,
    },
    entityType: {
      type: String,
      required: true,
      index: true,
    },
    entityId: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
)

// Indexes
AuditLogSchema.index({ userId: 1, createdAt: -1 })
AuditLogSchema.index({ entityType: 1, entityId: 1 })
AuditLogSchema.index({ action: 1, createdAt: -1 })
// TTL index for automatic cleanup (optional - keep logs for 1 year)
AuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 31536000 })

export default mongoose.model<IAuditLog>('AuditLog', AuditLogSchema)

