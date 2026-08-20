import { Router } from 'express';
import { User } from '../models/User.js';
import { Message } from '../models/Message.js';
import { Conversation } from '../models/Conversation.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler, serializeUser } from '../utils/helpers.js';
import { blockedIds, blockedByIds } from '../services/blocks.js';
import * as messageService from '../services/messages.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = (req.query.q || '').toString().trim();
    const type = (req.query.type || 'all').toString();
    const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    if (!q) return res.json({ users: [], messages: [] });

    let users = [];
    let messages = [];

    if (type === 'all' || type === 'users') {
      const [myBlocked, blockedMe] = await Promise.all([blockedIds(req.user._id), blockedByIds(req.user._id)]);
      const excluded = new Set([...myBlocked, ...blockedMe]);
      const docs = await User.find({ $or: [{ name: regex }, { email: regex }, { username: regex }], _id: { $ne: req.user._id } })
        .select('name username email avatarId bio status lastSeen')
        .limit(15);
      users = docs.filter((u) => !excluded.has(String(u._id))).map(serializeUser);
    }

    if (type === 'all' || type === 'messages') {
      const convos = await Conversation.find({ participants: { $elemMatch: { user: req.user._id } } }).select('_id');
      messages = await Message.find({ conversationId: { $in: convos.map((c) => c._id) }, deleted: false, text: regex })
        .populate('senderId', 'name avatarId')
        .sort({ createdAt: -1 })
        .limit(20);
    }

    res.json({
      users,
      messages: messages.map((m) => messageService.serializeMessage(m, req.user._id)),
    });
  })
);

export default router;
