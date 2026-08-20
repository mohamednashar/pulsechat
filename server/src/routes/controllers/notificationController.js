import mongoose from 'mongoose';
import { Notification } from '../../models/Notification.js';
import { asyncHandler, paginate } from '../../utils/helpers.js';

export function serializeNotification(doc) {
  return {
    id: doc._id,
    type: doc.type,
    title: doc.title,
    body: doc.body || '',
    link: doc.link || '',
    read: !!doc.read,
    createdAt: doc.createdAt,
  };
}

export const listNotifications = asyncHandler(async (req, res) => {
  const { limit, skip } = paginate({ limit: req.query.limit || 30, page: req.query.page });
  const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit);
  res.json({ notifications: notifications.map(serializeNotification) });
});

export const unreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments({ user: req.user._id, read: false });
  res.json({ count });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
  res.json({ ok: true });
});

export const markRead = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Notification not found' });
  }
  await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { $set: { read: true } });
  res.json({ ok: true });
});
