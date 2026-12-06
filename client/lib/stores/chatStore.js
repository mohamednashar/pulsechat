import { create } from 'zustand';
import { api } from '../api';
import { getSocket } from '../socket';
import { useAuthStore } from './authStore';
import { callSummary } from '../utils';
import { playMessageSound, showBrowserNotification } from '../notifSounds';

function withMine(message) {
  const user = useAuthStore.getState().user;
  return { ...message, mine: Boolean(user && message.sender && String(message.sender.id) === String(user.id)) };
}

function sortConversations(list) {
  return [...list].sort((a, b) => {
    const aPin = a.pinned ? new Date(a.pinned).getTime() : 0;
    const bPin = b.pinned ? new Date(b.pinned).getTime() : 0;
    if (aPin && bPin) return bPin - aPin;
    if (aPin) return -1;
    if (bPin) return 1;
    return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
  });
}

function upsertInList(list, conv) {
  const rest = list.filter((c) => c.id !== conv.id);
  return sortConversations([...rest, conv]);
}

function upsertMessage(list, message) {
  const rest = list.filter((m) => m.id !== message.id);
  return [...rest, message].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

let socketBound = false;

export const useChatStore = create((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},
  hasMore: {},
  loadingMessages: {},
  typing: {},
  recording: {},
  presence: {},
  blocked: {},
  unreadTotal: 0,
  initialized: false,
  focusMessageId: null,

  setFocusMessageId: (id) => set({ focusMessageId: id }),
  clearFocusMessageId: () => set({ focusMessageId: null }),

  init: () => {
    if (socketBound) return;
    socketBound = true;
    const socket = getSocket();

    socket.on('connect', () => {
      get().fetchConversations();
      if (get().activeConversationId) {
        socket.emit('conversation:join', get().activeConversationId);
        get().markRead(get().activeConversationId);
      }
    });

    if (socket.connected && get().activeConversationId) {
      socket.emit('conversation:join', get().activeConversationId);
    }

    socket.on('disconnect', () => {});

    socket.on('message:new', (raw) => {
      const message = withMine(raw);
      const { activeConversationId, messages, conversations } = get();
      const isActive = activeConversationId === message.conversationId;
      const isLoaded = Array.isArray(messages[message.conversationId]);
      const own = String(message.sender.id) === String(useAuthStore.getState().user?.id);

      if (isLoaded || isActive) {
        set((s) => ({
          messages: { ...s.messages, [message.conversationId]: upsertMessage(s.messages[message.conversationId] || [], message) },
        }));
      }

      const conv = conversations.find((c) => c.id === message.conversationId);
      if (conv) {
        const preview =
          message.text ||
          (message.type === 'poll' ? '📊 Poll' : message.type === 'image' ? '📷 Image' : message.type === 'voice' ? '🎤 Voice message' : message.type === 'call' ? callSummary(message.call) : '📎 Attachment');
        set((s) => ({
          conversations: upsertInList(s.conversations, {
            ...conv,
            lastMessage: { text: preview, sender: message.sender.id, at: message.createdAt, type: message.type },
            updatedAt: message.createdAt,
            unreadCount: isActive || own ? 0 : (conv.unreadCount || 0) + 1,
          }),
        }));
      } else {
        get().fetchConversations();
      }

      if (isActive) {
        get().markRead(message.conversationId);
      }
      get().computeUnread();

      if (!own) {
        if (!isActive) {
          playMessageSound();
          const convName = conv?.name || message.sender?.name || 'Chat';
          const preview = message.text?.slice(0, 80) || (message.type === 'image' ? '📷 Image' : message.type === 'voice' ? '🎤 Voice' : '📎 Attachment');
          showBrowserNotification(convName, `${message.sender?.name || 'Someone'}: ${preview}`);
        }
      }
    });

    socket.on('message:updated', (raw) => {
      const message = withMine(raw);
      set((s) => ({
        messages: {
          ...s.messages,
          [message.conversationId]: (s.messages[message.conversationId] || []).map((m) => (m.id === message.id ? { ...m, ...message } : m)),
        },
      }));
    });

    socket.on('message:deleted', ({ id, conversationId }) => {
      set((s) => ({
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).map((m) =>
            m.id === id ? { ...m, deleted: true, text: '', file: null } : m
          ),
        },
      }));
    });

    socket.on('message:reacted', ({ id, conversationId, reactions }) => {
      set((s) => ({
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).map((m) => (m.id === id ? { ...m, reactions } : m)),
        },
      }));
    });

    socket.on('message:poll', ({ id, conversationId, poll, votedBy }) => {
      const me = String(useAuthStore.getState().user?.id);
      set((s) => ({
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).map((m) => {
            if (m.id !== id) return m;
            const existing = m.poll || { votedFor: null };
            const myVote = votedBy && String(votedBy) === me ? poll.votedFor : existing.votedFor ?? null;
            return { ...m, poll: { question: poll.question || existing.question || '', options: poll.options, votedFor: myVote } };
          }),
        },
      }));
    });

    socket.on('message:read', ({ conversationId, userId, at }) => {
      set((s) => ({
        messages: {
          ...s.messages,
          [conversationId]: (s.messages[conversationId] || []).map((m) =>
            m.sender.id !== userId && !m.readBy.includes(userId)
              ? { ...m, readBy: [...m.readBy, userId] }
              : m
          ),
        },
      }));
    });

    socket.on('typing', ({ conversationId, userId, name, isTyping }) => {
      const prev = get().typing;
      const conv = { ...(prev[conversationId] || {}) };
      if (isTyping) {
        conv[userId] = { name, ts: Date.now() };
      } else {
        delete conv[userId];
      }
      set({ typing: { ...prev, [conversationId]: conv } });
    });

    socket.on('recording', ({ conversationId, userId, name, isRecording }) => {
      const prev = get().recording;
      const conv = { ...(prev[conversationId] || {}) };
      if (isRecording) {
        conv[userId] = { name, ts: Date.now() };
      } else {
        delete conv[userId];
      }
      set({ recording: { ...prev, [conversationId]: conv } });
    });

    socket.on('presence', ({ userId, status, lastSeen }) => {
      set((s) => ({ presence: { ...s.presence, [userId]: { status, lastSeen } } }));
    });

    socket.on('conversation:new', ({ conversationId }) => {
      const exists = get().conversations.some((c) => c.id === conversationId);
      if (!exists) get().fetchConversations();
    });

    socket.on('conversation:updated', (update) => {
      set((s) => ({
        conversations: s.conversations.map((c) => {
          if (c.id !== update.id) return c;
          let next = {
            ...c,
            name: update.name ?? c.name,
            description: update.description ?? c.description,
            avatarId: update.avatarId ?? c.avatarId,
          };
          if (update.participantsRole) {
            next = {
              ...next,
              participants: next.participants.map((p) => {
                const r = update.participantsRole.find((x) => String(x.userId) === String(p.user.id));
                return r ? { ...p, role: r.role } : p;
              }),
            };
          }
          return next;
        }),
      }));
    });

    socket.on('conversation:left', ({ conversationId }) => {
      set((s) => {
        const messages = { ...s.messages };
        delete messages[conversationId];
        return {
          conversations: s.conversations.filter((c) => c.id !== conversationId),
          messages,
          activeConversationId: s.activeConversationId === conversationId ? null : s.activeConversationId,
        };
      });
      get().computeUnread();
    });
  },

  computeUnread: () => {
    const total = get().conversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    set({ unreadTotal: total });
  },

  fetchConversations: async () => {
    try {
      const { conversations } = await api.get('/conversations');
      set({ conversations: sortConversations(conversations) });
      get().computeUnread();
    } catch {}
  },

  fetchConversation: async (conversationId) => {
    const { conversation } = await api.get(`/conversations/${conversationId}`);
    set((s) => ({ conversations: upsertInList(s.conversations, conversation) }));
    get().computeUnread();
    return conversation;
  },

  startDM: async (userId) => {
    const { conversation } = await api.post('/conversations/dm', { userId });
    set((s) => ({ conversations: upsertInList(s.conversations, conversation) }));
    get().computeUnread();
    return conversation;
  },

  createGroup: async (payload) => {
    const { conversation } = await api.post('/conversations/group', payload);
    set((s) => ({ conversations: upsertInList(s.conversations, conversation) }));
    get().computeUnread();
    return conversation;
  },

  updateConversation: async (conversationId, payload) => {
    const { conversation } = await api.patch(`/conversations/${conversationId}`, payload);
    set((s) => ({
      conversations: s.conversations.map((c) => (c.id === conversationId ? { ...c, ...conversation } : c)),
    }));
    return conversation;
  },

  setParticipantRole: async (conversationId, userId, role) => {
    await api.patch(`/conversations/${conversationId}/participants/${userId}/role`, { role });
    set((s) => ({
      conversations: s.conversations.map((c) =>
        c.id === conversationId
          ? { ...c, participants: c.participants.map((p) => (String(p.user.id) === String(userId) ? { ...p, role } : p)) }
          : c
      ),
    }));
  },

  setActive: async (conversationId) => {
    const socket = getSocket();
    const prev = get().activeConversationId;
    set({ activeConversationId: conversationId });
    if (socket.connected) {
      if (prev && prev !== conversationId) socket.emit('conversation:leave', prev);
      socket.emit('conversation:join', conversationId);
      get().markRead(conversationId);
    }
    if (!get().messages[conversationId] && !get().loadingMessages[conversationId]) {
      await get().loadMessages(conversationId);
    }
  },

  loadMessages: async (conversationId, before) => {
    const key = conversationId;
    if (get().loadingMessages[key]) return;
    set((s) => ({ loadingMessages: { ...s.loadingMessages, [key]: true } }));
    try {
      const query = new URLSearchParams({ conversationId });
      if (before) query.set('before', before);
      query.set('limit', '40');
      const { messages, hasMore } = await api.get(`/messages?${query}`);
      set((s) => {
        const existing = before ? s.messages[key] || [] : [];
        const incoming = messages.map(withMine);
        const merged = before ? [...incoming, ...existing] : incoming;
        return {
          messages: { ...s.messages, [key]: merged },
          hasMore: { ...s.hasMore, [key]: hasMore },
        };
      });
      get().markRead(conversationId);
    } catch {
    } finally {
      set((s) => ({ loadingMessages: { ...s.loadingMessages, [key]: false } }));
    }
  },

  loadMore: (conversationId) => {
    const msgs = get().messages[conversationId] || [];
    if (!get().hasMore[conversationId] || msgs.length === 0) return;
    get().loadMessages(conversationId, msgs[0].createdAt);
  },

  sendMessage: async (conversationId, payload) => {
    const { message } = await api.post('/messages', { conversationId, ...payload });
    const msg = withMine(message);
    set((s) => ({ messages: { ...s.messages, [conversationId]: upsertMessage(s.messages[conversationId] || [], msg) } }));
    return msg;
  },

  editMessage: async (conversationId, messageId, text) => {
    const { message } = await api.patch(`/messages/${messageId}`, { text });
    const msg = withMine(message);
    set((s) => ({
      messages: { ...s.messages, [conversationId]: (s.messages[conversationId] || []).map((m) => (m.id === messageId ? msg : m)) },
    }));
  },

  deleteMessage: async (conversationId, messageId) => {
    await api.del(`/messages/${messageId}`);
    set((s) => ({
      messages: {
        ...s.messages,
        [conversationId]: (s.messages[conversationId] || []).map((m) => (m.id === messageId ? { ...m, deleted: true, text: '', file: null } : m)),
      },
    }));
  },

  toggleReaction: async (conversationId, messageId, emoji) => {
    const { reactions } = await api.post(`/messages/${messageId}/reactions`, { emoji });
    set((s) => ({
      messages: {
        ...s.messages,
        [conversationId]: (s.messages[conversationId] || []).map((m) => (m.id === messageId ? { ...m, reactions } : m)),
      },
    }));
  },

  votePoll: async (conversationId, messageId, optionIndex) => {
    const { poll } = await api.post(`/messages/${messageId}/poll/vote`, { optionIndex });
    set((s) => ({
      messages: {
        ...s.messages,
        [conversationId]: (s.messages[conversationId] || []).map((m) =>
          m.id === messageId ? { ...m, poll: { question: poll.question, options: poll.options, votedFor: poll.votedFor } } : m
        ),
      },
    }));
    return poll;
  },

  markRead: async (conversationId) => {
    if (!conversationId) return;
    try {
      getSocket().emit('message:read', { conversationId });
      const { conversations } = get();
      const updated = conversations.map((c) => (c.id === conversationId ? { ...c, unreadCount: 0 } : c));
      set({ conversations: updated });
      get().computeUnread();
    } catch {}
  },

  setTyping: (conversationId, isTyping) => {
    getSocket().emit('typing', { conversationId, isTyping });
  },

  setRecording: (conversationId, isRecording) => {
    getSocket().emit('recording', { conversationId, isRecording });
  },

  deleteConversation: async (conversationId) => {
    await api.del(`/conversations/${conversationId}`);
    set((s) => {
      const messages = { ...s.messages };
      delete messages[conversationId];
      const hasMore = { ...s.hasMore };
      delete hasMore[conversationId];
      return {
        conversations: s.conversations.filter((c) => c.id !== conversationId),
        messages,
        hasMore,
        activeConversationId: s.activeConversationId === conversationId ? null : s.activeConversationId,
      };
    });
    get().computeUnread();
  },

  togglePin: async (conversationId) => {
    const { pinned } = await api.post(`/conversations/${conversationId}/pin`);
    set((s) => ({ conversations: sortConversations(s.conversations.map((c) => (c.id === conversationId ? { ...c, pinned } : c))) }));
  },

  toggleArchive: async (conversationId) => {
    const { archived } = await api.post(`/conversations/${conversationId}/archive`);
    set((s) => ({ conversations: s.conversations.map((c) => (c.id === conversationId ? { ...c, archived } : c)) }));
  },

  toggleStar: async (conversationId, messageId) => {
    const { starred } = await api.post(`/messages/${messageId}/star`);
    set((s) => ({
      messages: {
        ...s.messages,
        [conversationId]: (s.messages[conversationId] || []).map((m) => (m.id === messageId ? { ...m, starred } : m)),
      },
    }));
    return starred;
  },

  fetchStarred: async (conversationId) => {
    const { messages } = await api.post('/messages/starred', { conversationId });
    return messages.map(withMine);
  },

  forwardMessage: async (targetConversationId, messageId) => {
    const { message } = await api.post(`/messages/${messageId}/forward`, { conversationId: targetConversationId });
    const msg = withMine(message);
    set((s) => ({ messages: { ...s.messages, [targetConversationId]: upsertMessage(s.messages[targetConversationId] || [], msg) } }));
    get().fetchConversations();
    return msg;
  },

  fetchBlockStatus: async (userId) => {
    if (!userId) return null;
    try {
      const { relation } = await api.get(`/users/${userId}/block-status`);
      set((s) => ({ blocked: { ...s.blocked, [userId]: relation } }));
      return relation;
    } catch {
      return null;
    }
  },

  blockUser: async (userId) => {
    await api.post(`/users/${userId}/block`);
    set((s) => ({ blocked: { ...s.blocked, [userId]: 'blocked-me' } }));
  },

  unblockUser: async (userId) => {
    await api.del(`/users/${userId}/block`);
    set((s) => ({ blocked: { ...s.blocked, [userId]: null } }));
  },
}));
