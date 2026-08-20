import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    title: { type: String, trim: true, maxlength: 200, default: 'Untitled note' },
    content: { type: String, default: '', maxlength: 50000 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Note = mongoose.model('Note', noteSchema);
