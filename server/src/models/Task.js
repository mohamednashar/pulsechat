import mongoose from 'mongoose';

const taskFileSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    mime: { type: String, default: '' },
    size: { type: Number, default: 0 },
  },
  { _id: false }
);

const taskCommentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, trim: true, maxlength: 2000, default: '' },
    files: { type: [taskFileSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const taskSubmissionSchema = new mongoose.Schema(
  {
    note: { type: String, trim: true, maxlength: 2000, default: '' },
    files: { type: [taskFileSchema], default: [] },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: {
      type: String,
      enum: ['assigned', 'in_progress', 'submitted', 'changes_requested', 'resubmitted', 'completed'],
      default: 'assigned',
    },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    dueDate: { type: Date, default: null },
    sourceMessage: { type: mongoose.Schema.Types.ObjectId, ref: 'Message', default: null },
    attachments: { type: [taskFileSchema], default: [] },
    submission: { type: taskSubmissionSchema, default: null },
    feedback: { type: String, trim: true, maxlength: 2000, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    startedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    resubmissionCount: { type: Number, default: 0 },
    comments: { type: [taskCommentSchema], default: [] },
  },
  { timestamps: true }
);

taskSchema.index({ workspace: 1, status: 1 });

export const Task = mongoose.model('Task', taskSchema);
