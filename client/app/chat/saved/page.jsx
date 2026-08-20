'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark, ArrowLeft, Loader2, FileText, PhoneCall, PhoneMissed, Image as ImageIcon } from 'lucide-react';
import { api } from '../../../lib/api';
import { fileURL, formatTime, timeAgo, cn } from '../../../lib/utils';
import { useAuthStore } from '../../../lib/stores/authStore';
import Avatar from '../../../components/ui/Avatar';

function StarPreview({ msg, onJump }) {
  const user = useAuthStore((s) => s.user);
  const isMine = msg.sender?.id === user?.id;

  let content;
  if (msg.type === 'call' && msg.call) {
    const missed = msg.call.status === 'missed';
    content = (
      <span className={cn('flex items-center gap-1.5', missed ? 'text-danger' : 'text-muted')}>
        {missed ? <PhoneMissed size={13} /> : <PhoneCall size={13} />}
        {msg.call.callType === 'video' ? 'Video call' : 'Voice call'}
      </span>
    );
  } else if (msg.type === 'image' && msg.file) {
    content = (
      <span className="flex items-center gap-1.5 text-muted">
        <ImageIcon size={13} /> Photo
      </span>
    );
  } else if (msg.type === 'file' && msg.file) {
    content = (
      <span className="flex items-center gap-1.5 text-muted">
        <FileText size={13} /> {msg.file.name}
      </span>
    );
  } else if (msg.type === 'voice' && msg.file) {
    content = (
      <span className="flex items-center gap-1.5 text-muted">🎤 Voice message</span>
    );
  } else {
    content = <span className="line-clamp-2 text-sm text-main">{msg.text}</span>;
  }

  return (
    <button
      onClick={() => onJump(msg)}
      className="flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-3"
    >
      <Avatar user={msg.sender} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold text-main">{msg.sender?.name || 'Unknown'}</span>
          {msg.conversation?.name && (
            <span className="truncate rounded-md bg-surface-3 px-1.5 py-0.5 text-[10px] font-medium text-muted">
              {msg.conversation.name}
            </span>
          )}
          <span className="ml-auto shrink-0 text-[10px] text-muted">{timeAgo(msg.createdAt)}</span>
        </div>
        <div className="mt-0.5">{content}</div>
      </div>
      <span className="mt-1 shrink-0 text-amber-400">★</span>
    </button>
  );
}

export default function SavedMessagesPage() {
  const router = useRouter();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/messages/starred/all')
      .then(({ messages }) => setMessages(messages || []))
      .catch(() => setMessages([]))
      .finally(() => setLoading(false));
  }, []);

  const onJump = (msg) => {
    if (msg.conversation?.id) {
      router.push(`/chat/${msg.conversation.id}?m=${msg.id}`);
    }
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-edge px-4 py-3">
        <button onClick={() => router.push('/chat')} className="rounded-lg p-1.5 text-muted transition hover:bg-surface-3 hover:text-main">
          <ArrowLeft size={17} />
        </button>
        <Bookmark size={17} className="text-amber-400" />
        <h1 className="text-sm font-semibold">Saved Messages</h1>
        {messages.length > 0 && (
          <span className="ml-auto rounded-full bg-surface-3 px-2 py-0.5 text-[11px] font-medium text-muted">{messages.length}</span>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={20} className="animate-spin text-muted" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-3">
              <Bookmark size={22} className="text-muted" />
            </div>
            <p className="text-sm font-medium text-main">No saved messages yet</p>
            <p className="max-w-xs text-xs text-muted">Star messages in any chat to save them here for quick access.</p>
          </div>
        ) : (
          <div className="space-y-0.5 p-2">
            {messages.map((msg) => (
              <StarPreview key={msg.id} msg={msg} onJump={onJump} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
