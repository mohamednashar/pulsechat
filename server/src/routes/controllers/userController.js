import mongoose from 'mongoose';
import { User } from '../../models/User.js';
import { AppError, asyncHandler, paginate, serializeUser } from '../../utils/helpers.js';
import { blockUser, unblockUser, blockedIds, blockedByIds, getBlockRelation } from '../../services/blocks.js';

export const getProfile = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'User not found');
  res.json({ user: serializeUser(user) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, bio, username } = req.body;
  const updates = {};
  if (typeof name === 'string' && name.trim()) updates.name = name.trim().slice(0, 60);
  if (typeof bio === 'string') updates.bio = bio.slice(0, 300);
  if (req.body.avatarId !== undefined) updates.avatarId = req.body.avatarId || null;
  if (typeof username === 'string' && username.trim()) {
    const clean = username.trim().toLowerCase();
    if (!/^[a-z0-9._]{3,20}$/.test(clean)) throw new AppError(400, 'Username must be 3-20 characters using letters, numbers, dots or underscores');
    const taken = await User.findOne({ username: clean, _id: { $ne: req.user._id } });
    if (taken) throw new AppError(409, 'That username is already taken');
    updates.username = clean;
  }
  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
  res.json({ user: serializeUser(user) });
});

export const searchUsers = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').toString().trim();
  if (!q) return res.json({ users: [] });
  const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [myBlocked, blockedMe] = await Promise.all([blockedIds(req.user._id), blockedByIds(req.user._id)]);
  const excluded = new Set([...myBlocked, ...blockedMe]);
  const docs = await User.find({
    $or: [{ name: regex }, { email: regex }, { username: regex }],
    _id: { $ne: req.user._id },
  })
    .select('name username email avatarId bio status lastSeen')
    .limit(20);
  res.json({ users: docs.filter((u) => !excluded.has(String(u._id))).map(serializeUser) });
});

export const blockUserHandler = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, 'Invalid user id');
  if (String(id) === String(req.user._id)) throw new AppError(400, 'You cannot block yourself');
  const target = await User.findById(id);
  if (!target) throw new AppError(404, 'User not found');
  await blockUser(req.user._id, id);
  res.json({ ok: true, blocked: true });
});

export const unblockUserHandler = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, 'Invalid user id');
  await unblockUser(req.user._id, id);
  res.json({ ok: true, blocked: false });
});

export const listBlockedUsers = asyncHandler(async (req, res) => {
  const ids = await blockedIds(req.user._id);
  const users = await User.find({ _id: { $in: ids } }).select('name username email avatarId bio status lastSeen');
  const map = Object.fromEntries(users.map((u) => [String(u._id), serializeUser(u)]));
  res.json({ blocked: ids.map((id) => map[id]).filter(Boolean) });
});

export const getBlockStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, 'Invalid user id');
  const relation = await getBlockRelation(req.user._id, id);
  res.json({ relation });
});

export const searchMessages = asyncHandler(async (req, res) => {
  const q = (req.query.q || '').toString().trim();
  if (!q) return res.json({ messages: [] });
  const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

  const convos = await mongoose.model('Conversation').find({
    participants: { $elemMatch: { user: req.user._id } },
  }).select('_id');
  const ids = convos.map((c) => c._id);

  const { limit, skip } = paginate({ limit: req.query.limit, page: req.query.page });
  const messages = await mongoose.model('Message')
    .find({ conversationId: { $in: ids }, deleted: false, text: regex })
    .populate('senderId', 'name avatarId')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  res.json({ messages });
});
