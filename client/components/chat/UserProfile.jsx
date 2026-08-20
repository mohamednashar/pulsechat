'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, MessageSquareText, AtSign, CalendarDays, Mail } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Button from '../ui/Button';
import { Spinner } from '../ui/Button';
import { useAuthStore } from '../../lib/stores/authStore';
import { useChatStore } from '../../lib/stores/chatStore';
import { api } from '../../lib/api';
import { toast } from '../ui/Toast';
import { cn, formatLastSeen, formatDate } from '../../lib/utils';

export default function UserProfile({ userId, initial, onClose }) {
  const router = useRouter();
  const me = useAuthStore((s) => s.user);
  const startDM = useChatStore((s) => s.startDM);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const presence = useChatStore((s) => s.presence);
  const [profile, setProfile] = useState(initial || null);
  const [loading, setLoading] = useState(!initial || initial?.username === undefined);
  const [messaging, setMessaging] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .get(`/users/${userId}`)
      .then(({ user }) => {
        if (alive) {
          setProfile(user);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  if (!me) return null;

  const isSelf = String(profile?.id) === String(me.id);
  const status = presence[userId]?.status || profile?.status;
  const lastSeen = presence[userId]?.lastSeen || profile?.lastSeen;

  const message = async () => {
    setMessaging(true);
    try {
      const conversation = await startDM(profile.id);
      if (activeConversationId === conversation.id) {
        onClose();
        return;
      }
      router.push(`/chat/${conversation.id}`);
    } catch (err) {
      toast.error(err.message || 'Could not start a chat');
      setMessaging(false);
    }
  };

  return (
    <div className="absolute inset-y-0 right-0 z-30 flex w-full max-w-sm flex-col border-l border-edge bg-surface shadow-2xl animate-slide-in">
      <div className="flex items-center justify-between border-b border-edge px-4 py-3">
        <h3 className="text-sm font-semibold">Profile</h3>
        <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-surface-3"><X size={16} /></button>
      </div>

      <div className="flex-1 overflow-y-auto p-5">
        {loading ? (
          <div className="flex justify-center py-12"><Spinner className="h-6 w-6 text-accent" /></div>
        ) : (
          <div className="animate-fade-in">
            <div className="flex flex-col items-center text-center">
              <Avatar user={profile} size={96} showStatus={!isSelf} status={status} />
              <h2 className="mt-3 text-xl font-bold">{profile?.name}</h2>
              {profile?.username && (
                <p className="mt-0.5 flex items-center gap-1 text-sm font-medium text-accent">
                  <AtSign size={13} /> {profile.username}
                </p>
              )}
              {isSelf && <span className="mt-2 chip bg-accent-soft text-accent">This is you</span>}
            </div>

            <div className="mt-5 space-y-2.5">
              <div className="flex items-center gap-3 rounded-xl border border-edge bg-surface-2 px-3.5 py-2.5">
                <span className={cn('h-2 w-2 shrink-0 rounded-full', status === 'online' ? 'bg-success' : 'bg-muted')} />
                <span className="text-sm">{formatLastSeen(lastSeen, status)}</span>
              </div>
              {profile?.email && (
                <div className="flex items-center gap-3 rounded-xl border border-edge bg-surface-2 px-3.5 py-2.5 text-sm">
                  <Mail size={15} className="shrink-0 text-muted" />
                  <span className="truncate">{profile.email}</span>
                </div>
              )}
              {profile?.createdAt && (
                <div className="flex items-center gap-3 rounded-xl border border-edge bg-surface-2 px-3.5 py-2.5 text-sm">
                  <CalendarDays size={15} className="shrink-0 text-muted" />
                  Joined {formatDate(profile.createdAt)}
                </div>
              )}
              {profile?.bio && (
                <div className="rounded-xl border border-edge bg-surface-2 px-3.5 py-2.5 text-sm">
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">About</p>
                  <p className="whitespace-pre-wrap break-words leading-relaxed">{profile.bio}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {!isSelf && (
        <div className="border-t border-edge p-3">
          <Button className="w-full" size="sm" loading={messaging} onClick={message}>
            <MessageSquareText size={14} /> Message
          </Button>
        </div>
      )}
    </div>
  );
}
