'use client';

import { Bell, CheckCheck, Check, MessageSquareText, Briefcase, CalendarDays, ClipboardList, Users } from 'lucide-react';
import Modal from '../ui/Modal';
import { useNotificationStore } from '../../lib/stores/notificationStore';
import { useChatStore } from '../../lib/stores/chatStore';
import { useRouter } from 'next/navigation';
import { cn, timeAgo } from '../../lib/utils';

const ICONS = {
  message: MessageSquareText,
  mention: MessageSquareText,
  reaction: MessageSquareText,
  task: ClipboardList,
  system: Users,
  event: CalendarDays,
};

export default function NotificationsModal({ open, onClose }) {
  const router = useRouter();
  const notifications = useNotificationStore((s) => s.notifications);
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);
  const setFocusMessageId = useChatStore((s) => s.setFocusMessageId);

  const go = (n) => {
    markRead(n.id || n._id);
    onClose();
    if (!n.link) return;
    const queryIndex = n.link.indexOf('?');
    const query = queryIndex >= 0 ? n.link.slice(queryIndex + 1) : '';
    const params = new URLSearchParams(query);
    if (params.get('m')) setFocusMessageId(params.get('m'));
    router.push(n.link);
  };

  return (
    <Modal open={open} onClose={onClose} title="Notifications" size="md">
      <div className="-mx-5 -mt-4 mb-1 flex justify-end px-5">
        <button onClick={markAllRead} className="px-0 py-0 text-xs font-semibold text-accent hover:underline">
          Mark all as read
        </button>
      </div>
      <div className="max-h-[55vh] space-y-1 overflow-y-auto">
        {notifications.length === 0 && (
          <p className="py-10 text-center text-sm text-muted">No notifications yet.</p>
        )}
        {notifications.map((n) => {
          const Icon = ICONS[n.type] || Bell;
          return (
            <button
              key={n.id || n._id}
              onClick={() => go(n)}
              className={cn(
                'flex w-full items-start gap-3 rounded-xl px-3 py-3 text-left transition hover:bg-surface-2',
                !n.read && 'bg-accent-soft'
              )}
            >
              <div className={cn('mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', n.read ? 'bg-surface-3 text-muted' : 'bg-accent text-white')}>
                <Icon size={16} />
              </div>
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm', n.read ? 'text-main' : 'font-semibold')}>{n.title}</p>
                {n.body && <p className="mt-0.5 line-clamp-2 text-xs text-muted">{n.body}</p>}
                <p className="mt-1 text-[10px] text-muted">{timeAgo(n.createdAt)}</p>
              </div>
              {n.read ? <CheckCheck size={14} className="mt-1 text-muted" /> : <Check size={14} className="mt-1 text-accent" />}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
