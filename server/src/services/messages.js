import { Message } from '../models/Message.js';
import { Conversation } from '../models/Conversation.js';
import { getIO } from '../socket/index.js';
import { AppError } from '../utils/helpers.js';
import { pushNotification } from '../utils/notify.js';
import { getBlockRelation } from './blocks.js';

function serializePoll(poll, forUser) {
  if (!poll) return null;
  const uid = String(forUser);
  let votedFor = null;
  const options = (poll.options || []).map((o, i) => {
    const votes = o.votes || [];
    if (votes.some((v) => String(v) === uid)) votedFor = i;
    return { text: o.text, votes: votes.length };
  });
  return { question: poll.question, options, votedFor };
}

export function serializeMessage(doc, forUser, starredIds) {
  const m = doc.toObject ? doc.toObject() : doc;
  const sender = m.senderId && m.senderId._id ? m.senderId : m.senderId;
  const mine = sender && forUser ? String(sender._id || sender) === String(forUser) : false;
  return {
    id: m._id,
    conversationId: m.conversationId,
    sender: {
      id: sender?._id || sender,
      name: sender?.name || 'Unknown',
      avatarId: sender?.avatarId || null,
    },
    type: m.type,
    text: m.text || '',
    file: m.file || null,
    poll: serializePoll(m.poll, forUser),
    call: m.call || null,
    replyTo: m.replyTo || { id: null, sender: '', text: '' },
    reactions: (m.reactions || []).map((r) => ({ user: r.user, emoji: r.emoji })),
    readBy: (m.readBy || []).map((u) => String(u)),
    editedAt: m.editedAt || null,
    deleted: !!m.deleted,
    starred: Boolean(starredIds && starredIds.has(String(m._id))),
    mine,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  };
}

function conversationRoom(id) {
  return `conversation:${id}`;
}

async function emitToConversation(io, conversationId, event, payload) {
  io.to(conversationRoom(conversationId)).emit(event, payload);
  const conversation = await Conversation.findById(conversationId).select('participants');
  if (!conversation) return;
  for (const p of conversation.participants) {
    io.to(`user:${p.user}`).emit(event, payload);
  }
}

export async function createMessage({ conversationId, senderId, text = '', type = 'text', file = null, replyTo = null, poll = null }) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) throw new AppError(404, 'Conversation not found');
  const isParticipant = conversation.participants.some((p) => String(p.user) === String(senderId));
  if (!isParticipant) throw new AppError(403, 'You are not part of this conversation');

  if (conversation.type === 'dm') {
    const other = conversation.participants.find((p) => String(p.user) !== String(senderId));
    if (other) {
      const relation = await getBlockRelation(senderId, other.user);
      if (relation) throw new AppError(403, relation === 'blocked-me' ? 'You cannot message this user' : 'You cannot message a user who blocked you');
    }
  }

  if (type === 'text' && !text.trim()) throw new AppError(400, 'Message cannot be empty');

  if (type === 'poll') {
    if (!poll || !poll.question || !Array.isArray(poll.options) || poll.options.length < 2 || poll.options.length > 10) {
      throw new AppError(400, 'A poll needs a question and 2-10 options');
    }
    const seen = new Set();
    for (const opt of poll.options) {
      const label = String(opt.text || '').trim();
      if (!label) throw new AppError(400, 'Poll options cannot be empty');
      if (seen.has(label.toLowerCase())) throw new AppError(400, 'Poll options must be unique');
      seen.add(label.toLowerCase());
    }
  }

  let replySnapshot = null;
  const replyId = typeof replyTo === 'string' || (replyTo && replyTo._bsontype) ? replyTo : replyTo?.id || null;
  if (replyId) {
    const reply = await Message.findById(replyId).populate('senderId', 'name');
    if (reply) {
      replySnapshot = {
        id: reply._id,
        sender: reply.senderId?.name || 'Unknown',
        text: reply.file ? (reply.type === 'image' ? '📷 Image' : '📎 Attachment') : (reply.text || '').slice(0, 120),
      };
    }
  }

  const message = await Message.create({
    conversationId,
    senderId,
    type,
    text: type === 'text' ? text.trim() : '',
    file,
    poll: type === 'poll' ? { question: poll.question.trim(), options: poll.options.map((o) => ({ text: String(o.text).trim(), votes: [] })) } : null,
    replyTo: replySnapshot,
  });

  const populated = await message.populate('senderId', 'name avatarId');

  const snapshot = {
    text:
      type === 'text'
        ? (text.trim() || '')
        : type === 'image'
          ? '📷 Image'
          : type === 'voice'
            ? '🎤 Voice message'
            : type === 'poll'
              ? '📊 Poll'
              : '📎 Attachment',
    sender: senderId,
    at: new Date(),
    type,
  };
  conversation.lastMessage = snapshot;
  conversation.updatedAt = new Date();
  await conversation.save();

  const io = getIO();
  const payload = serializeMessage(populated, senderId);

  // Emit to everyone currently viewing the conversation.
  io.to(conversationRoom(conversationId)).emit('message:new', payload);

  // Also emit to each recipient's user room so online users who aren't viewing
  // the chat still update their conversation list / unread badge in real time.
  const others = conversation.participants.filter((p) => String(p.user) !== String(senderId));
  const otherUserIds = others.map((p) => p.user);
  for (const uid of otherUserIds) {
    io.to(`user:${uid}`).emit('message:new', payload);
  }

  // Notifications for offline participants (only for text/image/file messages).
  const online = io.of('/').sockets ? [...io.of('/').adapter.rooms.keys()].filter((r) => r.startsWith('user:')) : [];
  for (const uid of otherUserIds) {
    const isOnline = online.includes(`user:${uid}`);
    if (isOnline) continue;
    const sender = message.senderId;
    await pushNotification({
      user: uid,
      type: 'message',
      title: `${sender.name} sent you a message`,
      body: snapshot.text,
      link: `/chat/${conversationId}?m=${message._id}`,
    });
  }

  return payload;
}

function callSummary(call) {
  const label = call.callType === 'video' ? 'video call' : 'voice call';
  if (call.status === 'missed') return `Missed ${label}`;
  if (call.status === 'declined') return `${label[0].toUpperCase() + label.slice(1)} declined`;
  const dur = Math.max(0, Math.floor(call.duration || 0));
  const m = Math.floor(dur / 60);
  const s = dur % 60;
  return `${label[0].toUpperCase() + label.slice(1)} · ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export async function recordCallMessage({ conversationId, callerId, targetUserId, callType, status, duration = 0 }) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) return null;
  const isParticipant = conversation.participants.some((p) => String(p.user) === String(callerId));
  if (!isParticipant) return null;

  const call = { callType: callType === 'video' ? 'video' : 'audio', status, duration: Math.max(0, Math.round(duration)) };
  const message = await Message.create({
    conversationId,
    senderId: callerId,
    type: 'call',
    call,
  });
  const populated = await message.populate('senderId', 'name avatarId');

  const summary = callSummary(call);
  conversation.lastMessage = { text: summary, sender: callerId, at: new Date(), type: 'call' };
  conversation.updatedAt = new Date();
  await conversation.save();

  const payload = serializeMessage(populated, callerId);
  const io = getIO();
  io.to(conversationRoom(conversationId)).emit('message:new', payload);
  for (const p of conversation.participants) {
    io.to(`user:${p.user}`).emit('message:new', payload);
  }

  if (status === 'missed' && targetUserId) {
    const online = io.of('/').sockets
      ? [...io.of('/').adapter.rooms.keys()].includes(`user:${String(targetUserId)}`)
      : false;
    if (!online) {
      const caller = populated.senderId || {};
      await pushNotification({
        user: targetUserId,
        type: 'message',
        title: `Missed call from ${caller.name || 'someone'}`,
        body: callSummary(call),
        link: `/chat/${conversationId}?m=${message._id}`,
      });
    }
  }

  return payload;
}

export async function editMessage(messageId, userId, text) {
  const message = await Message.findById(messageId);
  if (!message) throw new AppError(404, 'Message not found');
  if (String(message.senderId) !== String(userId)) throw new AppError(403, 'You can only edit your own messages');
  if (message.type !== 'text') throw new AppError(400, 'Only text messages can be edited');
  if (!text.trim()) throw new AppError(400, 'Message cannot be empty');

  message.text = text.trim();
  message.editedAt = new Date();
  await message.save();
  const populated = await message.populate('senderId', 'name avatarId');

  const payload = serializeMessage(populated, userId);
  await emitToConversation(getIO(), message.conversationId, 'message:updated', payload);
  return payload;
}

export async function deleteMessage(messageId, userId, isAdmin = false) {
  const message = await Message.findById(messageId);
  if (!message) throw new AppError(404, 'Message not found');
  const conversation = await Conversation.findById(message.conversationId);
  const participant = conversation?.participants.find((p) => String(p.user) === String(userId));
  if (!participant) throw new AppError(403, 'Not a member of this conversation');
  const canDelete = isAdmin || String(message.senderId) === String(userId) || participant.role === 'admin';
  if (!canDelete) throw new AppError(403, 'You cannot delete this message');

  message.deleted = true;
  message.text = '';
  message.file = null;
  await message.save();

  await emitToConversation(getIO(), message.conversationId, 'message:deleted', {
    id: message._id,
    conversationId: message.conversationId,
  });
  return { id: message._id };
}

export async function reactToMessage(messageId, userId, emoji) {
  const message = await Message.findById(messageId);
  if (!message) throw new AppError(404, 'Message not found');

  const existing = message.reactions.find((r) => String(r.user) === String(userId) && r.emoji === emoji);
  if (existing) {
    message.reactions = message.reactions.filter(
      (r) => !(String(r.user) === String(userId) && r.emoji === emoji)
    );
  } else {
    message.reactions = message.reactions.filter((r) => String(r.user) !== String(userId));
    message.reactions.push({ user: userId, emoji });
  }
  await message.save();

  const reactions = message.reactions.map((r) => ({ user: r.user, emoji: r.emoji }));
  await emitToConversation(getIO(), message.conversationId, 'message:reacted', {
    id: message._id,
    conversationId: message.conversationId,
    reactions,
  });
  return reactions;
}

export async function votePoll(messageId, userId, optionIndex) {
  const message = await Message.findById(messageId);
  if (!message || message.deleted) throw new AppError(404, 'Message not found');
  if (message.type !== 'poll' || !message.poll) throw new AppError(400, 'Not a poll message');

  const idx = Number(optionIndex);
  if (!Number.isInteger(idx) || idx < 0 || idx >= message.poll.options.length) {
    throw new AppError(400, 'Invalid poll option');
  }

  const uid = String(userId);
  const alreadyVoted = message.poll.options.some((o) => o.votes.some((v) => String(v) === uid));
  if (alreadyVoted) throw new AppError(400, 'You already voted in this poll');

  message.poll.options[idx].votes.push(userId);
  await message.save();

  const counts = message.poll.options.map((o) => ({ text: o.text, votes: o.votes.length }));
  const poll = { question: message.poll.question, options: counts, votedFor: idx };
  await emitToConversation(getIO(), message.conversationId, 'message:poll', {
    id: message._id,
    conversationId: message.conversationId,
    poll,
    votedBy: String(userId),
  });
  return { id: message._id, poll };
}

export async function markConversationRead(conversationId, userId) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) throw new AppError(404, 'Conversation not found');

  const participant = conversation.participants.find((p) => String(p.user) === String(userId));
  if (!participant) throw new AppError(403, 'Not a member');

  const now = new Date();
  if (participant.lastReadAt && participant.lastReadAt >= now) return;

  participant.lastReadAt = now;
  await conversation.save();

  const unread = await Message.countDocuments({
    conversationId,
    senderId: { $ne: userId },
    readBy: { $ne: userId },
  });

  if (unread > 0) {
    const messages = await Message.find({
      conversationId,
      senderId: { $ne: userId },
      readBy: { $ne: userId },
      createdAt: { $lte: now },
    }).select('_id');
    const ids = messages.map((m) => m._id);
    if (ids.length) {
      await Message.updateMany({ _id: { $in: ids } }, { $addToSet: { readBy: userId } });
    }
  }

  await emitToConversation(getIO(), conversationId, 'message:read', {
    conversationId,
    userId,
    readBy: userId,
    at: now,
  });

  return { conversationId, userId, at: now };
}

export async function forwardMessage(messageId, userId, targetConversationId) {
  const source = await Message.findById(messageId);
  if (!source || source.deleted) throw new AppError(404, 'Message not found');

  const sourceConvo = await Conversation.findOne({
    _id: source.conversationId,
    participants: { $elemMatch: { user: userId } },
  });
  if (!sourceConvo) throw new AppError(403, 'You cannot forward this message');

  const targetConvo = await Conversation.findOne({
    _id: targetConversationId,
    participants: { $elemMatch: { user: userId } },
  });
  if (!targetConvo) throw new AppError(404, 'Target conversation not found');

  const isPoll = source.type === 'poll';
  const payload = await createMessage({
    conversationId: targetConversationId,
    senderId: userId,
    text: isPoll ? `📊 ${source.poll?.question || 'Poll'}` : source.type === 'text' ? source.text : '',
    type: isPoll ? 'text' : source.type,
    file: source.file,
    replyTo: null,
  });
  return payload;
}
