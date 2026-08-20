'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Phone, PhoneIncoming, PhoneOutgoing, PhoneMissed, Video, ChevronRight } from 'lucide-react';
import Avatar from '../../components/ui/Avatar';
import GroupAvatar from '../../components/ui/GroupAvatar';
import { api } from '../../lib/api';
import { cn, timeAgo, callSummary } from '../../lib/utils';
import { useAuthStore } from '../../lib/stores/authStore';

function CallRow({ call, onClick }) {
  const me = useAuthStore((s) => s.user);
  const isOutgoing = String(call.sender?.id) === String(me?.id);
  const missed = call.call?.status === 'missed';
  const declined = call.call?.status === 'declined';
  const isVideo = call.call?.callType === 'video';

  let Icon = PhoneIncoming;
  let iconColor = 'text-success';
  if (missed) {
    Icon = PhoneMissed;
    iconColor = 'text-danger';
  } else if (declined) {
    Icon = isOutgoing ? PhoneMissed : PhoneMissed;
    iconColor = 'text-muted';
  } else if (isOutgoing) {
    Icon = PhoneOutgoing;
    iconColor = 'text-success';
  }

  const isDM = call.conversationType === 'dm';
  const displayUser = isDM ? call.peer : null;

  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:bg-surface-3"
    >
      <span className="relative shrink-0">
        {isDM ? (
          <Avatar user={displayUser} size={44} />
        ) : (
          <GroupAvatar conversation={{ type: call.conversationType, name: call.conversationName }} size={44} />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold">{call.conversationName}</span>
          {call.call?.callType === 'video' && <Video size={12} className="shrink-0 text-muted" />}
        </div>
        <div className="flex items-center gap-1.5">
          <Icon size={13} className={cn('shrink-0', iconColor)} />
          <span className={cn('truncate text-xs', missed ? 'font-medium text-danger' : 'text-muted')}>
            {callSummary(call.call)}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span className="text-[11px] text-muted">{timeAgo(call.createdAt)}</span>
        <ChevronRight size={14} className="text-muted transition-transform group-hover:translate-x-0.5" />
      </div>
    </button>
  );
}

export default function CallsPage() {
  const router = useRouter();
  const [calls, setCalls] = useState(null);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState('all');

  const load = useCallback(async () => {
    try {
      const data = await api.get('/messages/calls?limit=100');
      setCalls(data.calls || []);
      setError(false);
    } catch {
      setError(true);
      setCalls([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = filter === 'missed' ? (calls || []).filter((c) => c.call?.status === 'missed') : calls || [];

  return (
    <div className="flex h-full flex-col">
      <header className="border-b border-edge px-6 py-4">
        <h1 className="text-lg font-bold">Calls</h1>
        <p className="text-sm text-muted">Your voice and video call history</p>
      </header>

      <div className="flex gap-2 px-6 py-3">
        {[
          { key: 'all', label: 'All' },
          { key: 'missed', label: 'Missed' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setFilter(t.key)}
            className={cn(
              'rounded-full px-4 py-1.5 text-sm font-medium transition',
              filter === t.key ? 'bg-accent text-white' : 'bg-surface-2 text-muted hover:text-main'
            )}
          >
            {t.label}
            {t.key === 'missed' && (calls || []).filter((c) => c.call?.status === 'missed').length > 0 && (
              <span className="ml-1.5 rounded-full bg-danger px-1.5 text-[10px] font-bold text-white">
                {(calls || []).filter((c) => c.call?.status === 'missed').length}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-4">
        {error ? (
          <div className="flex h-full items-center justify-center text-sm text-muted">Could not load call history.</div>
        ) : calls === null ? (
          <div className="flex h-full items-center justify-center text-sm text-muted">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-surface-2 text-muted">
              <Phone size={26} />
            </span>
            <p className="text-sm font-medium">No {filter === 'missed' ? 'missed' : ''} calls yet</p>
            <p className="max-w-xs text-xs text-muted">
              Your voice and video calls will show up here. Make a call from any conversation.
            </p>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-0.5">
            {filtered.map((c) => (
              <CallRow key={c.id} call={c} onClick={() => router.push(`/chat/${c.conversationId}`)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
