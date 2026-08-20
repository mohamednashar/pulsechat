import { Notification } from '../models/Notification.js';
import { Activity } from '../models/Activity.js';
import { getIO } from '../socket/index.js';

export async function pushNotification({ user, type, title, body = '', link = '' }) {
  const doc = await Notification.create({ user, type, title, body, link });
  const io = getIO();
  io.to(`user:${user.toString()}`).emit('notification:new', {
    id: doc._id,
    type,
    title,
    body,
    link,
    read: false,
    createdAt: doc.createdAt,
  });
  return doc;
}

export async function logActivity({ workspace, actor, action, target = '', meta = {} }) {
  const doc = await Activity.create({ workspace, actor, action, target, meta });
  const io = getIO();
  io.to(`workspace:${workspace.toString()}`).emit('workspace:activity', doc);
  return doc;
}
