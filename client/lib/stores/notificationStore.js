import { create } from 'zustand';
import { api } from '../api';
import { getSocket } from '../socket';

let bound = false;

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  unread: 0,

  init: () => {
    if (bound) return;
    bound = true;
    getSocket().on('notification:new', (notif) => {
      set((s) => ({ notifications: [{ ...notif, id: notif.id || notif._id }, ...s.notifications], unread: s.unread + 1 }));
    });
  },

  fetch: async () => {
    const { notifications } = await api.get('/notifications');
    set({ notifications: notifications.map((n) => ({ ...n, id: n.id || n._id })) });
    get().refreshUnread();
  },

  refreshUnread: async () => {
    const { count } = await api.get('/notifications/unread');
    set({ unread: count });
  },

  markRead: async (id) => {
    if (!id) return;
    await api.post(`/notifications/${id}/read`);
    set((s) => ({
      notifications: s.notifications.map((n) => ((n.id || n._id) === id ? { ...n, read: true } : n)),
      unread: Math.max(0, s.unread - 1),
    }));
  },

  markAllRead: async () => {
    await api.post('/notifications/read-all');
    set((s) => ({ notifications: s.notifications.map((n) => ({ ...n, read: true })), unread: 0 }));
  },
}));
