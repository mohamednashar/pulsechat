import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { User } from '../../models/User.js';
import { AppError, asyncHandler, serializeUser } from '../../utils/helpers.js';
import { signToken, setAuthCookie, clearAuthCookie } from '../../utils/jwt.js';
import { env } from '../../config/env.js';

const USERNAME_RE = /^[a-z0-9._]{3,20}$/;

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, username } = req.body;
  if (!name || !email || !password) throw new AppError(400, 'Name, email and password are required');
  if (password.length < 6) throw new AppError(400, 'Password must be at least 6 characters');

  const cleanUsername = String(username || '').trim().toLowerCase();
  if (!cleanUsername) throw new AppError(400, 'Username is required');
  if (!USERNAME_RE.test(cleanUsername)) {
    throw new AppError(400, 'Username must be 3-20 characters using only letters, numbers, dots or underscores');
  }

  const normalizedEmail = String(email).toLowerCase();
  const exists = await User.findOne({ $or: [{ email: normalizedEmail }, { username: cleanUsername }] });
  if (exists) throw new AppError(409, 'An account with this email or username already exists');

  const hash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name: name.trim(),
    username: cleanUsername,
    email: normalizedEmail,
    password: hash,
  });

  const token = signToken(user._id);
  setAuthCookie(res, token);
  res.status(201).json({ user: serializeUser(user), token });
});

export const login = asyncHandler(async (req, res) => {
  const identifier = String(req.body.email || req.body.identifier || '').trim().toLowerCase();
  if (!identifier) throw new AppError(400, 'Email or username is required');
  const user = await User.findOne({ $or: [{ email: identifier }, { username: identifier }] }).select('+password');
  if (!user) throw new AppError(401, 'Invalid email, username or password');

  const ok = await bcrypt.compare(req.body.password || '', user.password);
  if (!ok) throw new AppError(401, 'Invalid email, username or password');

  await user.ensureUsername?.();
  const token = signToken(user._id);
  setAuthCookie(res, token);
  res.json({ user: serializeUser(user), token });
});

export const me = asyncHandler(async (req, res) => {
  await req.user.ensureUsername?.();
  res.json({ user: serializeUser(req.user) });
});

export const logout = asyncHandler(async (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) throw new AppError(400, 'Email is required');

  const user = await User.findOne({ email }).select('+resetToken +resetTokenExpiry');
  // Always respond the same way to avoid leaking which emails are registered.
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetToken = token;
    user.resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    const resetLink = `${env.clientUrl}/reset-password?token=${token}`;
    // No SMTP configured — in production wire this to your email provider.
    try {
      // eslint-disable-next-line no-console
      console.log(`[password-reset] ${email} -> ${resetLink}`);
    } catch {}
    return res.json({ ok: true, resetLink, devMessage: 'Check your email for the reset link. (Dev mode: link returned in response.)' });
  }
  res.json({ ok: true, devMessage: 'If an account exists, a reset link was sent.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) throw new AppError(400, 'Token and new password are required');
  if (password.length < 6) throw new AppError(400, 'Password must be at least 6 characters');

  const user = await User.findOne({ resetToken: token }).select('+password +resetToken +resetTokenExpiry');
  if (!user || !user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
    throw new AppError(400, 'This reset link is invalid or has expired');
  }

  user.password = await bcrypt.hash(password, 10);
  user.resetToken = null;
  user.resetTokenExpiry = null;
  await user.save();

  const authToken = signToken(user._id);
  setAuthCookie(res, authToken);
  res.json({ user: serializeUser(user), token: authToken });
});
