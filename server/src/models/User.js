import mongoose from 'mongoose';

function generateUsername(email) {
  const base = (email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9._]/g, '');
  const stem = (base || 'user').slice(0, 14);
  return `${stem}_${Math.random().toString(36).slice(2, 7)}`;
}

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    username: { type: String, trim: true, lowercase: true, unique: true, sparse: true, maxlength: 30 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    bio: { type: String, trim: true, maxlength: 300, default: '' },
    avatarId: { type: String, default: null }, // GridFS file id
    status: { type: String, enum: ['online', 'offline'], default: 'offline' },
    lastSeen: { type: Date, default: Date.now },
    resetToken: { type: String, default: null, select: false },
    resetTokenExpiry: { type: Date, default: null, select: false },
  },
  { timestamps: true }
);

// Every account gets a unique username — legacy accounts receive a generated one.
userSchema.pre('validate', function (next) {
  if (!this.username || !this.username.trim()) {
    this.username = generateUsername(this.email);
  }
  next();
});

userSchema.methods.ensureUsername = async function ensureUsername() {
  if (!this.username) {
    this.username = generateUsername(this.email);
    await this.save();
  }
  return this.username;
};

userSchema.methods.toJSON = function toJSON() {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

export const User = mongoose.model('User', userSchema);
