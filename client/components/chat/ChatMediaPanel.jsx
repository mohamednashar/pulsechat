'use client';

import { useState, useEffect } from 'react';
import { X, FileText, Download, Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { fileURL, formatBytes, formatTime, cn } from '../../lib/utils';

export default function ChatMediaPanel({ conversationId, conversationName, onClose, onOpenImage, onFocusMessage }) {
  const [tab, setTab] = useState('media');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!conversationId) return;
    setLoading(true);
    const types = tab === 'media' ? 'image' : 'file,voice';
    api.get(`/messages?conversationId=${conversationId}&type=${types}&limit=100`)
      .then(({ messages }) => setMessages(messages || []))
      .catch(() => setMessages([]))
      .finally(() => setLoading(false));
  }, [conversationId, tab]);

  return (
    <div className="flex h-full w-full max-w-[390px] shrink-0 flex-col border-l border-edge bg-surface animate-slide-in sm:w-[390px]">
      <div className="flex items-center justify-between border-b border-edge px-4 py-3">
        <h3 className="text-sm font-semibold">Media & files</h3>
        <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-surface-3"><X size={16} /></button>
      </div>

      <div className="flex border-b border-edge">
        {['media', 'files'].map((t) => (
          <button
            key={t}
            onClick={() => { setTab(t); setMessages([]); }}
            className={cn(
              'flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider transition',
              tab === t ? 'border-b-2 border-accent text-accent' : 'text-muted hover:text-main'
            )}
          >
            {t === 'media' ? 'Media' : 'Files'}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={20} className="animate-spin text-muted" />
          </div>
        ) : messages.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm text-muted">No {tab === 'media' ? 'images' : 'files'} shared yet.</p>
          </div>
        ) : tab === 'media' ? (
          <div className="grid grid-cols-3 gap-1.5">
            {messages.filter((m) => m.file).map((m) => (
              <button
                key={m.id}
                onClick={() => onOpenImage?.(m.file)}
                className="group relative aspect-square overflow-hidden rounded-xl bg-surface-2 transition hover:ring-2 hover:ring-accent"
              >
                <img
                  src={fileURL(m.file.id)}
                  alt={m.file.name}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-black/0 transition group-hover:bg-black/20" />
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {messages.filter((m) => m.file).map((m) => (
              <a
                key={m.id}
                href={fileURL(m.file.id, true)}
                download
                className="flex items-center gap-3 rounded-xl border border-edge bg-surface-2 px-3 py-2.5 transition hover:bg-surface-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  {m.type === 'voice' ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
                  ) : (
                    <FileText size={18} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-main">{m.file.name}</p>
                  <p className="text-xs text-muted">
                    {formatBytes(m.file.size)} · {formatTime(m.createdAt)}
                    {m.sender && ` · ${m.sender.name}`}
                  </p>
                </div>
                <Download size={16} className="shrink-0 text-muted" />
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
