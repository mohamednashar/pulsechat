import mongoose from 'mongoose';
import { Workspace } from '../../models/Workspace.js';
import { Conversation } from '../../models/Conversation.js';
import { Task } from '../../models/Task.js';
import { Note } from '../../models/Note.js';
import { CalendarEvent } from '../../models/CalendarEvent.js';
import { WorkspaceFile } from '../../models/WorkspaceFile.js';
import { Activity } from '../../models/Activity.js';
import { Message } from '../../models/Message.js';
import { User } from '../../models/User.js';
import { AppError, asyncHandler, paginate } from '../../utils/helpers.js';
import { getGridFSBucket } from '../../config/db.js';
import { getIO } from '../../socket/index.js';
import { logActivity, pushNotification } from '../../utils/notify.js';
import * as messageService from '../../services/messages.js';

const roleRank = { owner: 3, admin: 2, member: 1 };

function memberMap(workspace) {
  return workspace.members.map((m) => {
    const u = m.user && m.user._id ? m.user : m.user;
    return {
      user: { id: u?._id || u, name: u?.name || 'Unknown', avatarId: u?.avatarId || null, bio: u?.bio || '' },
      role: m.role,
    };
  });
}

async function getWorkspaceOrThrow(workspaceId, userId) {
  const ws = await Workspace.findById(workspaceId).populate('members.user', 'name avatarId bio');
  if (!ws) throw new AppError(404, 'Workspace not found');
  const member = ws.members.find((m) => String(m.user._id || m.user) === String(userId));
  if (!member) throw new AppError(403, 'You are not a member of this workspace');
  return { ws, member };
}

function requireRole(member, min) {
  if (roleRank[member.role] < min) throw new AppError(403, 'You do not have permission for this action');
}

async function syncConversationMembers(conversationId, memberIds) {
  const convo = await Conversation.findById(conversationId);
  if (!convo) return;
  const current = new Set(convo.participants.map((p) => String(p.user)));
  memberIds.forEach((id) => {
    if (!current.has(String(id))) convo.participants.push({ user: id, role: 'member' });
  });
  await convo.save();
}

export const createWorkspace = asyncHandler(async (req, res) => {
  const { name, description = '', logoId = null } = req.body;
  if (!name || !name.trim()) throw new AppError(400, 'Workspace name is required');

  const ws = await Workspace.create({
    name: name.trim().slice(0, 80),
    description: (description || '').slice(0, 400),
    logoId,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'owner' }],
  });

  const convo = await Conversation.create({
    type: 'workspace',
    name: ws.name,
    description: ws.description,
    workspaceId: ws._id,
    createdBy: req.user._id,
    participants: [{ user: req.user._id, role: 'admin' }],
  });
  ws.conversationId = convo._id;
  await ws.save();

  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'workspace.created', target: ws.name });

  const populated = await ws.populate('members.user', 'name avatarId bio');
  res.status(201).json({ workspace: serialize(ws, populated) });
});

function serialize(ws, populated) {
  const w = populated.toObject ? populated.toObject() : populated;
  return {
    id: w._id,
    name: w.name,
    description: w.description,
    logoId: w.logoId,
    owner: w.owner,
    conversationId: w.conversationId,
    members: memberMap(populated),
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
}

export const listWorkspaces = asyncHandler(async (req, res) => {
  const workspaces = await Workspace.find({
    members: { $elemMatch: { user: req.user._id } },
  })
    .populate('members.user', 'name avatarId bio')
    .sort({ createdAt: -1 });
  res.json({ workspaces: workspaces.map((w) => serialize(w, w)) });
});

export const getWorkspace = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const counts = await Promise.all([
    Task.countDocuments({ workspace: ws._id }),
    Note.countDocuments({ workspace: ws._id }),
    CalendarEvent.countDocuments({ workspace: ws._id }),
    WorkspaceFile.countDocuments({ workspace: ws._id }),
    Message.countDocuments({ conversationId: ws.conversationId, deleted: false }),
  ]);
  res.json({
    workspace: serialize(ws, ws),
    memberRole: member.role,
    counts: {
      tasks: counts[0],
      notes: counts[1],
      events: counts[2],
      files: counts[3],
      messages: counts[4],
    },
  });
});

export const updateWorkspace = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  requireRole(member, roleRank.admin);

  if (req.body.name !== undefined) ws.name = String(req.body.name).slice(0, 80) || ws.name;
  if (req.body.description !== undefined) ws.description = String(req.body.description).slice(0, 400);
  if (req.body.logoId !== undefined) ws.logoId = req.body.logoId || null;
  await ws.save();

  const convo = await Conversation.findById(ws.conversationId);
  if (convo) {
    convo.name = ws.name;
    convo.description = ws.description;
    convo.avatarId = ws.logoId;
    await convo.save();
    getIO().to(`conversation:${convo._id}`).emit('conversation:updated', { id: convo._id, name: convo.name, description: convo.description, avatarId: convo.avatarId });
  }

  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'workspace.updated', target: ws.name });
  const populated = await ws.populate('members.user', 'name avatarId bio');
  res.json({ workspace: serialize(ws, populated) });
});

export const deleteWorkspace = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  if (String(ws.owner) !== String(req.user._id)) throw new AppError(403, 'Only the workspace owner can delete it');

  const workspaceId = ws._id;
  const conversationId = ws.conversationId;
  const memberIds = ws.members.map((m) => String(m.user._id || m.user));

  const bucket = getGridFSBucket();
  const fileDocs = await WorkspaceFile.find({ workspace: workspaceId });
  for (const doc of fileDocs) {
    if (mongoose.isValidObjectId(doc.file?.id)) {
      try {
        await bucket.delete(new mongoose.Types.ObjectId(doc.file.id));
      } catch {}
    }
  }

  await Promise.all([
    Task.deleteMany({ workspace: workspaceId }),
    Note.deleteMany({ workspace: workspaceId }),
    CalendarEvent.deleteMany({ workspace: workspaceId }),
    WorkspaceFile.deleteMany({ workspace: workspaceId }),
    Activity.deleteMany({ workspace: workspaceId }),
    Message.deleteMany({ conversationId }),
    Conversation.findByIdAndDelete(conversationId),
    ws.deleteOne(),
  ]);

  memberIds.forEach((userId) => {
    getIO().to(`user:${userId}`).emit('workspace:deleted', { workspaceId });
    getIO().to(`user:${userId}`).emit('conversation:left', { conversationId });
  });
  getIO().to(`workspace:${workspaceId}`).emit('workspace:deleted', { workspaceId });

  res.json({ ok: true });
});

export const addMember = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  requireRole(member, roleRank.admin);

  const { userId, role = 'member' } = req.body;
  const target = await User.findById(userId);
  if (!target) throw new AppError(404, 'User not found');
  if (ws.members.some((m) => String(m.user._id || m.user) === String(userId))) {
    throw new AppError(409, 'User is already a member');
  }
  if (!['member', 'admin'].includes(role)) throw new AppError(400, 'Invalid role');

  ws.members.push({ user: userId, role });
  await ws.save();
  await syncConversationMembers(ws.conversationId, ws.members.map((m) => m.user._id || m.user));

  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'member.joined', target: target.name });
  getIO().to(`user:${userId}`).emit('workspace:new', { workspaceId: ws._id });
  pushNotification({
    user: userId,
    type: 'system',
    title: `You were added to ${ws.name}`,
    body: `Added by ${req.user.name}`,
    link: `/workspace/${ws._id}`,
  });
  getIO().to(`workspace:${ws._id}`).emit('workspace:members', await memberList(ws._id));

  const populated = await ws.populate('members.user', 'name avatarId bio');
  res.json({ workspace: serialize(ws, populated) });
});

async function memberList(workspaceId) {
  const ws = await Workspace.findById(workspaceId).populate('members.user', 'name avatarId bio status lastSeen');
  return ws.members.map((m) => ({
    user: { id: m.user._id, name: m.user.name, avatarId: m.user.avatarId, bio: m.user.bio, status: m.user.status, lastSeen: m.user.lastSeen },
    role: m.role,
  }));
}

export const listMembers = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  res.json({ members: await memberList(ws._id), myRole: member.role });
});

export const removeMember = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  requireRole(member, roleRank.admin);

  const targetId = req.params.userId;
  if (String(targetId) === String(ws.owner)) throw new AppError(400, 'The owner cannot be removed');
  const target = ws.members.find((m) => String(m.user._id || m.user) === String(targetId));
  if (!target) throw new AppError(404, 'Member not found');
  if (member.role === 'admin' && target.role === 'admin') throw new AppError(403, 'Admins cannot remove other admins');

  ws.members = ws.members.filter((m) => String(m.user._id || m.user) !== String(targetId));
  await ws.save();

  const convo = await Conversation.findById(ws.conversationId);
  if (convo) {
    convo.participants = convo.participants.filter((p) => String(p.user) !== String(targetId));
    await convo.save();
  }

  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'member.removed', target: target.user.name });
  getIO().to(`user:${targetId}`).emit('conversation:left', { conversationId: ws.conversationId });
  getIO().to(`user:${targetId}`).emit('workspace:left', { workspaceId: ws._id });
  getIO().to(`workspace:${ws._id}`).emit('workspace:members', await memberList(ws._id));
  res.json({ ok: true });
});

export const leaveWorkspace = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const me = ws.members.find((m) => String(m.user._id || m.user) === String(req.user._id));
  if (me.role === 'owner') {
    throw new AppError(400, 'The owner cannot leave. Transfer ownership or delete the workspace.');
  }

  ws.members = ws.members.filter((m) => String(m.user._id || m.user) !== String(req.user._id));
  await ws.save();

  const convo = await Conversation.findById(ws.conversationId);
  if (convo) {
    convo.participants = convo.participants.filter((p) => String(p.user) !== String(req.user._id));
    await convo.save();
  }

  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'member.left', target: req.user.name });
  getIO().to(`user:${req.user._id}`).emit('conversation:left', { conversationId: ws.conversationId });
  getIO().to(`user:${req.user._id}`).emit('workspace:left', { workspaceId: ws._id });
  getIO().to(`workspace:${ws._id}`).emit('workspace:members', await memberList(ws._id));
  res.json({ ok: true });
});

export const changeRole = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  requireRole(member, roleRank.owner);

  const targetId = req.params.userId;
  const target = ws.members.find((m) => String(m.user._id || m.user) === String(targetId));
  if (!target) throw new AppError(404, 'Member not found');
  if (String(targetId) === String(ws.owner)) throw new AppError(400, 'Cannot change the owner role');

  target.role = req.body.role === 'admin' ? 'admin' : 'member';
  await ws.save();
  getIO().to(`workspace:${ws._id}`).emit('workspace:members', await memberList(ws._id));
  res.json({ ok: true });
});

// ---------------- Chat ----------------
export const workspaceChat = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
  const before = req.query.before ? new Date(req.query.before) : new Date();
  const messages = await Message.find({ conversationId: ws.conversationId, createdAt: { $lt: before } })
    .populate('senderId', 'name avatarId')
    .sort({ createdAt: -1 })
    .limit(limit);
  res.json({
    messages: messages.reverse().map((m) => messageService.serializeMessage(m, req.user._id)),
    hasMore: messages.length === limit,
  });
});

export const sendWorkspaceChat = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const payload = await messageService.createMessage({
    conversationId: ws.conversationId,
    senderId: req.user._id,
    text: req.body.text,
    type: req.body.type,
    file: req.body.file,
    replyTo: req.body.replyTo,
  });
  res.status(201).json({ message: payload });
});

// ---------------- Tasks ----------------
// Task lifecycle: assigned -> in_progress -> submitted -> completed
//                 submitted/resubmitted -> changes_requested -> resubmitted -> completed
// Tasks are visible to every workspace member (team kanban).

function sanitizeFiles(files) {
  if (!Array.isArray(files)) return [];
  return files
    .filter((f) => f && typeof f.id === 'string' && f.id && typeof f.name === 'string')
    .slice(0, 20)
    .map((f) => ({
      id: f.id,
      name: String(f.name).slice(0, 200),
      mime: String(f.mime || '').slice(0, 100),
      size: Number(f.size) || 0,
    }));
}

async function populateTask(task) {
  return task.populate([
    { path: 'assignedTo', select: 'name avatarId' },
    { path: 'createdBy', select: 'name avatarId' },
    { path: 'reviewedBy', select: 'name avatarId' },
    { path: 'comments.user', select: 'name avatarId' },
    { path: 'submission.submittedBy', select: 'name avatarId' },
    { path: 'sourceMessage', select: 'text type file' },
  ]);
}

function adminIds(ws, exclude) {
  return ws.members
    .filter((m) => m.role === 'owner' || m.role === 'admin')
    .map((m) => String(m.user._id || m.user))
    .filter((id) => String(exclude) !== String(id));
}

function emitTask(ws, payload) {
  getIO().to(`workspace:${ws._id}`).emit('workspace:task', payload);
}

export const listTasks = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const filter = { workspace: ws._id };
  if (req.query.mine === '1') filter.assignedTo = req.user._id;
  if (req.query.status) filter.status = req.query.status;
  const { limit, skip } = paginate(req.query);
  const tasks = await Task.find(filter)
    .populate([
      { path: 'assignedTo', select: 'name avatarId' },
      { path: 'createdBy', select: 'name avatarId' },
      { path: 'reviewedBy', select: 'name avatarId' },
    ])
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
  res.json({ tasks });
});

export const getTask = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const task = await Task.findOne({ _id: req.params.taskId, workspace: ws._id });
  if (!task) throw new AppError(404, 'Task not found');
  const populated = await populateTask(task);
  res.json({ task: populated });
});

export const createTask = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  requireRole(member, roleRank.admin);
  const { title, description = '', assignedTo = null, dueDate = null, priority = 'medium', sourceMessage = null, attachments = [] } = req.body;
  if (!title || !title.trim()) throw new AppError(400, 'Task title is required');
  if (assignedTo) {
    const valid = ws.members.some((m) => String(m.user._id || m.user) === String(assignedTo));
    if (!valid) throw new AppError(400, 'Assignee must be a workspace member');
  }
  if (sourceMessage && !mongoose.isValidObjectId(sourceMessage)) throw new AppError(400, 'Invalid source message');

  const task = await Task.create({
    workspace: ws._id,
    title: title.trim().slice(0, 200),
    description: (description || '').slice(0, 2000),
    assignedTo: assignedTo || null,
    createdBy: req.user._id,
    dueDate: dueDate || null,
    priority: ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
    sourceMessage: sourceMessage || null,
    attachments: sanitizeFiles(attachments),
  });
  const populated = await populateTask(task);

  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'task.created', target: task.title, meta: { taskId: task._id } });
  if (assignedTo) {
    pushNotification({ user: assignedTo, type: 'task', title: 'New task assigned to you', body: task.title, link: `/workspace/${ws._id}` });
  }
  emitTask(ws, { type: 'created', task: populated });
  res.status(201).json({ task: populated });
});

export const updateTask = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  requireRole(member, roleRank.admin);
  const task = await Task.findOne({ _id: req.params.taskId, workspace: ws._id });
  if (!task) throw new AppError(404, 'Task not found');
  const prevAssignee = task.assignedTo ? String(task.assignedTo) : null;

  if (req.body.title !== undefined) task.title = String(req.body.title).slice(0, 200) || task.title;
  if (req.body.description !== undefined) task.description = String(req.body.description).slice(0, 2000);
  if (req.body.dueDate !== undefined) task.dueDate = req.body.dueDate || null;
  if (req.body.priority !== undefined) task.priority = ['low', 'medium', 'high'].includes(req.body.priority) ? req.body.priority : task.priority;
  if (req.body.attachments !== undefined) task.attachments = sanitizeFiles(req.body.attachments);
  if (req.body.assignedTo !== undefined) {
    const next = req.body.assignedTo || null;
    if (next) {
      const valid = ws.members.some((m) => String(m.user._id || m.user) === String(next));
      if (!valid) throw new AppError(400, 'Assignee must be a workspace member');
    }
    task.assignedTo = next;
  }

  await task.save();
  const populated = await populateTask(task);

  const currentAssignee = task.assignedTo ? String(task.assignedTo._id || task.assignedTo) : null;
  if (prevAssignee !== currentAssignee && currentAssignee) {
    pushNotification({ user: currentAssignee, type: 'task', title: 'New task assigned to you', body: task.title, link: `/workspace/${ws._id}` });
  }
  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'task.updated', target: task.title, meta: { taskId: task._id } });
  emitTask(ws, { type: 'updated', task: populated });
  res.json({ task: populated });
});

export const deleteTask = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const task = await Task.findOne({ _id: req.params.taskId, workspace: ws._id });
  if (!task) throw new AppError(404, 'Task not found');
  if (String(task.createdBy) !== String(req.user._id) && member.role === 'member') {
    throw new AppError(403, 'Only admins or the creator can delete this task');
  }
  await task.deleteOne();
  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'task.deleted', target: task.title });
  emitTask(ws, { type: 'deleted', taskId: task._id });
  res.json({ ok: true });
});

export const startTask = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const task = await Task.findOne({ _id: req.params.taskId, workspace: ws._id });
  if (!task) throw new AppError(404, 'Task not found');
  if (!task.assignedTo || String(task.assignedTo) !== String(req.user._id)) {
    throw new AppError(403, 'Only the assigned member can start this task');
  }
  if (task.status !== 'assigned') throw new AppError(400, 'Task has already been started');
  task.status = 'in_progress';
  task.startedAt = new Date();
  await task.save();
  const populated = await populateTask(task);

  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'task.started', target: task.title, meta: { taskId: task._id } });
  adminIds(ws, req.user._id).forEach((id) =>
    pushNotification({ user: id, type: 'task', title: 'A task is now in progress', body: task.title, link: `/workspace/${ws._id}` })
  );
  emitTask(ws, { type: 'updated', task: populated });
  res.json({ task: populated });
});

export const submitTask = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const task = await Task.findOne({ _id: req.params.taskId, workspace: ws._id });
  if (!task) throw new AppError(404, 'Task not found');
  if (!task.assignedTo || String(task.assignedTo) !== String(req.user._id)) {
    throw new AppError(403, 'Only the assigned member can submit this task');
  }
  if (!['in_progress', 'changes_requested'].includes(task.status)) {
    throw new AppError(400, 'This task cannot be submitted right now');
  }

  const isResubmit = task.status === 'changes_requested';
  task.status = isResubmit ? 'resubmitted' : 'submitted';
  if (isResubmit) task.resubmissionCount = (task.resubmissionCount || 0) + 1;
  task.submission = {
    note: String(req.body.note || '').slice(0, 2000),
    files: sanitizeFiles(req.body.files),
    submittedBy: req.user._id,
    submittedAt: new Date(),
  };
  task.submittedAt = new Date();
  await task.save();
  const populated = await populateTask(task);

  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'task.submitted', target: task.title, meta: { taskId: task._id } });
  adminIds(ws, req.user._id).forEach((id) =>
    pushNotification({ user: id, type: 'task', title: isResubmit ? 'Task resubmitted for review' : 'Task submitted for review', body: task.title, link: `/workspace/${ws._id}` })
  );
  emitTask(ws, { type: 'updated', task: populated });
  res.json({ task: populated });
});

export const reviewTask = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  requireRole(member, roleRank.admin);
  const task = await Task.findOne({ _id: req.params.taskId, workspace: ws._id });
  if (!task) throw new AppError(404, 'Task not found');
  if (!['submitted', 'resubmitted'].includes(task.status)) throw new AppError(400, 'This task is not awaiting review');
  const approve = req.body.approve === true;

  if (approve) {
    task.status = 'completed';
    task.feedback = '';
    task.reviewedBy = req.user._id;
    task.reviewedAt = new Date();
    task.completedAt = new Date();
  } else {
    const feedback = String(req.body.feedback || '').trim();
    if (!feedback) throw new AppError(400, 'Please provide feedback on what changes are needed');
    task.status = 'changes_requested';
    task.feedback = feedback.slice(0, 2000);
    task.reviewedBy = req.user._id;
    task.reviewedAt = new Date();
  }
  await task.save();
  const populated = await populateTask(task);

  if (approve) {
    await logActivity({ workspace: ws._id, actor: req.user._id, action: 'task.completed', target: task.title, meta: { taskId: task._id } });
    if (task.assignedTo) pushNotification({ user: task.assignedTo, type: 'task', title: 'Task approved', body: task.title, link: `/workspace/${ws._id}` });
  } else {
    await logActivity({ workspace: ws._id, actor: req.user._id, action: 'task.changes', target: task.title, meta: { taskId: task._id } });
    if (task.assignedTo) pushNotification({ user: task.assignedTo, type: 'task', title: 'Changes requested', body: `${task.title} — ${task.feedback}`, link: `/workspace/${ws._id}` });
  }
  emitTask(ws, { type: 'updated', task: populated });
  res.json({ task: populated });
});

export const commentTask = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const task = await Task.findOne({ _id: req.params.taskId, workspace: ws._id });
  if (!task) throw new AppError(404, 'Task not found');
  const text = String(req.body.text || '').trim();
  const files = sanitizeFiles(req.body.files);
  if (!text && files.length === 0) throw new AppError(400, 'Comment cannot be empty');
  task.comments.push({ user: req.user._id, text: text.slice(0, 2000), files });
  await task.save();
  const populated = await populateTask(task);

  const creator = String(task.createdBy._id || task.createdBy);
  const targets = new Set([...adminIds(ws, req.user._id), creator].filter((id) => String(id) !== String(req.user._id)));
  targets.forEach((id) =>
    pushNotification({ user: id, type: 'task', title: 'New comment on a task', body: text || 'Sent files', link: `/workspace/${ws._id}` })
  );
  emitTask(ws, { type: 'updated', task: populated });
  res.json({ task: populated });
});

// ---------------- Notes ----------------
export const listNotes = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const notes = await Note.find({ workspace: ws._id })
    .populate('createdBy', 'name avatarId')
    .populate('updatedBy', 'name avatarId')
    .sort({ updatedAt: -1 });
  res.json({ notes });
});

export const createNote = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const { title = 'Untitled note', content = '' } = req.body;
  const note = await Note.create({
    workspace: ws._id,
    title: String(title).slice(0, 200) || 'Untitled note',
    content: String(content).slice(0, 50000),
    createdBy: req.user._id,
    updatedBy: req.user._id,
  });
  const populated = await note.populate('createdBy', 'name avatarId');
  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'note.created', target: note.title, meta: { noteId: note._id } });
  getIO().to(`workspace:${ws._id}`).emit('workspace:note', { type: 'created', note: populated });
  res.status(201).json({ note: populated });
});

export const updateNote = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const note = await Note.findOne({ _id: req.params.noteId, workspace: ws._id });
  if (!note) throw new AppError(404, 'Note not found');
  if (req.body.title !== undefined) note.title = String(req.body.title).slice(0, 200) || note.title;
  if (req.body.content !== undefined) note.content = String(req.body.content).slice(0, 50000);
  note.updatedBy = req.user._id;
  await note.save();
  const populated = await note.populate([{ path: 'createdBy', select: 'name avatarId' }, { path: 'updatedBy', select: 'name avatarId' }]);
  getIO().to(`workspace:${ws._id}`).emit('workspace:note', { type: 'updated', note: populated });
  res.json({ note: populated });
});

export const deleteNote = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const note = await Note.findOneAndDelete({ _id: req.params.noteId, workspace: ws._id });
  if (!note) throw new AppError(404, 'Note not found');
  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'note.deleted', target: note.title });
  getIO().to(`workspace:${ws._id}`).emit('workspace:note', { type: 'deleted', noteId: note._id });
  res.json({ ok: true });
});

// ---------------- Calendar ----------------
export const listEvents = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const filter = { workspace: ws._id };
  if (req.query.from) filter.end = { $gte: new Date(req.query.from) };
  if (req.query.to) filter.start = { ...(filter.start || {}), $lte: new Date(req.query.to) };
  const events = await CalendarEvent.find(filter)
    .populate('createdBy', 'name avatarId')
    .populate('attendees', 'name avatarId')
    .sort({ start: 1 });
  res.json({ events });
});

export const createEvent = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const { title, description = '', start, end, color = '#6366f1', attendees = [] } = req.body;
  if (!title || !title.trim()) throw new AppError(400, 'Event title is required');
  if (!start || !end) throw new AppError(400, 'Start and end are required');
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (startDate >= endDate) throw new AppError(400, 'End must be after start');

  const event = await CalendarEvent.create({
    workspace: ws._id,
    title: title.trim().slice(0, 200),
    description: (description || '').slice(0, 2000),
    start: startDate,
    end: endDate,
    color,
    createdBy: req.user._id,
    attendees: attendees.slice(0, 50),
  });
  const populated = await event.populate([{ path: 'createdBy', select: 'name avatarId' }, { path: 'attendees', select: 'name avatarId' }]);
  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'event.created', target: event.title, meta: { eventId: event._id } });
  getIO().to(`workspace:${ws._id}`).emit('workspace:event', { type: 'created', event: populated });
  res.status(201).json({ event: populated });
});

export const updateEvent = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const event = await CalendarEvent.findOne({ _id: req.params.eventId, workspace: ws._id });
  if (!event) throw new AppError(404, 'Event not found');
  if (req.body.title !== undefined) event.title = String(req.body.title).slice(0, 200) || event.title;
  if (req.body.description !== undefined) event.description = String(req.body.description).slice(0, 2000);
  if (req.body.start !== undefined) event.start = new Date(req.body.start);
  if (req.body.end !== undefined) event.end = new Date(req.body.end);
  if (req.body.color !== undefined) event.color = req.body.color;
  if (req.body.attendees !== undefined) event.attendees = req.body.attendees.slice(0, 50);
  await event.save();
  const populated = await event.populate([{ path: 'createdBy', select: 'name avatarId' }, { path: 'attendees', select: 'name avatarId' }]);
  getIO().to(`workspace:${ws._id}`).emit('workspace:event', { type: 'updated', event: populated });
  res.json({ event: populated });
});

export const deleteEvent = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const event = await CalendarEvent.findOneAndDelete({ _id: req.params.eventId, workspace: ws._id });
  if (!event) throw new AppError(404, 'Event not found');
  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'event.deleted', target: event.title });
  getIO().to(`workspace:${ws._id}`).emit('workspace:event', { type: 'deleted', eventId: event._id });
  res.json({ ok: true });
});

// ---------------- Files ----------------
export const listWorkspaceFiles = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const files = await WorkspaceFile.find({ workspace: ws._id })
    .populate('uploadedBy', 'name avatarId')
    .sort({ createdAt: -1 });
  res.json({ files });
});

export const uploadWorkspaceFile = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  if (!req.file) throw new AppError(400, 'No file provided');
  const bucket = getGridFSBucket();
  const uploadStream = bucket.openUploadStream(req.file.originalname, { contentType: req.file.mimetype });
  const fileId = await new Promise((resolve, reject) => {
    uploadStream.once('error', reject);
    uploadStream.once('finish', () => resolve(uploadStream.id));
    uploadStream.end(req.file.buffer);
  });

  const doc = await WorkspaceFile.create({
    workspace: ws._id,
    file: { id: String(fileId), name: req.file.originalname, mime: req.file.mimetype, size: req.file.size },
    uploadedBy: req.user._id,
  });
  const populated = await doc.populate('uploadedBy', 'name avatarId');
  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'file.uploaded', target: req.file.originalname, meta: { fileId: doc._id } });
  getIO().to(`workspace:${ws._id}`).emit('workspace:file', { type: 'created', file: populated });
  res.status(201).json({ file: populated });
});

export const deleteWorkspaceFile = asyncHandler(async (req, res) => {
  const { ws, member } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const doc = await WorkspaceFile.findOne({ _id: req.params.fileId, workspace: ws._id });
  if (!doc) throw new AppError(404, 'File not found');
  if (String(doc.uploadedBy) !== String(req.user._id) && member.role === 'member') {
    throw new AppError(403, 'Only admins or the uploader can delete this file');
  }
  const bucket = getGridFSBucket();
  if (mongoose.isValidObjectId(doc.file.id)) {
    try { await bucket.delete(new mongoose.Types.ObjectId(doc.file.id)); } catch {}
  }
  await doc.deleteOne();
  await logActivity({ workspace: ws._id, actor: req.user._id, action: 'file.deleted', target: doc.file.name });
  getIO().to(`workspace:${ws._id}`).emit('workspace:file', { type: 'deleted', fileId: doc._id });
  res.json({ ok: true });
});

// ---------------- Activity & Stats ----------------
export const listActivity = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);
  const { limit, skip } = paginate({ limit: req.query.limit || 40, page: req.query.page });
  const activities = await Activity.find({ workspace: ws._id })
    .populate('actor', 'name avatarId')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
  res.json({ activities });
});

export const workspaceStats = asyncHandler(async (req, res) => {
  const { ws } = await getWorkspaceOrThrow(req.params.id, req.user._id);

  const [totalMessages, byMember, totalTasks, doneTasks, totalFiles, totalEvents] = await Promise.all([
    Message.countDocuments({ conversationId: ws.conversationId, deleted: false }),
    Message.aggregate([
      { $match: { conversationId: ws.conversationId, deleted: false } },
      { $group: { _id: '$senderId', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Task.countDocuments({ workspace: ws._id }),
    Task.countDocuments({ workspace: ws._id, status: 'completed' }),
    WorkspaceFile.countDocuments({ workspace: ws._id }),
    CalendarEvent.countDocuments({ workspace: ws._id }),
  ]);

  const memberMessages = [];
  for (const m of ws.members) {
    const found = byMember.find((b) => String(b._id) === String(m.user._id || m.user));
    memberMessages.push({
      user: { id: m.user._id, name: m.user.name, avatarId: m.user.avatarId },
      messages: found?.count || 0,
    });
  }
  memberMessages.sort((a, b) => b.messages - a.messages);

  const messagesPerDay = await Message.aggregate([
    { $match: { conversationId: ws.conversationId, deleted: false } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } },
  ]);

  res.json({
    stats: {
      totalMessages,
      memberMessages,
      messagesPerDay,
      tasks: { total: totalTasks, done: doneTasks },
      files: totalFiles,
      events: totalEvents,
    },
  });
});
