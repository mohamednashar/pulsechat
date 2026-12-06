import { Server } from 'socket.io';
import { User } from '../models/User.js';
import { Conversation } from '../models/Conversation.js';
import { verifyToken, cookieName } from '../utils/jwt.js';
import { corsOrigin } from '../config/env.js';
import * as messageService from '../services/messages.js';
const { recordCallMessage } = messageService;
let io = null;

// Track every live socket per user so a user is only marked offline once ALL
// of their sockets (tabs / devices) have disconnected.
const userSockets = new Map();

// Active 1:1 calls keyed by callId so the server can relay WebRTC signaling
// between the two parties and end calls when someone disconnects.
const activeCalls = new Map();

function endActiveCall(io, callId) {
  const call = activeCalls.get(callId);
  if (!call) return;
  activeCalls.delete(callId);
  return call;
}

export function getIO() {
  if (!io) throw new Error('Socket.io not initialized');
  return io;
}

async function friendsOf(userId) {
  const conversations = await Conversation.find({
    participants: { $elemMatch: { user: userId } },
  }).select('participants');
  const ids = new Set();
  conversations.forEach((c) => c.participants.forEach((p) => ids.add(String(p.user))));
  ids.delete(String(userId));
  return [...ids];
}

function authSocket(socket) {
  const token = socket.handshake.auth?.token || null;
  if (!token) {
    const cookie = socket.handshake.headers?.cookie || '';
    const match = cookie.match(new RegExp(`${cookieName}=([^;]+)`));
    if (match) return match[1];
    return null;
  }
  return token;
}

export function setupSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      credentials: true,
    },
    // WebSocket-only transport: with HTTP long-polling, a closed tab is only
    // noticed after a ping timeout (ghost window), which is why users stayed
    // "online". With a real WebSocket the browser closes the TCP connection
    // immediately on tab close, so the server sees the disconnect right away.
    transports: ['websocket'],
    pingInterval: 15000,
    pingTimeout: 10000,
  });

  io.use(async (socket, next) => {
    try {
      const token = authSocket(socket);
      if (!token) return next(new Error('Unauthorized'));
      const payload = verifyToken(token);
      const user = await User.findById(payload.id);
      if (!user) return next(new Error('Unauthorized'));
      socket.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', async (socket) => {
    const user = socket.user;
    const userId = String(user._id);
    socket.join(`user:${user._id}`);

    const sockets = userSockets.get(userId) || new Set();
    sockets.add(socket.id);
    userSockets.set(userId, sockets);
    const firstSocket = sockets.size === 1;

    try {
      await User.updateOne({ _id: user._id }, { $set: { status: 'online', lastSeen: new Date() } });
      const friends = await friendsOf(user._id);
      // Seed my UI with the current presence of everyone I share a chat with.
      const friendsWithStatus = await User.find({ _id: { $in: friends } }).select('status lastSeen');
      friendsWithStatus.forEach((f) => {
        socket.emit('presence', { userId: f._id, status: f.status, lastSeen: f.lastSeen });
      });
      if (firstSocket) {
        friends.forEach((id) => io.to(`user:${id}`).emit('presence', { userId: user._id, status: 'online' }));
      }
    } catch {}

    socket.on('conversation:join', (conversationId) => {
      if (conversationId) {
        console.log(`[Server] ${user.name} joined conversation ${conversationId}`);
        socket.join(`conversation:${conversationId}`);
      }
    });

    socket.on('conversation:leave', (conversationId) => {
      if (conversationId) socket.leave(`conversation:${conversationId}`);
    });

    socket.on('workspace:join', (workspaceId) => {
      if (workspaceId) socket.join(`workspace:${workspaceId}`);
    });

    socket.on('typing', async ({ conversationId, isTyping }) => {
      if (!conversationId) return;
      const valid = await Conversation.findOne({
        _id: conversationId,
        participants: { $elemMatch: { user: user._id } },
      });
      if (!valid) return;
      console.log(`[Server] typing from ${user.name} in ${conversationId}, isTyping=${isTyping}`);
      socket.to(`conversation:${conversationId}`).emit('typing', {
        conversationId,
        userId: user._id,
        name: user.name,
        isTyping,
      });
    });

    socket.on('recording', async ({ conversationId, isRecording }) => {
      if (!conversationId) return;
      const valid = await Conversation.findOne({
        _id: conversationId,
        participants: { $elemMatch: { user: user._id } },
      });
      if (!valid) return;
      socket.to(`conversation:${conversationId}`).emit('recording', {
        conversationId,
        userId: user._id,
        name: user.name,
        isRecording,
      });
    });

    socket.on('message:send', async ({ conversationId, text, type, file, replyTo }, ack) => {
      try {
        const payload = await messageService.createMessage({
          conversationId,
          senderId: user._id,
          text,
          type: type || 'text',
          file,
          replyTo,
        });
        if (typeof ack === 'function') ack({ ok: true, message: payload });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('message:read', async ({ conversationId, messageId }, ack) => {
      try {
        const result = await messageService.markConversationRead(conversationId, user._id);
        if (typeof ack === 'function') ack({ ok: true, ...result });
      } catch (err) {
        if (typeof ack === 'function') ack({ ok: false, error: err.message });
      }
    });

    socket.on('call:invite', async ({ callId, conversationId, targetUserId, callType, offer }) => {
      try {
        if (!callId || !conversationId || !targetUserId || !['audio', 'video'].includes(callType) || !offer) return;
        const convo = await Conversation.findOne({
          _id: conversationId,
          participants: { $elemMatch: { user: user._id } },
        });
        if (!convo) return;
        if (!convo.participants.some((p) => String(p.user) === String(targetUserId))) return;
        if (activeCalls.has(callId)) return;

        const isBusy = [...activeCalls.values()].some((c) => c.participants.includes(String(targetUserId)));
        if (isBusy) {
          io.to(`user:${user._id}`).emit('call:busy', { callId });
          return;
        }

        activeCalls.set(callId, {
          callId,
          conversationId,
          callType,
          participants: [String(user._id), String(targetUserId)],
          startedAt: null,
        });

        // A call to an offline user is still allowed: it rings on the caller's
        // side and becomes a "missed call" record when unanswered.
        if (io.sockets.adapter.rooms.has(`user:${targetUserId}`)) {
          io.to(`user:${targetUserId}`).emit('call:incoming', {
            callId,
            conversationId,
            callType,
            from: { id: user._id, name: user.name, avatarId: user.avatarId || null },
            offer,
          });
        }
      } catch {}
    });

    socket.on('call:accept', ({ callId, answer }) => {
      const call = activeCalls.get(callId);
      if (!call || !answer) return;
      if (!call.participants.includes(String(user._id))) return;
      call.startedAt = Date.now();
      io.to(`user:${call.participants[0]}`).emit('call:accepted', {
        callId,
        callType: call.callType,
        answer,
        to: { id: user._id, name: user.name, avatarId: user.avatarId || null },
      });
    });

    socket.on('call:reject', ({ callId }) => {
      const call = activeCalls.get(callId);
      if (!call) return;
      if (!call.participants.includes(String(user._id))) return;
      activeCalls.delete(callId);
      io.to(`user:${call.participants[0]}`).emit('call:rejected', { callId, reason: 'rejected' });
    });

    socket.on('call:cancel', ({ callId }) => {
      const call = activeCalls.get(callId);
      if (!call) return;
      if (call.participants[0] !== String(user._id)) return;
      activeCalls.delete(callId);
      const other = call.participants[1];
      recordCallMessage({
        conversationId: call.conversationId,
        callerId: call.participants[0],
        targetUserId: other,
        callType: call.callType,
        status: 'missed',
      });
      if (io.sockets.adapter.rooms.has(`user:${other}`)) {
        io.to(`user:${other}`).emit('call:cancelled', { callId });
      }
    });

    socket.on('call:end', ({ callId }) => {
      const call = activeCalls.get(callId);
      if (!call) return;
      if (!call.participants.includes(String(user._id))) return;
      activeCalls.delete(callId);
      const other = call.participants.find((p) => p !== String(user._id));
      recordCallMessage({
        conversationId: call.conversationId,
        callerId: call.participants[0],
        targetUserId: other,
        callType: call.callType,
        status: call.startedAt ? 'completed' : 'missed',
        duration: call.startedAt ? Math.round((Date.now() - call.startedAt) / 1000) : 0,
      });
      if (other) io.to(`user:${other}`).emit('call:ended', { callId, reason: 'ended' });
    });

    socket.on('call:signal', ({ callId, targetUserId, signal }) => {
      const call = activeCalls.get(callId);
      if (!call) return;
      if (!call.participants.includes(String(user._id)) || !call.participants.includes(String(targetUserId))) return;
      io.to(`user:${targetUserId}`).emit('call:signal', { callId, signal });
    });

    socket.on('disconnect', async () => {
      try {
        const sockets = userSockets.get(userId);
        if (sockets) {
          sockets.delete(socket.id);
          if (sockets.size === 0) userSockets.delete(userId);
        }
        const stillOnline = sockets && sockets.size > 0;
        if (stillOnline) return;

        for (const [callId, call] of activeCalls) {
          if (!call.participants.includes(userId)) continue;
          activeCalls.delete(callId);
          const other = call.participants.find((p) => p !== userId);
          const connected = Boolean(call.startedAt);
          recordCallMessage({
            conversationId: call.conversationId,
            callerId: call.participants[0],
            targetUserId: other,
            callType: call.callType,
            status: connected ? 'completed' : 'missed',
            duration: connected ? Math.round((Date.now() - call.startedAt) / 1000) : 0,
          });
          if (other) io.to(`user:${other}`).emit('call:ended', { callId, reason: 'disconnected' });
        }

        const lastSeen = new Date();
        await User.updateOne({ _id: user._id }, { $set: { status: 'offline', lastSeen } });
        const friends = await friendsOf(user._id);
        friends.forEach((id) =>
          io.to(`user:${id}`).emit('presence', { userId: user._id, status: 'offline', lastSeen })
        );
      } catch {}
    });
  });

  // Safety net for presence: when a socket dies without a clean disconnect
  // (closed tab, killed browser, network drop, failed DB write) the user could
  // stay marked "online" forever. This reconcile is authoritative: it compares
  // the DB against the LIVE socket map (not the tracked userSockets map) and
  // corrects any ghosts.
  const reconcilePresence = async () => {
    try {
      const live = new Set();
      io.of('/').sockets.forEach((s) => {
        if (s.user) live.add(String(s.user._id));
      });

      // Prune any tracked sockets that are no longer actually connected so the
      // "still online" multi-tab logic in the disconnect handler stays correct.
      for (const [uid, set] of userSockets) {
        const alive = [...set].filter((sid) => io.of('/').sockets.has(sid));
        if (alive.length === 0) userSockets.delete(uid);
        else userSockets.set(uid, new Set(alive));
      }

      const onlineDocs = await User.find({ status: 'online' }).select('_id');
      for (const doc of onlineDocs) {
        const id = String(doc._id);
        if (live.has(id)) continue;
        const lastSeen = new Date();
        await User.updateOne({ _id: doc._id }, { $set: { status: 'offline', lastSeen } });
        const friends = await friendsOf(id);
        friends.forEach((fid) =>
          io.to(`user:${fid}`).emit('presence', { userId: id, status: 'offline', lastSeen })
        );
      }
    } catch {}
  };
  reconcilePresence();
  setInterval(reconcilePresence, 15000);

  return io;
}
