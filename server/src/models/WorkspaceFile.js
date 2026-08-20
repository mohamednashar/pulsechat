import mongoose from 'mongoose';

const fileSchema = new mongoose.Schema(
  {
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    file: {
      id: { type: String, required: true },
      name: { type: String, required: true },
      mime: { type: String, required: true },
      size: { type: Number, default: 0 },
    },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const WorkspaceFile = mongoose.model('WorkspaceFile', fileSchema);
