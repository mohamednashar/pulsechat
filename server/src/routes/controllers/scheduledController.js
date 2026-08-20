import { ScheduledMessage } from '../../models/ScheduledMessage.js';
import { Reminder } from '../../models/Reminder.js';
import { Conversation } from '../../models/Conversation.js';
import { AppError, asyncHandler } from '../../utils/helpers.js';

function serializeScheduled(sm) {
  const convo = sm.conversation;
  return {
    id: sm._id,
    conversationId: typeof convo === 'object' && convo?._id ? convo._id : sm.conversation,
    conversationName: typeof convo === 'object' && convo?.name ? convo.name : null,
    text: sm.text,
    type: sm.type,
    scheduledAt: sm.scheduledAt,
    status: sm.status,
    createdAt: sm.createdAt,
  };
}

export const listScheduled = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id, status: { $in: ['pending', 'failed'] } };
  if (req.query.conversationId) filter.conversation = req.query.conversationId;
  const items = await ScheduledMessage.find(filter)
    .populate('conversation', 'name type')
    .sort({ scheduledAt: 1 });
  res.json({ scheduled: items.map(serializeScheduled) });
});

export const createScheduled = asyncHandler(async (req, res) => {
  const { conversationId, text = '', scheduledAt, type = 'text', file = null, replyTo = null } = req.body;
  if (!conversationId) throw new AppError(400, 'conversationId is required');
  const convo = await Conversation.findOne({ _id: conversationId, participants: { $elemMatch: { user: req.user._id } } });
  if (!convo) throw new AppError(403, 'You are not part of this conversation');
  if (!text.trim() && !file) throw new AppError(400, 'Message content is required');

  const when = new Date(scheduledAt);
  if (!when || Number.isNaN(when.getTime())) throw new AppError(400, 'Invalid scheduled time');
  if (when <= new Date()) throw new AppError(400, 'Scheduled time must be in the future');

  const sm = await ScheduledMessage.create({
    user: req.user._id,
    conversation: conversationId,
    text: String(text).trim(),
    type,
    file,
    replyTo,
    scheduledAt: when,
  });
  res.status(201).json({ scheduled: serializeScheduled(sm) });
});

export const reschedule = asyncHandler(async (req, res) => {
  const sm = await ScheduledMessage.findOne({ _id: req.params.id, user: req.user._id });
  if (!sm) throw new AppError(404, 'Scheduled message not found');
  if (sm.status !== 'pending') throw new AppError(400, 'This message has already been processed');

  const { scheduledAt, text } = req.body;
  if (scheduledAt) {
    const when = new Date(scheduledAt);
    if (Number.isNaN(when.getTime())) throw new AppError(400, 'Invalid scheduled time');
    if (when <= new Date()) throw new AppError(400, 'Scheduled time must be in the future');
    sm.scheduledAt = when;
  }
  if (text !== undefined) {
    if (!String(text).trim()) throw new AppError(400, 'Message content is required');
    sm.text = String(text).trim();
  }
  await sm.save();
  res.json({ scheduled: serializeScheduled(sm) });
});

export const cancelScheduled = asyncHandler(async (req, res) => {
  const sm = await ScheduledMessage.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!sm) throw new AppError(404, 'Scheduled message not found');
  res.json({ ok: true });
});

export const listReminders = asyncHandler(async (req, res) => {
  const items = await Reminder.find({ user: req.user._id, fired: false }).sort({ fireAt: 1 });
  res.json({ reminders: items });
});

export const createReminder = asyncHandler(async (req, res) => {
  const { title = 'Reminder', body = '', fireAt, conversation = null, message = null, link = '' } = req.body;
  const when = new Date(fireAt);
  if (Number.isNaN(when.getTime())) throw new AppError(400, 'Invalid reminder time');
  if (when <= new Date()) throw new AppError(400, 'Reminder time must be in the future');

  if (conversation) {
    const convo = await Conversation.findOne({ _id: conversation, participants: { $elemMatch: { user: req.user._id } } });
    if (!convo) throw new AppError(403, 'You are not part of this conversation');
  }

  const r = await Reminder.create({
    user: req.user._id,
    conversation: conversation || null,
    message: message || null,
    title: String(title).slice(0, 120),
    body: String(body).slice(0, 500),
    link,
    fireAt: when,
  });
  res.status(201).json({ reminder: r });
});

export const deleteReminder = asyncHandler(async (req, res) => {
  const r = await Reminder.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!r) throw new AppError(404, 'Reminder not found');
  res.json({ ok: true });
});
