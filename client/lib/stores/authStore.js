import { create } from 'zustand';
import { api, setAuthToken } from '../api';
import { connectSocket, getSocket, disconnectSocket } from '../socket';

export const useAuthStore = create((set, get) => ({
  user: null,
  loading: true,
  setUser: (user) => set({ user }),
  setLoading: (loading) => set({ loading }),
  bootstrap: async () => {
    try {
      const { user } = await api.get('/auth/me');
      set({ user, loading: false });
      connectSocket();
      getSocket().connect();
      return user;
    } catch {
      setAuthToken(null);
      set({ user: null, loading: false });
      return null;
    }
  },
  login: async (email, password) => {
    const { user, token } = await api.post('/auth/login', { email, password });
    if (token) setAuthToken(token);
    set({ user });
    connectSocket();
    getSocket().connect();
    return user;
  },
  register: async (name, username, email, password) => {
    const { user, token } = await api.post('/auth/register', { name, username, email, password });
    if (token) setAuthToken(token);
    set({ user });
    connectSocket();
    getSocket().connect();
    return user;
  },
  updateProfile: async (data) => {
    const { user } = await api.put('/users/me', data);
    set({ user });
    return user;
  },
  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch {}
    setAuthToken(null);
    disconnectSocket();
    set({ user: null });
  },
}));
