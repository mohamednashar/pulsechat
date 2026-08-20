import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    conversation: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', default: null },
    message: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    title: { type: String, default: '' },
    body: { type: String, default: '' },
    link: { type: String, default: '' },
    fireAt: { type: Date, required: true },
    fired: { type: Boolean, default: false },
    firedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

reminderSchema.index({ user: 1, fired: 1, fireAt: 1 });

export const Reminder = mongoose.model('Reminder', reminderSchema);
