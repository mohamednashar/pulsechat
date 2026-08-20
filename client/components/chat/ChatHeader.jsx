'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MoreVertical, Users, Info, LogOut, Search, Ban, ShieldCheck, Trash2, UserRound, Star, Pin, Archive, Phone, Video, Paperclip } from 'lucide-react';
import Avatar from '../ui/Avatar';
import GroupAvatar from '../ui/GroupAvatar';
import Menu, { MenuItem, MenuSeparator } from '../ui/Menu';
import { useAuthStore } from '../../lib/stores/authStore';
import { useChatStore } from '../../lib/stores/chatStore';
import { useCallStore } from '../../lib/stores/callStore';
import { api } from '../../lib/api';
import { toast } from '../ui/Toast';
import { cn, formatLastSeen } from '../../lib/utils';
import { Spinner } from '../ui/Button';
import GlobalSearchModal from './GlobalSearchModal';
import StarredMessagesModal from './StarredMessagesModal';
import ConfirmDialog from '../ui/ConfirmDialog';

export default function ChatHeader({ conversation, onOpenInfo, onOpenUser, onOpenMedia, typingUsers, recordingUsers, onFocusMessage, variant = 'default' }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const presence = useChatStore((s) => s.presence);
  const blocked = useChatStore((s) => s.blocked);
  const fetchConversations = useChatStore((s) => s.fetchConversations);
  const fetchBlockStatus = useChatStore((s) => s.fetchBlockStatus);
  const blockUser = useChatStore((s) => s.blockUser);
  const unblockUser = useChatStore((s) => s.unblockUser);
  const deleteConversation = useChatStore((s) => s.deleteConversation);
  const togglePin = useChatStore((s) => s.togglePin);
  const toggleArchive = useChatStore((s) => s.toggleArchive);
  const startCall = useCallStore((s) => s.startCall);
  const activeCall = useCallStore((s) => s.call);
  const [searchOpen, setSearchOpen] = useState(false);
  const [starredOpen, setStarredOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (conversation?.type === 'dm') {
      const other = conversation.participants.find((p) => p.user.id !== user?.id)?.user;
      if (other) fetchBlockStatus(other.id);
    }
  }, [conversation?.id, conversation?.type, user?.id, conversation?.participants, fetchBlockStatus]);

  if (!conversation) return null;
  const isDM = conversation.type === 'dm';
  const isWorkspace = variant === 'workspace' || conversation.type === 'workspace';
  const other = isDM ? conversation.participants.find((p) => p.user.id !== user.id)?.user : null;
  const name = isDM ? other?.name : conversation.name;
  const avatarUser = isDM ? other : null;

  const status = other ? presence[other.id]?.status || other.status : null;
  const lastSeen = other ? presence[other.id]?.lastSeen || other.lastSeen : null;
  const relation = other ? blocked[other.id] : null;

  const me = conversation.participants.find((p) => p.user.id === user.id);
  const isAdmin = me?.role === 'admin' || String(conversation.createdBy) === String(user.id);

  const subtitle = recordingUsers?.length
    ? `recording…`
    : typingUsers?.length
      ? `typing…`
      : isDM
        ? formatLastSeen(lastSeen, status)
        : `${conversation.participants.length} members${isWorkspace ? ' · workspace channel' : ''}`;

  const leave = async () => {
    setLeaving(true);
    try {
      await api.del(`/conversations/${conversation.id}/leave`);
      await fetchConversations();
      router.push('/chat');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLeaving(false);
    }
  };

  const toggleBlock = async () => {
    setBusy(true);
    try {
      if (relation === 'blocked-me') {
        await unblockUser(other.id);
        toast.success(`You unblocked ${other.name}`);
      } else {
        await blockUser(other.id);
        toast.success(`You blocked ${other.name}`);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeChat = () => setConfirmDelete(true);

  const onTogglePin = async () => {
    setBusy(true);
    try {
      await togglePin(conversation.id);
      toast.success(conversation.pinned ? 'Conversation unpinned' : 'Conversation pinned');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const onToggleArchive = async () => {
    setBusy(true);
    try {
      await toggleArchive(conversation.id);
      toast.success(conversation.archived ? 'Conversation unarchived' : 'Conversation archived');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmRemoveChat = async () => {
    setDeleting(true);
    try {
      await deleteConversation(conversation.id);
      setConfirmDelete(false);
      router.push('/chat');
    } catch (err) {
      setConfirmDelete(false);
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex h-16 shrink-0 items-center gap-3 border-b border-edge bg-surface px-4">
      <button
        onClick={() => (isDM ? onOpenUser?.(other) : onOpenInfo())}
        className="flex min-w-0 items-center gap-3 rounded-xl px-1 py-1 text-left transition hover:bg-surface-2"
      >
        {isDM ? (
          <Avatar user={avatarUser || { name }} size={40} showStatus={!relation} status={status} />
        ) : (
          <GroupAvatar conversation={conversation} size={40} />
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{name}</p>
          <p className={cn('truncate text-xs', recordingUsers?.length ? 'text-danger font-medium' : typingUsers?.length ? 'text-accent font-medium' : 'text-muted')}>
            {relation === 'blocked-me' ? 'Blocked' : subtitle}
          </p>
        </div>
      </button>

      <div className="ml-auto flex items-center gap-1">
        {isWorkspace && (
          <div className="mr-1 hidden items-center sm:flex">
            <div className="flex -space-x-2">
              {conversation.participants.slice(0, 5).map((p) => (
                <Avatar key={p.user.id} user={p.user} size={24} className="ring-2 ring-surface" />
              ))}
            </div>
            <span className="ml-2 text-[11px] font-medium text-muted">{conversation.participants.length}</span>
          </div>
        )}
        {isDM && other && (
          <>
            <button
              onClick={() => startCall(conversation.id, other, 'audio')}
              className="btn-ghost !rounded-lg !p-2"
              title="Voice call"
              disabled={!!activeCall || !!relation}
            >
              <Phone size={17} />
            </button>
            <button
              onClick={() => startCall(conversation.id, other, 'video')}
              className="btn-ghost !rounded-lg !p-2"
              title="Video call"
              disabled={!!activeCall || !!relation}
            >
              <Video size={17} />
            </button>
          </>
        )}
        <button onClick={() => setSearchOpen(true)} className="btn-ghost !rounded-lg !p-2" title="Search in chat">
          <Search size={17} />
        </button>
        <button onClick={onOpenMedia} className="btn-ghost !rounded-lg !p-2" title="Media & files">
          <Paperclip size={17} />
        </button>
        {!isDM && (
          <button onClick={onOpenInfo} className="btn-ghost !rounded-lg !p-2" title="Conversation info">
            <Info size={17} />
          </button>
        )}
        <Menu
          trigger={
            <button className="btn-ghost !rounded-lg !p-2" title="More">
              <MoreVertical size={17} />
            </button>
          }
        >
          {!isDM && (
            <>
              <MenuItem icon={Info} label="Group information" onClick={onOpenInfo} />
              <MenuSeparator />
            </>
          )}
          {isDM && (
            <>
              <MenuItem icon={UserRound} label="View profile" onClick={() => onOpenUser?.(other)} />
              <MenuSeparator />
            </>
          )}
          <MenuItem icon={Star} label="Starred messages" onClick={() => setStarredOpen(true)} />
          <MenuItem icon={Pin} label={busy ? 'Working…' : conversation.pinned ? 'Unpin conversation' : 'Pin conversation'} onClick={onTogglePin} disabled={busy} />
          <MenuItem icon={Archive} label={busy ? 'Working…' : conversation.archived ? 'Unarchive conversation' : 'Archive conversation'} onClick={onToggleArchive} disabled={busy} />
          <MenuSeparator />
          {isDM && other && relation !== 'blocked-them' && (
            <>
              <MenuItem
                icon={relation === 'blocked-me' ? ShieldCheck : Ban}
                label={busy ? 'Working…' : relation === 'blocked-me' ? `Unblock ${other.name}` : `Block ${other.name}`}
                onClick={toggleBlock}
                disabled={busy}
              />
              <MenuSeparator />
            </>
          )}
          {isDM && (
            <MenuItem icon={Trash2} label={deleting ? 'Deleting…' : 'Delete chat'} onClick={removeChat} danger disabled={deleting} />
          )}
          {!isDM && isAdmin && conversation.type !== 'workspace' && (
            <MenuItem icon={Trash2} label={deleting ? 'Deleting…' : 'Delete group'} onClick={removeChat} danger disabled={deleting} />
          )}
          {!isDM && !isWorkspace && (
            <>
              <MenuSeparator />
              <MenuItem icon={LogOut} label={leaving ? 'Leaving…' : 'Leave conversation'} onClick={leave} danger disabled={leaving} />
              {leaving && <div className="flex justify-center p-2"><Spinner className="h-4 w-4 text-muted" /></div>}
            </>
          )}
        </Menu>
      </div>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      {starredOpen && <StarredMessagesModal conversationId={conversation.id} onClose={() => setStarredOpen(false)} onFocusMessage={onFocusMessage} />}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={isDM ? 'Delete chat?' : 'Delete group?'}
        message={isDM ? 'This chat will be removed from your list.' : 'This group will be deleted for everyone. This cannot be undone.'}
        loading={deleting}
        onConfirm={confirmRemoveChat}
      />
    </div>
  );
}
