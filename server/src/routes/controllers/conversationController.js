import mongoose from 'mongoose';
import { Conversation } from '../../models/Conversation.js';
import { Message } from '../../models/Message.js';
import { User } from '../../models/User.js';
import { AppError, asyncHandler } from '../../utils/helpers.js';
import { getIO } from '../../socket/index.js';
import { logActivity, pushNotification } from '../../utils/notify.js';
import { getBlockRelation } from '../../services/blocks.js';

function participantMap(conversation) {
  return conversation.participants.map((p) => {
    const u = p.user && p.user._id ? p.user : p.user;
    return {
      user: { id: u?._id || u, name: u?.name || 'Unknown', avatarId: u?.avatarId || null, status: u?.status || 'offline', lastSeen: u?.lastSeen || null },
      role: p.role,
      muted: p.muted,
      pinned: p.pinned || null,
      archived: !!p.archived,
      lastReadAt: p.lastReadAt,
    };
  });
}

export async function enrichConversations(conversations, userId) {
  const list = conversations.map((c) => c.toObject ? c.toObject() : c);
  const conversationIds = list.map((c) => c._id);
  const unreadCounts = await Message.aggregate([
    {
      $match: {
        conversationId: { $in: conversationIds },
        deleted: false,
        senderId: { $ne: new mongoose.Types.ObjectId(userId) },
      },
    },
    {
      $group: {
        _id: '$conversationId',
        count: { $sum: { $cond: [{ $in: [new mongoose.Types.ObjectId(userId), '$readBy'] }, 0, 1] } },
      },
    },
  ]);
  const unreadMap = {};
  unreadCounts.forEach((u) => {
    unreadMap[String(u._id)] = u.count;
  });

  return list.map((c) => {
    const me = c.participants.find((p) => String(p.user._id || p.user) === String(userId));
    return {
      id: c._id,
      type: c.type,
      name: c.type === 'dm' ? getDmName(c, userId) : c.name,
      description: c.description || '',
      avatarId: c.avatarId,
      workspaceId: c.workspaceId || null,
      createdBy: c.createdBy,
      participants: participantMap(c),
      lastMessage: c.lastMessage || null,
      unreadCount: unreadMap[String(c._id)] || 0,
      pinned: me?.pinned || null,
      archived: !!me?.archived,
      updatedAt: c.updatedAt,
      createdAt: c.createdAt,
    };
  });
}

function getDmName(c, userId) {
  const other = c.participants.find((p) => String(p.user._id || p.user) !== String(userId));
  return other?.user?.name || 'Chat';
}

export const listConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({
    participants: { $elemMatch: { user: req.user._id } },
  })
    .populate('participants.user', 'name avatarId bio status lastSeen')
    .sort({ updatedAt: -1 });

  const enriched = await enrichConversations(conversations, req.user._id);
  res.json({ conversations: enriched });
});

export const createDM = asyncHandler(async (req, res) => {
  const { userId } = req.body;
  // Debug: log incoming body to help diagnose bad requests
  // eslint-disable-next-line no-console
  console.log('createDM body:', req.body);
  if (!userId) throw new AppError(400, 'userId is required');
  if (String(userId) === String(req.user._id)) throw new AppError(400, 'You cannot start a chat with yourself');

  const relation = await getBlockRelation(req.user._id, userId);
  if (relation) {
    throw new AppError(403, relation === 'blocked-me' ? 'You cannot message this user' : 'You cannot start a chat with a user who blocked you');
  }

  const target = await User.findById(userId);
  if (!target) throw new AppError(404, 'User not found');

  let convo = await Conversation.findOne({
    type: 'dm',
    participants: { $all: [{ $elemMatch: { user: req.user._id } }, { $elemMatch: { user: target._id } }] },
    $expr: { $eq: [{ $size: '$participants' }, 2] },
  }).populate('participants.user', 'name avatarId bio status lastSeen');

  if (!convo) {
    convo = await Conversation.create({
      type: 'dm',
      participants: [{ user: req.user._id, role: 'member' }, { user: target._id, role: 'member' }],
      createdBy: req.user._id,
    });
    convo = await convo.populate('participants.user', 'name avatarId bio status lastSeen');
    getIO().to(`user:${target._id}`).emit('conversation:new', { conversationId: convo._id });
  }

  const [enriched] = await enrichConversations([convo], req.user._id);
  res.json({ conversation: enriched });
});

export const createGroup = asyncHandler(async (req, res) => {
  const { name, description = '', avatarId = null, participantIds = [] } = req.body;
  if (!name || !name.trim()) throw new AppError(400, 'Group name is required');
  const memberIds = [...new Set([String(req.user._id), ...participantIds.map(String)])];
  if (memberIds.length < 2) throw new AppError(400, 'A group needs at least 2 members');
  if (memberIds.length > 100) throw new AppError(400, 'Maximum 100 members per group');

  const convo = await Conversation.create({
    type: 'group',
    name: name.trim().slice(0, 80),
    description: (description || '').slice(0, 300),
    avatarId,
    createdBy: req.user._id,
    participants: memberIds.map((id, i) => ({
      user: id,
      role: i === 0 ? 'admin' : 'member',
    })),
  });
  const populated = await convo.populate('participants.user', 'name avatarId bio status lastSeen');

  const io = getIO();
  memberIds.forEach((id) => {
    if (String(id) !== String(req.user._id)) {
      io.to(`user:${id}`).emit('conversation:new', { conversationId: convo._id });
      pushNotification({
        user: id,
        type: 'system',
        title: `${req.user.name} added you to ${convo.name}`,
        body: description,
        link: `/chat/${convo._id}`,
      });
    }
  });

  const [enriched] = await enrichConversations([populated], req.user._id);
  res.status(201).json({ conversation: enriched });
});

export const getConversation = asyncHandler(async (req, res) => {
  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  }).populate('participants.user', 'name avatarId bio status lastSeen');
  if (!convo) throw new AppError(404, 'Conversation not found');
  const [enriched] = await enrichConversations([convo], req.user._id);
  res.json({ conversation: enriched });
});

export const updateConversation = asyncHandler(async (req, res) => {
  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(404, 'Conversation not found');
  if (convo.type === 'dm') throw new AppError(400, 'Direct chats cannot be edited');

  const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
  if (me?.role !== 'admin' && String(convo.createdBy) !== String(req.user._id)) {
    throw new AppError(403, 'Only admins can edit group settings');
  }

  if (req.body.name !== undefined) convo.name = String(req.body.name).slice(0, 80) || convo.name;
  if (req.body.description !== undefined) convo.description = String(req.body.description).slice(0, 300);
  if (req.body.avatarId !== undefined) convo.avatarId = req.body.avatarId || null;
  await convo.save();

  getIO().to(`conversation:${convo._id}`).emit('conversation:updated', { id: convo._id, name: convo.name, description: convo.description, avatarId: convo.avatarId });
  res.json({ conversation: { id: convo._id, name: convo.name, description: convo.description, avatarId: convo.avatarId } });
});

export const addParticipants = asyncHandler(async (req, res) => {
  const { participantIds = [] } = req.body;
  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(404, 'Conversation not found');
  if (convo.type === 'dm') throw new AppError(400, 'Cannot add members to a direct chat');

  const existing = new Set(convo.participants.map((p) => String(p.user)));
  const toAdd = [...new Set(participantIds.map(String))].filter((id) => !existing.has(id));
  if (convo.participants.length + toAdd.length > 100) throw new AppError(400, 'Maximum 100 members');

  for (const id of toAdd) {
    if (!mongoose.isValidObjectId(id)) continue;
    convo.participants.push({ user: id, role: 'member' });
  }
  await convo.save();
  const populated = await convo.populate('participants.user', 'name avatarId bio status lastSeen');

  const io = getIO();
  toAdd.forEach((id) => {
    io.to(`user:${id}`).emit('conversation:new', { conversationId: convo._id });
    pushNotification({ user: id, type: 'system', title: `${req.user.name} added you to ${convo.name}`, link: `/chat/${convo._id}` });
  });

  const [enriched] = await enrichConversations([populated], req.user._id);
  res.json({ conversation: enriched });
});

export const removeParticipant = asyncHandler(async (req, res) => {
  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(404, 'Conversation not found');
  if (convo.type === 'dm') throw new AppError(400, 'Cannot remove members from a direct chat');

  const targetId = req.params.userId;
  const isSelf = String(targetId) === String(req.user._id);
  const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
  const isAdmin = me?.role === 'admin' || String(convo.createdBy) === String(req.user._id);
  if (!isSelf && !isAdmin) throw new AppError(403, 'Only admins can remove members');

  convo.participants = convo.participants.filter((p) => String(p.user) !== String(targetId));
  await convo.save();

  if (isSelf) {
    getIO().to(`user:${req.user._id}`).emit('conversation:left', { conversationId: convo._id });
    return res.json({ ok: true });
  }
  getIO().to(`conversation:${convo._id}`).emit('conversation:updated', { id: convo._id, participantsRemoved: [targetId] });
  res.json({ ok: true });
});

export const leaveConversation = asyncHandler(async (req, res) => {
  const convo = await Conversation.findById(req.params.id);
  if (!convo) throw new AppError(404, 'Conversation not found');
  convo.participants = convo.participants.filter((p) => String(p.user) !== String(req.user._id));
  if (convo.participants.length === 0) {
    await convo.deleteOne();
  } else {
    await convo.save();
  }
  getIO().to(`user:${req.user._id}`).emit('conversation:left', { conversationId: convo._id });
  res.json({ ok: true });
});

export const togglePin = asyncHandler(async (req, res) => {
  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(404, 'Conversation not found');

  const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
  me.pinned = me.pinned ? null : new Date();
  await convo.save();
  res.json({ id: convo._id, pinned: me.pinned || null });
});

export const toggleArchive = asyncHandler(async (req, res) => {
  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(404, 'Conversation not found');

  const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
  me.archived = !me.archived;
  await convo.save();
  res.json({ id: convo._id, archived: !!me.archived });
});

export const setParticipantRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  if (!['admin', 'member'].includes(role)) throw new AppError(400, 'Invalid role');

  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(404, 'Conversation not found');
  if (convo.type === 'dm') throw new AppError(400, 'Direct chats do not have roles');

  const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
  const isAdmin = me?.role === 'admin' || String(convo.createdBy) === String(req.user._id);
  if (!isAdmin) throw new AppError(403, 'Only admins can change member roles');

  const target = convo.participants.find((p) => String(p.user) === String(req.params.userId));
  if (!target) throw new AppError(404, 'Member not found');

  if (String(convo.createdBy) === String(target.user) && role !== 'admin') {
    throw new AppError(400, 'The creator must remain an admin');
  }

  target.role = role;
  await convo.save();
  const io = getIO();
  io.to(`conversation:${convo._id}`).emit('conversation:updated', {
    id: convo._id,
    participantsRole: [{ userId: target.user, role: target.role }],
  });
  res.json({ ok: true, participant: { userId: target.user, role: target.role } });
});

export const deleteConversation = asyncHandler(async (req, res) => {
  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(404, 'Conversation not found');
  if (convo.type === 'workspace') throw new AppError(400, 'Workspace conversations cannot be deleted');

  const io = getIO();

  if (convo.type === 'group') {
    const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
    const isAdmin = me?.role === 'admin' || String(convo.createdBy) === String(req.user._id);
    if (!isAdmin) throw new AppError(403, 'Only admins can delete the group');
    const memberIds = convo.participants.map((p) => p.user);
    await Message.deleteMany({ conversationId: convo._id });
    await convo.deleteOne();
    for (const uid of memberIds) {
      io.to(`user:${uid}`).emit('conversation:left', { conversationId: convo._id });
    }
    return res.json({ ok: true });
  }

  // DM — delete the chat for me only; the other person keeps their copy.
  convo.participants = convo.participants.filter((p) => String(p.user) !== String(req.user._id));
  if (convo.participants.length === 0) {
    await Message.deleteMany({ conversationId: convo._id });
    await convo.deleteOne();
  } else {
    await convo.save();
  }
  io.to(`user:${req.user._id}`).emit('conversation:left', { conversationId: convo._id });
  res.json({ ok: true });
});

export const groupStats = asyncHandler(async (req, res) => {
  const convo = await Conversation.findOne({
    _id: req.params.id,
    participants: { $elemMatch: { user: req.user._id } },
  }).populate('participants.user', 'name avatarId bio');
  if (!convo) throw new AppError(404, 'Conversation not found');

  const total = await Message.countDocuments({ conversationId: convo._id, deleted: false });
  const byMember = await Message.aggregate([
    { $match: { conversationId: convo._id, deleted: false } },
    { $group: { _id: '$senderId', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(byMember.map((b) => [String(b._id), b.count]));

  const members = convo.participants.map((p) => {
    const u = p.user;
    return {
      user: { id: u._id, name: u.name, avatarId: u.avatarId },
      role: p.role,
      messages: countMap.get(String(u._id)) || 0,
    };
  });

  const topSender = [...countMap.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const topMember = topSender ? members.find((m) => String(m.user.id) === topSender[0]) || null : null;

  const days = await Message.aggregate([
    { $match: { conversationId: convo._id, deleted: false } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const firstMessage = await Message.findOne({ conversationId: convo._id, deleted: false }).sort({ createdAt: 1 });

  res.json({
    stats: {
      total,
      members: members.length,
      perMember: members,
      topSender: topMember ? { user: topMember.user, messages: topSender[1] } : null,
      messagesPerDay: days,
      firstMessageAt: firstMessage?.createdAt || null,
    },
  });
});
