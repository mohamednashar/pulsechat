import mongoose from 'mongoose';

const fileInfoSchema = new mongoose.Schema(
  {
    id: { type: String, required: true }, // GridFS file id
    name: { type: String, required: true },
    mime: { type: String, required: true },
    size: { type: Number, default: 0 },
    kind: { type: String, enum: ['image', 'file'], default: 'file' },
    duration: { type: Number, default: null }, // seconds, for voice messages
  },
  { _id: false }
);

const pollOptionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, maxlength: 200 },
    votes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { _id: false }
);

const pollSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, maxlength: 300 },
    options: [pollOptionSchema],
  },
  { _id: false }
);

const callInfoSchema = new mongoose.Schema(
  {
    callType: { type: String, enum: ['audio', 'video'], default: 'audio' },
    status: { type: String, enum: ['missed', 'declined', 'completed'], default: 'missed' },
    duration: { type: Number, default: 0 }, // seconds
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['text', 'image', 'file', 'voice', 'poll', 'call'], default: 'text' },
    text: { type: String, default: '', maxlength: 5000 },
    file: { type: fileInfoSchema, default: null },
    poll: { type: pollSchema, default: null },
    call: { type: callInfoSchema, default: null },
    replyTo: {
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      sender: { type: String, default: '' },
      text: { type: String, default: '' },
    },
    reactions: [{ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, emoji: { type: String } }],
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    editedAt: { type: Date, default: null },
    deleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: -1 });
messageSchema.index({ conversationId: 1, senderId: 1, createdAt: 1 });

export const Message = mongoose.model('Message', messageSchema);
