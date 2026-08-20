import { create } from 'zustand';
import { api } from '../api';
import { getSocket } from '../socket';

let socketBound = false;

export const useWorkspaceStore = create((set, get) => ({
  workspaces: [],
  workspace: null,
  memberRole: null,
  counts: null,
  tasks: [],
  notes: [],
  events: [],
  files: [],
  activities: [],
  stats: null,
  loading: false,

  init: () => {
    if (socketBound) return;
    socketBound = true;
    const socket = getSocket();
    const handlers = [
      ['workspace:activity', (act) => {
        if (act.workspace && String(act.workspace) === String(get().workspace?.id)) {
          set((s) => ({ activities: [act, ...s.activities].slice(0, 60) }));
        }
      }],
      ['workspace:task', () => {
        const current = get().workspace?.id;
        if (!current) return;
        get().fetchTasks({ mine: get().taskScope === 'mine' }).catch(() => {});
      }],
      ['workspace:note', ({ type, note, noteId }) => {
        if (String(note?.workspace || get().workspace?.id) !== String(get().workspace?.id)) return;
        set((s) => {
          let notes;
          if (type === 'created') notes = [note, ...s.notes];
          else if (type === 'deleted') notes = s.notes.filter((n) => n._id !== noteId);
          else notes = s.notes.map((n) => (n._id === note._id ? note : n));
          return { notes };
        });
      }],
      ['workspace:event', ({ type, event, eventId }) => {
        if (String(event?.workspace || get().workspace?.id) !== String(get().workspace?.id)) return;
        set((s) => {
          let events;
          if (type === 'created') events = [...s.events, event];
          else if (type === 'deleted') events = s.events.filter((e) => e._id !== eventId);
          else events = s.events.map((e) => (e._id === event._id ? event : e));
          return { events };
        });
      }],
      ['workspace:file', ({ type, file, fileId }) => {
        if (String(file?.workspace || get().workspace?.id) !== String(get().workspace?.id)) return;
        set((s) => {
          let files;
          if (type === 'created') files = [file, ...s.files];
          else if (type === 'deleted') files = s.files.filter((f) => f._id !== fileId);
          else files = s.files.map((f) => (f._id === file._id ? file : f));
          return { files };
        });
      }],
      ['workspace:members', () => get().refreshWorkspace()],
      ['workspace:new', ({ workspaceId }) => {
        const exists = get().workspaces.some((w) => String(w.id) === String(workspaceId));
        if (!exists) get().fetchWorkspaces();
      }],
      ['workspace:left', ({ workspaceId }) => {
        set((s) => {
          const active = String(s.workspace?.id) === String(workspaceId);
          return {
            workspaces: s.workspaces.filter((w) => String(w.id) !== String(workspaceId)),
            ...(active ? { workspace: null, memberRole: null, counts: null } : {}),
          };
        });
      }],
      ['workspace:deleted', ({ workspaceId }) => {
        set((s) => {
          const active = String(s.workspace?.id) === String(workspaceId);
          return {
            workspaces: s.workspaces.filter((w) => String(w.id) !== String(workspaceId)),
            ...(active ? { workspace: null, memberRole: null, counts: null } : {}),
          };
        });
      }],
    ];
    handlers.forEach(([event, fn]) => socket.on(event, fn));
  },

  refreshWorkspace: async () => {
    const id = get().workspace?.id;
    if (!id) return;
    try {
      const { workspace, memberRole, counts } = await api.get(`/workspaces/${id}`);
      set({ workspace, memberRole, counts });
    } catch {}
  },

  fetchWorkspaces: async () => {
    const { workspaces } = await api.get('/workspaces');
    set({ workspaces });
  },

  createWorkspace: async (payload) => {
    const { workspace } = await api.post('/workspaces', payload);
    set((s) => ({ workspaces: [workspace, ...s.workspaces] }));
    return workspace;
  },

  fetchWorkspace: async (id) => {
    set({ loading: true });
    try {
      const data = await api.get(`/workspaces/${id}`);
      set({ workspace: data.workspace, memberRole: data.memberRole, counts: data.counts, loading: false });
      getSocket().emit('workspace:join', id);
      return data;
    } catch (err) {
      set({ loading: false });
      throw err;
    }
  },

  leaveWorkspace: () => {
    const id = get().workspace?.id;
    if (id) getSocket().emit('conversation:leave', `workspace:${id}`);
    set({ workspace: null, memberRole: null, counts: null, tasks: [], notes: [], events: [], files: [], activities: [], stats: null, taskDraft: null });
  },

  leaveWorkspaceMember: async () => {
    const id = get().workspace?.id;
    if (!id) return;
    await api.del(`/workspaces/${id}/leave`);
    get().leaveWorkspace();
    set((s) => ({ workspaces: s.workspaces.filter((w) => String(w.id) !== String(id)) }));
  },

  updateWorkspace: async (payload) => {
    const { workspace } = await api.patch(`/workspaces/${get().workspace.id}`, payload);
    set((s) => ({
      workspace: { ...s.workspace, ...workspace },
      workspaces: s.workspaces.map((w) => (w.id === workspace.id ? { ...w, ...workspace } : w)),
    }));
    return workspace;
  },

  deleteWorkspace: async () => {
    const id = get().workspace?.id;
    if (!id) return;
    await api.del(`/workspaces/${id}`);
    get().leaveWorkspace();
    set((s) => ({ workspaces: s.workspaces.filter((w) => String(w.id) !== String(id)) }));
  },

  // Members
  addMember: async (userId, role) => {
    const { workspace } = await api.post(`/workspaces/${get().workspace.id}/members`, { userId, role });
    set((s) => ({ workspace, workspaces: s.workspaces.map((w) => (w.id === workspace.id ? workspace : w)) }));
    return workspace;
  },
  removeMember: async (userId) => {
    await api.del(`/workspaces/${get().workspace.id}/members/${userId}`);
    get().refreshWorkspace();
  },
  changeRole: async (userId, role) => {
    await api.patch(`/workspaces/${get().workspace.id}/members/${userId}/role`, { role });
    get().refreshWorkspace();
  },

  // Tasks
  taskScope: 'all',
  setTaskScope: (scope) => set({ taskScope: scope }),
  fetchTasks: async ({ mine = false } = {}) => {
    const { tasks } = await api.get(`/workspaces/${get().workspace.id}/tasks${mine ? '?mine=1' : ''}`);
    set({ tasks });
  },
  createTask: async (payload) => {
    const { task } = await api.post(`/workspaces/${get().workspace.id}/tasks`, payload);
    await get().fetchTasks({ mine: get().taskScope === 'mine' });
    return task;
  },
  updateTask: async (taskId, payload) => {
    const { task } = await api.patch(`/workspaces/${get().workspace.id}/tasks/${taskId}`, payload);
    await get().fetchTasks({ mine: get().taskScope === 'mine' });
    return task;
  },
  deleteTask: async (taskId) => {
    await api.del(`/workspaces/${get().workspace.id}/tasks/${taskId}`);
    await get().fetchTasks({ mine: get().taskScope === 'mine' });
  },
  startTask: async (taskId) => {
    const { task } = await api.post(`/workspaces/${get().workspace.id}/tasks/${taskId}/start`);
    await get().fetchTasks({ mine: get().taskScope === 'mine' });
    return task;
  },
  submitTask: async (taskId, payload) => {
    const { task } = await api.post(`/workspaces/${get().workspace.id}/tasks/${taskId}/submit`, payload);
    await get().fetchTasks({ mine: get().taskScope === 'mine' });
    return task;
  },
  reviewTask: async (taskId, payload) => {
    const { task } = await api.post(`/workspaces/${get().workspace.id}/tasks/${taskId}/review`, payload);
    await get().fetchTasks({ mine: get().taskScope === 'mine' });
    return task;
  },
  commentTask: async (taskId, payload) => {
    const { task } = await api.post(`/workspaces/${get().workspace.id}/tasks/${taskId}/comments`, payload);
    await get().fetchTasks({ mine: get().taskScope === 'mine' });
    return task;
  },
  getTask: async (taskId) => {
    const { task } = await api.get(`/workspaces/${get().workspace.id}/tasks/${taskId}`);
    return task;
  },

  // Task draft (e.g. "create a task from a message" carries across navigation)
  taskDraft: null,
  setTaskDraft: (draft) => set({ taskDraft: draft }),
  takeTaskDraft: () => {
    const draft = get().taskDraft;
    set({ taskDraft: null });
    return draft;
  },

  // Notes
  fetchNotes: async () => {
    const { notes } = await api.get(`/workspaces/${get().workspace.id}/notes`);
    set({ notes });
  },
  createNote: async (payload) => {
    const { note } = await api.post(`/workspaces/${get().workspace.id}/notes`, payload);
    set((s) => ({ notes: [note, ...s.notes] }));
    return note;
  },
  updateNote: async (noteId, payload) => {
    const { note } = await api.patch(`/workspaces/${get().workspace.id}/notes/${noteId}`, payload);
    set((s) => ({ notes: s.notes.map((n) => (n._id === noteId ? note : n)) }));
    return note;
  },
  deleteNote: async (noteId) => {
    await api.del(`/workspaces/${get().workspace.id}/notes/${noteId}`);
    set((s) => ({ notes: s.notes.filter((n) => n._id !== noteId) }));
  },

  // Events
  fetchEvents: async () => {
    const { events } = await api.get(`/workspaces/${get().workspace.id}/events`);
    set({ events });
  },
  createEvent: async (payload) => {
    const { event } = await api.post(`/workspaces/${get().workspace.id}/events`, payload);
    set((s) => ({ events: [...s.events, event] }));
    return event;
  },
  updateEvent: async (eventId, payload) => {
    const { event } = await api.patch(`/workspaces/${get().workspace.id}/events/${eventId}`, payload);
    set((s) => ({ events: s.events.map((e) => (e._id === eventId ? event : e)) }));
    return event;
  },
  deleteEvent: async (eventId) => {
    await api.del(`/workspaces/${get().workspace.id}/events/${eventId}`);
    set((s) => ({ events: s.events.filter((e) => e._id !== eventId) }));
  },

  // Files
  fetchFiles: async () => {
    const { files } = await api.get(`/workspaces/${get().workspace.id}/files`);
    set({ files });
  },
  uploadFile: async (formData) => {
    const { file } = await api.upload(`/workspaces/${get().workspace.id}/files`, formData);
    set((s) => ({ files: [file, ...s.files] }));
    return file;
  },
  deleteFile: async (fileId) => {
    await api.del(`/workspaces/${get().workspace.id}/files/${fileId}`);
    set((s) => ({ files: s.files.filter((f) => f._id !== fileId) }));
  },

  // Activity & Stats
  fetchActivity: async () => {
    const { activities } = await api.get(`/workspaces/${get().workspace.id}/activity`);
    set({ activities });
  },
  fetchStats: async () => {
    const { stats } = await api.get(`/workspaces/${get().workspace.id}/stats`);
    set({ stats });
  },
}));
