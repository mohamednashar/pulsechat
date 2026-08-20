import { Message } from '../../models/Message.js';
import { Conversation } from '../../models/Conversation.js';
import { AppError, asyncHandler } from '../../utils/helpers.js';
import * as messageService from '../../services/messages.js';

export const translateMessage = asyncHandler(async (req, res) => {
  const { text, target } = req.body;
  const body = String(text || '').trim();
  if (!body) throw new AppError(400, 'Text is required');
  if (!target || !/^[a-z]{2}(-[A-Za-z]{2})?$/.test(target)) throw new AppError(400, 'Invalid target language');

  const q = encodeURIComponent(body.slice(0, 5000));
  const langpair = encodeURIComponent(`Autodetect|${target}`);
  const r = await fetch(`https://api.mymemory.translated.net/get?q=${q}&langpair=${langpair}`);
  if (!r.ok) throw new AppError(502, 'Translation service is unavailable');
  const data = await r.json();
  if (data?.responseStatus && data.responseStatus !== 200) {
    throw new AppError(502, data.responseDetails || 'Translation failed');
  }
  res.json({
    translatedText: data?.responseData?.translatedText || body,
    detectedLanguage: data?.responseData?.detectedLanguage || null,
  });
});

export const listMessages = asyncHandler(async (req, res) => {
  const { conversationId } = req.query;
  if (!conversationId) throw new AppError(400, 'conversationId is required');

  const convo = await Conversation.findOne({
    _id: conversationId,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(403, 'You are not part of this conversation');

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
  const before = req.query.before ? new Date(req.query.before) : new Date();

  const filter = { conversationId, createdAt: { $lt: before } };
  if (req.query.type) {
    const types = req.query.type.split(',');
    filter.type = { $in: types };
  }

  const messages = await Message.find(filter)
    .populate('senderId', 'name avatarId')
    .sort({ createdAt: -1 })
    .limit(limit);

  const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
  const starredIds = new Set((me?.starred || []).map((id) => String(id)));
  const hasMore = messages.length === limit;
  const serialized = messages.reverse().map((m) => messageService.serializeMessage(m, req.user._id, starredIds));
  res.json({ messages: serialized, hasMore });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const payload = await messageService.createMessage({
    conversationId: req.body.conversationId,
    senderId: req.user._id,
    text: req.body.text,
    type: req.body.type,
    file: req.body.file,
    replyTo: req.body.replyTo,
    poll: req.body.poll,
  });
  res.status(201).json({ message: payload });
});

export const editMessage = asyncHandler(async (req, res) => {
  const payload = await messageService.editMessage(req.params.id, req.user._id, req.body.text);
  res.json({ message: payload });
});

export const deleteMessage = asyncHandler(async (req, res) => {
  const payload = await messageService.deleteMessage(req.params.id, req.user._id);
  res.json(payload);
});

export const reactToMessage = asyncHandler(async (req, res) => {
  const { emoji } = req.body;
  if (!emoji) throw new AppError(400, 'emoji is required');
  const reactions = await messageService.reactToMessage(req.params.id, req.user._id, emoji);
  res.json({ id: req.params.id, reactions });
});

export const votePoll = asyncHandler(async (req, res) => {
  const result = await messageService.votePoll(req.params.id, req.user._id, req.body.optionIndex);
  res.json(result);
});

export const readMessages = asyncHandler(async (req, res) => {
  const result = await messageService.markConversationRead(req.params.id, req.user._id);
  res.json(result);
});

export const starredMessages = asyncHandler(async (req, res) => {
  const conversationId = req.body.conversationId;
  if (!conversationId) throw new AppError(400, 'conversationId is required');

  const convo = await Conversation.findOne({
    _id: conversationId,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(404, 'Conversation not found');

  const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
  const ids = (me?.starred || []).map((id) => String(id));
  const messages = await Message.find({ _id: { $in: ids }, conversationId: convo._id, deleted: false })
    .populate('senderId', 'name avatarId')
    .sort({ createdAt: 1 });
  res.json({ messages: messages.map((m) => messageService.serializeMessage(m, req.user._id, new Set(ids))) });
});

export const allStarredMessages = asyncHandler(async (req, res) => {
  const convos = await Conversation.find({ participants: { $elemMatch: { user: req.user._id } } }).lean();
  const allIds = [];
  const convoMap = {};
  for (const c of convos) {
    const me = c.participants.find((p) => String(p.user) === String(req.user._id));
    for (const id of me?.starred || []) {
      const sid = String(id);
      allIds.push(sid);
      convoMap[sid] = { id: c._id, name: c.name, type: c.type };
    }
  }
  if (allIds.length === 0) return res.json({ messages: [] });
  const messages = await Message.find({ _id: { $in: allIds }, deleted: false })
    .populate('senderId', 'name avatarId')
    .sort({ createdAt: -1 });
  res.json({
    messages: messages.map((m) => ({
      ...messageService.serializeMessage(m, req.user._id, new Set(allIds)),
      conversation: convoMap[String(m._id)] || null,
    })),
  });
});

export const toggleStar = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.id);
  if (!message || message.deleted) throw new AppError(404, 'Message not found');

  const convo = await Conversation.findOne({
    _id: message.conversationId,
    participants: { $elemMatch: { user: req.user._id } },
  });
  if (!convo) throw new AppError(403, 'Not a member of this conversation');

  const me = convo.participants.find((p) => String(p.user) === String(req.user._id));
  const starred = me.starred || [];
  const idx = starred.findIndex((id) => String(id) === String(message._id));
  let isStarred;
  if (idx >= 0) {
    starred.splice(idx, 1);
    isStarred = false;
  } else {
    starred.push(message._id);
    isStarred = true;
  }
  me.starred = starred;
  await convo.save();
  res.json({ id: message._id, starred: isStarred });
});

export const forward = asyncHandler(async (req, res) => {
  if (!req.body.conversationId) throw new AppError(400, 'conversationId is required');
  const payload = await messageService.forwardMessage(req.params.id, req.user._id, req.body.conversationId);
  res.status(201).json({ message: payload });
});

export const readBy = asyncHandler(async (req, res) => {
  const message = await Message.findById(req.params.id).populate('readBy', 'name avatarId');
  if (!message) throw new AppError(404, 'Message not found');
  res.json({ readBy: message.readBy });
});

export const callHistory = asyncHandler(async (req, res) => {
  const convos = await Conversation.find({
    participants: { $elemMatch: { user: req.user._id } },
  })
    .select('_id type name participants')
    .populate('participants.user', 'name avatarId');

  const ids = convos.map((c) => c._id);
  const messages = await Message.find({ conversationId: { $in: ids }, type: 'call', deleted: false })
    .populate('senderId', 'name avatarId')
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200));

  const convoMap = new Map(convos.map((c) => [String(c._id), c]));
  const calls = messages.map((m) => {
    const convo = convoMap.get(String(m.conversationId));
    let peer = null;
    if (convo?.type === 'dm') {
      const other = convo.participants.find((p) => String(p.user?._id || p.user) !== String(m.senderId?._id || m.senderId));
      peer = other?.user ? { id: other.user._id || other.user, name: other.user.name, avatarId: other.user.avatarId } : null;
    }
    return {
      id: m._id,
      conversationId: m.conversationId,
      conversationName: convo?.type !== 'dm' ? convo?.name : peer?.name || 'Conversation',
      conversationType: convo?.type || 'dm',
      sender: {
        id: m.senderId?._id || m.senderId,
        name: m.senderId?.name || 'Unknown',
        avatarId: m.senderId?.avatarId || null,
      },
      call: m.call,
      createdAt: m.createdAt,
    };
  });
  res.json({ calls });
});
