'use client';

import { useState, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  MessageSquareText, Users, Briefcase, Phone, Bell, Bookmark, Settings,
  Search, Sun, Moon, LogOut, X, Pin, Archive, ChevronDown, Plus, SlidersHorizontal,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { useAuthStore } from '../../lib/stores/authStore';
import { useChatStore } from '../../lib/stores/chatStore';
import { useNotificationStore } from '../../lib/stores/notificationStore';
import Avatar from '../ui/Avatar';
import GroupAvatar from '../ui/GroupAvatar';
import PulseLogo from '../ui/PulseLogo';
import { cn, timeAgo } from '../../lib/utils';
import NewGroupModal from './NewGroupModal';
import GlobalSearchModal from './GlobalSearchModal';
import NotificationsModal from './NotificationsModal';

function ConversationItem({ conversation, active, onClick }) {
  const presence = useChatStore((s) => s.presence);
  const typing = useChatStore((s) => s.typing);
  const recording = useChatStore((s) => s.recording);
  const user = useAuthStore((s) => s.user);
  const isDM = conversation.type === 'dm';
  const other = isDM ? conversation.participants.find((p) => p.user.id !== user.id)?.user : null;
  const name = conversation.name || other?.name || 'Chat';
  const status = other ? presence[other.id]?.status || other.status : null;
  const lastMsg = conversation.lastMessage;
  const isMine = lastMsg?.sender && String(lastMsg.sender) === String(user.id);

  const typingUsers = Object.values(typing[conversation.id] || {});
  const isTyping = typingUsers.length > 0;
  const recordingUsers = Object.values(recording[conversation.id] || {});
  const isRecording = recordingUsers.length > 0;

  let preview;
  if (isRecording) {
    preview = '🎤 recording…';
  } else if (isTyping) {
    preview = '✏️ typing…';
  } else {
    preview = lastMsg
      ? `${isMine ? 'You: ' : ''}${lastMsg.type === 'image' ? '📷 Photo' : lastMsg.type === 'file' ? '📎 File' : lastMsg.type === 'voice' ? '🎤 Voice message' : lastMsg.type === 'poll' ? '📊 Poll' : lastMsg.text}`
      : conversation.type === 'workspace'
        ? 'Start the conversation'
        : 'No messages yet';
  }

  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors',
        active ? 'bg-accent-soft' : 'hover:bg-surface-3'
      )}
    >
      {isDM ? (
        <Avatar user={other || { name }} size={44} showStatus status={status} />
      ) : (
        <GroupAvatar conversation={conversation} size={44} />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5">
            {conversation.pinned && <Pin size={11} className="shrink-0 text-accent" />}
            <span className="truncate text-sm font-semibold">{name}</span>
          </span>
          {lastMsg?.at && <span className="shrink-0 text-[10px] text-muted">{timeAgo(lastMsg.at)}</span>}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={cn('truncate text-xs', isTyping ? 'font-medium text-accent' : 'text-muted')}>{preview}</span>
          {conversation.unreadCount > 0 && (
            <span className="chip shrink-0 bg-accent px-1.5 py-px text-[10px] font-semibold text-white">
              {conversation.unreadCount}
            </span>
          )}
        </div>
      </div>
    </button>
  );
}

export default function Sidebar({ onOpenConversation, open, setOpen }) {
  const router = useRouter();
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const conversations = useChatStore((s) => s.conversations);
  const activeConversationId = useChatStore((s) => s.activeConversationId);
  const unreadTotal = useChatStore((s) => s.unreadTotal);
  const notifUnread = useNotificationStore((s) => s.unread);
  const { theme, setTheme } = useTheme();

  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filtered, setFiltered] = useState(null);
  const [view, setView] = useState('all');
  const searchTimer = useRef(null);

  const close = () => setOpen(false);

  const inView = view === 'groups' ? conversations.filter((c) => c.type === 'group') : conversations;

  const onSearch = (value) => {
    setQuery(value);
    clearTimeout(searchTimer.current);
    if (!value.trim()) {
      setFiltered(null);
      return;
    }
    const q = value.toLowerCase();
    setFiltered(
      inView.filter((c) => {
        const nameMatch = (c.name || '').toLowerCase().includes(q);
        const memberMatch = c.participants.some((p) => p.user.name.toLowerCase().includes(q));
        const msgMatch = c.lastMessage?.text?.toLowerCase().includes(q);
        return nameMatch || memberMatch || msgMatch;
      })
    );
  };

  const pinned = inView.filter((c) => c.pinned);
  const archived = inView.filter((c) => c.archived);
  const regular = inView.filter((c) => !c.pinned && !c.archived);

  const toggleGroups = () => {
    setView((v) => (v === 'groups' ? 'all' : 'groups'));
    setQuery('');
    setFiltered(null);
  };

  const nav = [
    { label: 'Chats', icon: MessageSquareText, badge: unreadTotal, onClick: () => router.push('/chat'), active: pathname === '/chat' || pathname.startsWith('/chat/') },
    { label: 'Groups', icon: Users, badge: 0, onClick: toggleGroups, active: view === 'groups' },
    { label: 'Workspaces', icon: Briefcase, badge: 0, onClick: () => router.push('/workspaces'), active: pathname.startsWith('/workspace') },
    { label: 'Calls', icon: Phone, badge: 0, onClick: () => router.push('/calls'), active: pathname === '/calls' },
    { label: 'Notifications', icon: Bell, badge: notifUnread, onClick: () => { close(); setNotifOpen(true); }, active: false },
    { label: 'Saved Messages', icon: Bookmark, badge: 0, onClick: () => router.push('/chat/saved'), active: pathname === '/chat/saved' },
    { label: 'Settings', icon: Settings, onClick: () => router.push('/me'), active: pathname === '/me' },
  ];

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed left-3 top-3 z-30 rounded-xl border border-edge bg-surface/90 p-2 text-muted shadow-soft backdrop-blur lg:hidden"
          aria-label="Open menu"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </button>
      )}

      {open && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={close} />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-full max-w-[320px] flex-col border-r border-edge bg-surface transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center gap-2 px-4 pb-2 pt-4">
          <PulseLogo size="sm" />
          <button onClick={close} className="ml-auto rounded-lg p-2 text-muted transition hover:bg-surface-3 lg:hidden" aria-label="Close menu">
            <X size={16} />
          </button>
        </div>

        <div className="px-3 pb-2 pt-1">
          <button
            onClick={() => setSearchOpen(true)}
            className="flex w-full items-center gap-2.5 rounded-xl border border-edge bg-surface-2 px-3 py-2 text-sm text-muted transition hover:border-accent/50"
          >
            <Search size={15} />
            Search
            <kbd className="ml-auto rounded-md border border-edge bg-surface px-1.5 py-0.5 text-[10px]">⌘K</kbd>
          </button>
        </div>

        <nav className="grid grid-cols-7 gap-1 px-3 pb-3">
          {nav.map(({ label, icon: Icon, badge, onClick, active }) => (
            <button
              key={label}
              onClick={onClick}
              title={label}
              className={cn(
                'relative flex h-10 items-center justify-center rounded-xl transition-colors',
                active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-3 hover:text-main'
              )}
            >
              <Icon size={17} />
              {badge > 0 && (
                <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-accent px-0.5 text-[8px] font-bold text-white">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 border-t border-edge px-4 pb-2 pt-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold">{view === 'groups' ? 'Groups' : 'All Conversations'}</p>
            <p className="truncate text-[11px] text-muted">
              {view === 'groups' ? `${inView.length} groups` : `${conversations.length} conversations`}
              {view === 'groups' && (
                <button onClick={toggleGroups} className="ml-2 font-medium text-accent hover:underline">
                  Show all
                </button>
              )}
            </p>
          </div>
          <button
            onClick={() => setNewGroupOpen(true)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-edge bg-surface-2 text-muted transition hover:border-accent/50 hover:text-accent"
            title="New group"
          >
            <Plus size={15} />
          </button>
        </div>

        <div className="px-3 pb-3">
          <div className="relative">
            <input
              value={query}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search conversations…"
              className="input py-2 pl-8 text-sm"
            />
            <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2.5 pb-3">
          {filtered ? (
            <>
              <p className="px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Search results · {filtered.length}
              </p>
              {filtered.map((c) => (
                <ConversationItem key={c.id} conversation={c} active={activeConversationId === c.id} onClick={() => { onOpenConversation(c.id); close(); }} />
              ))}
              {filtered.length === 0 && (
                <div className="px-4 py-8 text-center text-sm text-muted">No conversations match your search.</div>
              )}
            </>
          ) : inView.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-12 text-center text-sm text-muted">
              <Users size={22} className="opacity-50" />
              <p>
                {view === 'groups' ? (
                  <>
                    No groups yet.
                    <br />
                    Create one with the + button or from a conversation.
                  </>
                ) : (
                  <>
                    No conversations yet.
                    <br />
                    Start chatting with a teammate or create a group.
                  </>
                )}
              </p>
            </div>
          ) : (
            <>
              {pinned.length > 0 && (
                <>
                  <p className="flex items-center gap-1 px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <Pin size={11} className="text-accent" /> Pinned · {pinned.length}
                  </p>
                  {pinned.map((c) => (
                    <ConversationItem key={c.id} conversation={c} active={activeConversationId === c.id} onClick={() => { onOpenConversation(c.id); close(); }} />
                  ))}
                </>
              )}

              {regular.length > 0 && (
                <>
                  <p className="flex items-center gap-1 px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    <SlidersHorizontal size={11} className="text-accent" /> Conversations · {regular.length}
                  </p>
                  {regular.map((c) => (
                    <ConversationItem key={c.id} conversation={c} active={activeConversationId === c.id} onClick={() => { onOpenConversation(c.id); close(); }} />
                  ))}
                </>
              )}

              {archived.length > 0 && (
                <>
                  <button
                    onClick={() => setArchivedOpen((o) => !o)}
                    className="mt-2 flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted transition hover:bg-surface-3"
                  >
                    <Archive size={11} />
                    Archived · {archived.length}
                    <ChevronDown size={12} className={cn('ml-auto transition-transform', archivedOpen && 'rotate-180')} />
                  </button>
                  {archivedOpen &&
                    archived.map((c) => (
                      <ConversationItem key={c.id} conversation={c} active={activeConversationId === c.id} onClick={() => { onOpenConversation(c.id); close(); }} />
                    ))}
                </>
              )}
            </>
          )}
        </div>

        <div className="border-t border-edge p-2.5">
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
            <div className="relative shrink-0">
              <Avatar user={user} size={34} />
              <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full bg-success ring-2 ring-surface" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user?.name}</p>
              <p className="truncate text-[11px] text-muted">{user?.username ? `@${user.username}` : 'Online'}</p>
            </div>
            <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="rounded-lg p-2 text-muted transition hover:bg-surface-3" title="Toggle theme">
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
            </button>
            <button onClick={() => router.push('/me')} className="rounded-lg p-2 text-muted transition hover:bg-surface-3" title="Settings">
              <Settings size={15} />
            </button>
            <button onClick={() => logout().then(() => router.push('/login'))} className="rounded-lg p-2 text-danger transition hover:bg-danger/10" title="Log out">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <NewGroupModal open={newGroupOpen} onClose={() => setNewGroupOpen(false)} />
      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <NotificationsModal open={notifOpen} onClose={() => setNotifOpen(false)} />
    </>
  );
}
