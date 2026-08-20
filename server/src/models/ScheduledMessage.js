import mongoose from 'mongoose';

const fileInfoSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, default: 0 },
    kind: { type: String, enum: ['image', 'file'], default: 'file' },
  },
  { _id: false }
);

const scheduledMessageSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    text: { type: String, default: '', maxlength: 5000 },
    type: { type: String, enum: ['text', 'image', 'file', 'voice'], default: 'text' },
    file: { type: fileInfoSchema, default: null },
    replyTo: {
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      sender: { type: String, default: '' },
      text: { type: String, default: '' },
    },
    scheduledAt: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'sent', 'cancelled', 'failed'], default: 'pending' },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

scheduledMessageSchema.index({ status: 1, scheduledAt: 1 });
scheduledMessageSchema.index({ user: 1, status: 1, scheduledAt: 1 });

export const ScheduledMessage = mongoose.model('ScheduledMessage', scheduledMessageSchema);
