import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['member', 'admin'], default: 'member' },
    lastReadAt: { type: Date, default: null },
    muted: { type: Boolean, default: false },
    pinned: { type: Date, default: null },
    archived: { type: Boolean, default: false },
    starred: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Message' }],
  },
  { _id: false }
);

const conversationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['dm', 'group', 'workspace'], required: true },
    participants: [participantSchema],
    name: { type: String, trim: true, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 300, default: '' },
    avatarId: { type: String, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', default: null },
    lastMessage: {
      text: { type: String, default: '' },
      sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      at: { type: Date, default: null },
      type: { type: String, default: 'text' },
    },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1 });
conversationSchema.index({ type: 1, updatedAt: -1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
