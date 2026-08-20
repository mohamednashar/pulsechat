'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, MessageSquareText, Users, Loader2 } from 'lucide-react';
import Modal from '../ui/Modal';
import Avatar from '../ui/Avatar';
import { Input } from '../ui/Input';
import { useChatStore } from '../../lib/stores/chatStore';
import { api } from '../../lib/api';
import { cn, timeAgo } from '../../lib/utils';

export default function GlobalSearchModal({ open, onClose }) {
  const router = useRouter();
  const setActive = useChatStore((s) => s.setActive);
  const setFocusMessageId = useChatStore((s) => s.setFocusMessageId);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all');
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery(''); setUsers([]); setMessages([]); setTab('all');
  }, [open]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setUsers([]); setMessages([]);
      return;
    }
    setLoading(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const data = await api.get(`/search?q=${encodeURIComponent(query)}&type=${tab}`);
        setUsers(data.users || []);
        setMessages(data.messages || []);
      } catch {
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer.current);
  }, [query, tab, open]);

  const openUser = async (userId) => {
    try {
      const id = String(userId || '');
      if (!id) throw new Error('missing userId');
      const { conversation } = await api.post('/conversations/dm', { userId: id });
      onClose();
      router.push(`/chat/${conversation.id}`);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('create DM failed', err);
    }
  };

  const openMessage = async (message) => {
    setFocusMessageId(message.id);
    onClose();
    await setActive(message.conversationId);
    router.push(`/chat/${message.conversationId}`);
  };

  return (
    <Modal open={open} onClose={onClose} title="Global search" size="lg">
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <Input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search users and messages across PulseChat..."
          className="pl-10"
        />
      </div>

      <div className="mt-3 flex gap-1.5">
        {['all', 'users', 'messages'].map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'chip px-3 py-1.5 text-xs transition',
              tab === t ? 'bg-accent text-white' : 'bg-surface-3 text-muted hover:text-main'
            )}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      <div className="mt-3 max-h-[50vh] space-y-3 overflow-y-auto">
        {loading && (
          <div className="flex justify-center py-6">
            <Loader2 size={20} className="animate-spin text-muted" />
          </div>
        )}

        {!loading && (tab === 'all' || tab === 'users') && users.length > 0 && (
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <Users size={12} /> People
            </p>
            <div className="space-y-1">
              {users.map((u) => (
                <button
                  key={u._id || u.id}
                  onClick={() => openUser(u._id || u.id)}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-surface-2"
                >
                  <Avatar user={u} size={34} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{u.name}</p>
                    <p className="truncate text-xs text-muted">{u.username ? `@${u.username}` : u.email}</p>
                  </div>
                  {u.status === 'online' && <span className="chip ml-auto bg-success/15 text-success">Online</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {!loading && (tab === 'all' || tab === 'messages') && messages.length > 0 && (
          <div>
            <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <MessageSquareText size={12} /> Messages
            </p>
            <div className="space-y-1">
              {messages.map((m) => (
                <button
                  key={m.id}
                  onClick={() => openMessage(m)}
                  className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-surface-2"
                >
                  <Avatar user={m.sender} size={34} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{m.sender.name}</span>
                      <span className="text-[10px] text-muted">{timeAgo(m.createdAt)}</span>
                    </div>
                    <p className="line-clamp-2 text-sm text-muted">{m.text}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {!loading && query.trim() && users.length === 0 && messages.length === 0 && (
          <p className="py-8 text-center text-sm text-muted">No results for “{query}”.</p>
        )}
        {!loading && !query.trim() && (
          <p className="py-8 text-center text-sm text-muted">Type to search people and messages across your chats.</p>
        )}
      </div>
    </Modal>
  );
}
