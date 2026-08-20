export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] || '';
  const last = parts[1]?.[0] || '';
  return (first + last).toUpperCase() || '?';
}

const AVATAR_COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6'];

export function avatarColor(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 997;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function timeAgo(date) {
  if (!date) return '';
  const diff = Date.now() - new Date(date).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return 'now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return formatDate(date);
}

export function formatDate(date) {
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatTime(date) {
  return new Date(date).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

export function formatLastSeen(lastSeen, status) {
  if (status === 'online') return 'Online';
  if (!lastSeen) return 'Offline';
  const d = new Date(lastSeen);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return `Last seen today at ${formatTime(d)}`;
  return `Last seen ${formatDate(d)} at ${formatTime(d)}`;
}

export function formatDateTime(date) {
  if (!date) return '';
  return new Date(date).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function dayDivider(date) {
  const d = new Date(date);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function formatBytes(bytes = 0) {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function fileURL(id, download = false) {
  if (!id) return '';
  return `${API_URL}/files/${id}${download ? '?download=1' : ''}`;
}

export function callSummary(call) {
  if (!call) return '';
  const kind = call.callType === 'video' ? 'video' : 'voice';
  if (call.status === 'missed') return `Missed ${kind} call`;
  if (call.status === 'declined') return `${kind === 'video' ? 'Video' : 'Voice'} call declined`;
  const dur = Math.max(0, Math.floor(call.duration || 0));
  const m = Math.floor(dur / 60);
  const s = dur % 60;
  return `${kind === 'video' ? 'Video' : 'Voice'} call · ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max);
}

export function cn(...classes) {
  return classes.filter(Boolean).join(' ');
}
