'use client';

import { useEffect, useMemo, useState } from 'react';
import { Forward, Search, X } from 'lucide-react';
import Modal from '../ui/Modal';
import { useChatStore } from '../../lib/stores/chatStore';
import Avatar from '../ui/Avatar';
import { cn } from '../../lib/utils';

export default function ForwardModal({ message, onClose, open = true }) {
  const conversations = useChatStore((s) => s.conversations);
  const forwardMessage = useChatStore((s) => s.forwardMessage);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const targets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations
      .filter((c) => !c.archived)
      .filter((c) => !q || (c.name || c.peerName || '').toLowerCase().includes(q))
      .slice(0, 30);
  }, [conversations, query]);

  const handleForward = async (conv) => {
    if (busyId) return;
    setBusyId(conv.id);
    setError(null);
    try {
      await forwardMessage(conv.id, message.id);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to forward message');
      setBusyId(null);
    }
  };

  return (
    <Modal open={open} title="Forward message" onClose={onClose}>
      <div className="flex flex-col">
        <div className="px-4 pb-2 pt-1">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats…"
              className="w-full rounded-xl border border-edge bg-surface-2 py-2 pl-9 pr-3 text-sm text-main placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/25"
            />
          </div>
        </div>
        <div className="max-h-[55vh] overflow-y-auto px-2 py-1">
          {targets.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted">
              {query ? 'No chats match your search' : 'No chats available'}
            </p>
          ) : (
            <div className="space-y-0.5">
              {targets.map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleForward(c)}
                  disabled={!!busyId}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-surface-2 disabled:opacity-60"
                >
                  <Avatar user={{ name: c.name || c.peerName || '?' }} size={38} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-main">{c.name || c.peerName || 'Chat'}</p>
                    <p className="truncate text-xs text-muted">{c.name ? `${c.peerName || ''}` : c.membersLabel || ''}</p>
                  </div>
                  <Forward size={16} className={cn('shrink-0', busyId === c.id ? 'animate-pulse text-accent' : 'text-muted')} />
                </button>
              ))}
            </div>
          )}
        </div>
        {error && <p className="px-4 pb-2 text-xs text-danger">{error}</p>}
        <div className="flex justify-end border-t border-edge px-4 py-3">
          <button onClick={onClose} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-2">
            <X size={14} />
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}
