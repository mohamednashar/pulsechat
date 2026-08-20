'use client';

import { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import Modal from '../ui/Modal';
import { useChatStore } from '../../lib/stores/chatStore';
import { cn, timeAgo, callSummary } from '../../lib/utils';
import { getSocket } from '../../lib/socket';
import VoicePlayer from './VoicePlayer';

export default function StarredMessagesModal({ conversationId, onClose, onFocusMessage, open = true }) {
  const fetchStarred = useChatStore((s) => s.fetchStarred);
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchStarred(conversationId)
      .then((list) => {
        if (alive) setMessages(list);
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [conversationId, fetchStarred]);

  const renderPreview = (m) => {
    const mine = m.mine;
    const senderName = m.sender?.name || 'Unknown';
    let body;
    if (m.type === 'voice') body = <VoicePlayer file={m.file} light />;
    else if (m.type === 'image') body = <span className="text-muted">📷 Photo</span>;
    else if (m.type === 'file') body = <span className="truncate text-muted">📎 {m.file?.originalName || m.file?.filename || 'File'}</span>;
    else if (m.type === 'call') body = <span className="text-muted">{callSummary(m.call)}</span>;
    else body = <p className="line-clamp-2 break-words">{m.text}</p>;
    return (
      <button
        onClick={() => {
          onFocusMessage(m.id);
          onClose();
        }}
        className="group flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-surface-2"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/10 text-sm font-semibold text-accent">
          {senderName[0]?.toUpperCase() || '?'}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-main">{senderName}</span>
            <span className="shrink-0 text-[10px] text-muted">{timeAgo(m.createdAt)}</span>
          </div>
          <div className={cn('mt-0.5 text-sm', mine && 'text-accent')}>{body}</div>
        </div>
        <Star size={14} className="mt-2 shrink-0 fill-amber-400 text-amber-400" />
      </button>
    );
  };

  return (
    <Modal open={open} title="Starred Messages" onClose={onClose}>
      <div className="flex flex-col">
        <button
          onClick={() => {
            const s = getSocket();
            if (s) s.emit('conversation:join', conversationId);
            onClose();
          }}
          className="mx-4 mt-2 flex items-center gap-2 rounded-xl bg-accent/10 px-3 py-2 text-sm font-medium text-accent transition hover:bg-accent/20"
        >
          <Star size={15} className="fill-current" />
          Jump to chat
        </button>
        <div className="max-h-[60vh] overflow-y-auto p-3">
          {loading ? (
            <p className="px-3 py-8 text-center text-sm text-muted">Loading…</p>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-3 py-10 text-center">
              <Star size={28} className="text-muted/50" />
              <p className="text-sm text-muted">No starred messages yet</p>
              <p className="text-xs text-muted/60">Star messages to pin them here</p>
            </div>
          ) : (
            <div className="space-y-0.5">{messages.map((m) => <div key={m.id}>{renderPreview(m)}</div>)}</div>
          )}
        </div>
        <div className="flex justify-end border-t border-edge px-4 py-3">
          <button onClick={onClose} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition hover:bg-surface-2">
            <X size={14} />
            Close
          </button>
        </div>
      </div>
    </Modal>
  );
}
