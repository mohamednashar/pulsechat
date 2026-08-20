'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { X, ExternalLink, Ban, Mic, ChevronDown } from 'lucide-react';
import ChatHeader from './ChatHeader';
import MessageBubble from './MessageBubble';
import MessageComposer from './MessageComposer';
import ForwardModal from './ForwardModal';
import GroupInfo from './GroupInfo';
import ChatMediaPanel from './ChatMediaPanel';
import UserProfile from './UserProfile';
import TranslationModal from './TranslationModal';
import ReminderModal from './ReminderModal';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import { Spinner } from '../ui/Button';
import { useChatStore } from '../../lib/stores/chatStore';
import { useAuthStore } from '../../lib/stores/authStore';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { api } from '../../lib/api';
import { toast } from '../ui/Toast';
import { cn, dayDivider, fileURL } from '../../lib/utils';
import ConfirmDialog from '../ui/ConfirmDialog';

const NO_MESSAGES = [];
const NO_TYPING = {};
const NO_RECORDING = {};

export default function ChatWindow({ conversationId, variant = 'default' }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const workspace = useWorkspaceStore((s) => s.workspace);
  const conversation = useChatStore((s) => s.conversations.find((c) => c.id === conversationId));
  const messages = useChatStore((s) => s.messages[conversationId]) || NO_MESSAGES;
  const hasMore = useChatStore((s) => s.hasMore[conversationId]);
  const loadingMore = useChatStore((s) => s.loadingMessages[conversationId]);
  const typing = useChatStore((s) => s.typing[conversationId]) || NO_TYPING;
  const recording = useChatStore((s) => s.recording[conversationId]) || NO_RECORDING;
  const focusMessageId = useChatStore((s) => s.focusMessageId);
  const clearFocus = useChatStore((s) => s.clearFocusMessageId);
  const setActive = useChatStore((s) => s.setActive);
  const loadMore = useChatStore((s) => s.loadMore);
  const markRead = useChatStore((s) => s.markRead);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const editMessage = useChatStore((s) => s.editMessage);
  const deleteMessage = useChatStore((s) => s.deleteMessage);
  const toggleReaction = useChatStore((s) => s.toggleReaction);
  const toggleStar = useChatStore((s) => s.toggleStar);
  const votePoll = useChatStore((s) => s.votePoll);
  const setFocusMessageId = useChatStore((s) => s.setFocusMessageId);
  const blocked = useChatStore((s) => s.blocked);
  const fetchConversation = useChatStore((s) => s.fetchConversation);

  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [showInfo, setShowInfo] = useState(false);
  const [showMedia, setShowMedia] = useState(false);
  const [profileUser, setProfileUser] = useState(null);
  const [conversationMissing, setConversationMissing] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteForEveryone, setDeleteForEveryone] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [hiddenIds, setHiddenIds] = useState(new Set());
  const [forwardTarget, setForwardTarget] = useState(null);
  const [translateTarget, setTranslateTarget] = useState(null);
  const [remindTarget, setRemindTarget] = useState(null);
  const scrollRef = useRef(null);
  const stickToBottom = useRef(true);
  const [showScrollDown, setShowScrollDown] = useState(false);

  useEffect(() => {
    if (conversationId) setActive(conversationId);
  }, [conversationId, setActive]);

  useEffect(() => {
    setProfileUser(null);
    setShowInfo(false);
    setShowMedia(false);
    setConversationMissing(false);
    setSelected(null);
    setReplyTo(null);
    setEditing(null);
    setDeleteTarget(null);
    setDeleteForEveryone(false);
    setHiddenIds(new Set());
  }, [conversationId]);

  useEffect(() => {
    if (!conversationId || conversation) return;
    fetchConversation(conversationId).catch(() => setConversationMissing(true));
  }, [conversationId, conversation, fetchConversation]);

  useEffect(() => {
    if (stickToBottom.current) markRead(conversationId);
  }, [conversationId, messages.length, markRead]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    stickToBottom.current = atBottom;
    setShowScrollDown(!atBottom);
    if (el.scrollTop < 40 && hasMore && !loadingMore) loadMore(conversationId);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (focusMessageId) {
      clearFocus();
      const target = el.querySelector(`[data-mid="${focusMessageId}"]`);
      if (target) {
        el.scrollTo({ top: target.offsetTop - el.offsetTop - 80, behavior: 'smooth' });
        return;
      }
    }
    if (stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, focusMessageId, clearFocus]);

  const typingUsers = Object.values(typing);
  const typingNames = typingUsers.map((t) => t.name);

  const recordingUsers = Object.values(recording);
  const recordingNames = recordingUsers.map((r) => r.name);

  const send = async (payload) => {
    try {
      await sendMessage(conversationId, payload);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const onEditSave = async (text) => {
    try {
      await editMessage(conversationId, editing.id, text);
      setEditing(null);
      toast.success('Message updated');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const onDelete = (message) => setDeleteTarget(message);

  const confirmDeleteForMe = async () => {
    if (!deleteTarget) return;
    setHiddenIds((prev) => new Set([...prev, deleteTarget.id]));
    setDeleteTarget(null);
    setDeleteForEveryone(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteMessage(conversationId, deleteTarget.id);
      setDeleteTarget(null);
      setDeleteForEveryone(false);
    } catch (err) {
      setDeleteTarget(null);
      setDeleteForEveryone(false);
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const onReact = async (message, emoji) => {
    try {
      await toggleReaction(conversationId, message.id, emoji);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const onToggleStar = async (message) => {
    try {
      const starred = await toggleStar(conversationId, message.id);
      toast.success(starred ? 'Message starred' : 'Message unstarred');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const onVotePoll = async (message, optionIndex) => {
    try {
      await votePoll(conversationId, message.id, optionIndex);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const onForward = (message) => setForwardTarget(message);

  const onCreateTask = (message) => {
    const payload = { message: { id: message.id, text: message.text || message.file?.name || '' }, conversationName: conversation.name, workspaceId: conversation.workspaceId };
    useWorkspaceStore.getState().setTaskDraft(payload);
    if (conversation.workspaceId) {
      router.push(`/workspace/${conversation.workspaceId}?tab=all-tasks`);
    } else {
      toast.info('Task draft ready — open it in the workspace dashboard');
    }
  };

  // Global / shortcut to open global search
  const [infoOpen, setInfoOpen] = useState(false);

  if (!conversation) {
    if (conversationMissing) {
      return (
        <div className="flex h-full flex-col items-center justify-center gap-3">
          <p className="text-sm text-muted">This conversation is not available.</p>
        </div>
      );
    }
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3">
        <Spinner className="h-7 w-7 text-accent" />
        <p className="text-sm text-muted">Loading conversation…</p>
      </div>
    );
  }

  const showSenders = conversation.type !== 'dm';
  const workspaceVariant = variant === 'workspace' || conversation.type === 'workspace';

  let isBlocked = false;
  let blockedByMe = false;
  if (conversation.type === 'dm') {
    const other = conversation.participants.find((p) => p.user.id !== user?.id)?.user;
    const relation = other ? blocked[other.id] : null;
    blockedByMe = relation === 'blocked-me';
    isBlocked = !!relation;
  }

  let lastDay = null;

  return (
    <div className="relative flex h-full min-w-0 flex-1">
      <div className="flex h-full min-w-0 flex-1 flex-col">
        <ChatHeader
          conversation={conversation}
          typingUsers={typingNames.length ? typingUsers : null}
          recordingUsers={recordingNames.length ? recordingUsers : null}
          onOpenInfo={() => setShowInfo(true)}
          onOpenMedia={() => setShowMedia(true)}
          onOpenUser={(u) => setProfileUser(u)}
          onFocusMessage={setFocusMessageId}
          variant={variant}
        />

        <div ref={scrollRef} onScroll={onScroll} className={cn('relative flex-1 overflow-y-auto py-3', workspaceVariant && 'workspace-chat-bg')}>
          <div className="mx-auto max-w-3xl">
            {workspaceVariant && (
              <div className="mb-3 px-3">
                <div className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-soft">
                  <div className="flex items-start gap-3 bg-gradient-to-r from-accent/10 to-transparent p-4">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-lg font-bold text-accent">
                      {conversation.name?.[0]?.toUpperCase() || 'W'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">#{conversation.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted">{conversation.description || 'Team conversation for this workspace'}</p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex -space-x-1.5">
                          {conversation.participants.slice(0, 6).map((p) => (
                            <Avatar key={p.user.id} user={p.user} size={22} className="ring-2 ring-surface" />
                          ))}
                        </div>
                        <span className="text-[11px] text-muted">{conversation.participants.length} members</span>
                      </div>
                    </div>
                    <button
                      onClick={() => router.push(`/workspace/${workspace?.id}`)}
                      className="chip shrink-0 bg-accent text-white transition hover:opacity-90"
                    >
                      Open workspace
                    </button>
                  </div>
                  <div className="flex items-center gap-4 border-t border-edge px-4 py-2 text-[11px] text-muted">
                    <span className="font-medium text-accent">#{conversation.name}</span>
                    <span>Say hello and coordinate work here. Create tasks directly from messages with the ✓ icon.</span>
                  </div>
                </div>
              </div>
            )}

            {loadingMore && (
              <div className="flex justify-center py-2">
                <Spinner className="h-5 w-5 text-muted" />
              </div>
            )}
            {!hasMore && messages.length > 0 && (
              <div className="pb-2 pt-1 text-center">
                <span className="chip bg-surface-3 text-muted">Start of conversation</span>
              </div>
            )}

            {messages.filter((m) => !hiddenIds.has(m.id)).map((m) => {
              const day = dayDivider(m.createdAt);
              const showDivider = day !== lastDay;
              lastDay = day;
              return (
                <div key={m.id}>
                  {showDivider && (
                    <div className="my-3 flex items-center gap-3 px-3">
                      <div className="h-px flex-1 bg-edge" />
                      <span className="chip bg-surface-3 text-muted">{day}</span>
                      <div className="h-px flex-1 bg-edge" />
                    </div>
                  )}
                  <div data-mid={m.id}>
                    <MessageBubble
                      message={m}
                      conversation={conversation}
                      variant={variant}
                      showSender={showSenders}
                      mine={m.mine}
                      onReply={() => setReplyTo({ id: m.id, sender: m.mine ? 'You' : m.sender.name, text: m.type === 'text' ? m.text : m.file?.name || 'Attachment' })}
                      onEdit={(text) => setEditing({ id: m.id, text })}
                      onDelete={() => onDelete(m)}
                      onReact={(emoji) => onReact(m, emoji)}
                      onSelect={(msg) => setSelected(msg.id === selected ? null : msg.id)}
                      onOpenImage={setLightbox}
                      onOpenUser={(u) => setProfileUser(u)}
                      onCreateTask={conversation.type === 'workspace' ? () => onCreateTask(m) : null}
                      selected={selected === m.id}
                      focusHighlight={focusMessageId === m.id}
                      onToggleStar={onToggleStar}
                      onForward={onForward}
                      onTranslate={(m) => setTranslateTarget(m)}
                      onRemind={(m) => setRemindTarget(m)}
                      onVotePoll={onVotePoll}
                      onFocusMessage={setFocusMessageId}
                    />
                  </div>
                </div>
              );
            })}

            {messages.length === 0 && !loadingMore && (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-2xl">💬</div>
                <p className="text-sm font-medium">{workspaceVariant ? `Welcome to #${conversation.name}` : 'No messages yet'}</p>
                <p className="mt-1 text-sm text-muted">
                  {workspaceVariant ? 'This is where your team chats. Start the conversation!' : 'Say hello and start the conversation!'}
                </p>
              </div>
            )}

            {typingUsers.length > 0 && (
              <div className="flex items-center gap-2 px-4 py-2 text-xs text-muted">
                <span className="flex gap-1">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-1.5 w-1.5 rounded-full bg-muted animate-typing-dot" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </span>
                typing…
              </div>
            )}

            {recordingUsers.length > 0 && (
              <div className="flex items-center gap-2 px-4 py-2 text-xs text-danger">
                <span className="h-2 w-2 animate-pulse rounded-full bg-danger" />
                <Mic size={13} className="text-danger" />
                recording a voice message…
              </div>
            )}
          </div>
        </div>

        {showScrollDown && (
          <button
            onClick={() => {
              const el = scrollRef.current;
              if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
            }}
            className="absolute bottom-2 left-1/2 z-10 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-edge bg-surface shadow-lg transition hover:bg-surface-2"
          >
            <ChevronDown size={18} className="text-muted" />
          </button>
        )}

        {isBlocked && (
          <div className="flex shrink-0 items-center justify-center gap-2 border-t border-edge bg-danger/5 px-4 py-2 text-xs text-danger">
            <Ban size={13} />
            {blockedByMe ? 'You blocked this user. Unblock them from the menu to message again.' : 'You cannot message this user.'}
          </div>
        )}

        <MessageComposer
          conversationId={conversationId}
          onSend={send}
          replyTo={replyTo}
          clearReply={() => setReplyTo(null)}
          editing={editing}
          clearEditing={() => setEditing(null)}
          onEditSave={onEditSave}
          disabled={isBlocked}
        />
      </div>

      {showInfo && (
        <GroupInfo conversation={conversation} onClose={() => setShowInfo(false)} onOpenStats={() => setInfoOpen(true)} onOpenUser={(u) => setProfileUser(u)} onOpenMedia={() => { setShowInfo(false); setShowMedia(true); }} />
      )}
      {showMedia && (
        <ChatMediaPanel conversationId={conversationId} conversationName={conversation.name} onClose={() => setShowMedia(false)} onOpenImage={(f) => { setShowMedia(false); setLightbox(f); }} onFocusMessage={setFocusMessageId} />
      )}
      {profileUser && (
        <UserProfile userId={profileUser.id} initial={profileUser} onClose={() => setProfileUser(null)} />
      )}
      <StatsModal open={infoOpen} onClose={() => setInfoOpen(false)} conversationId={conversationId} />

      <Lightbox file={lightbox} onClose={() => setLightbox(null)} />

      {forwardTarget && (
        <ForwardModal message={forwardTarget} onClose={() => setForwardTarget(null)} />
      )}

      <TranslationModal
        open={!!translateTarget}
        onClose={() => setTranslateTarget(null)}
        text={translateTarget?.text || ''}
      />

      <ReminderModal
        open={!!remindTarget}
        onClose={() => setRemindTarget(null)}
        message={remindTarget}
        conversationId={conversationId}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => { setDeleteTarget(null); setDeleteForEveryone(false); }}
        title="Delete message?"
        message={deleteTarget?.mine ? 'Choose how you want to delete this message.' : 'This message will be permanently deleted for everyone.'}
        loading={deleting}
        onConfirm={deleteTarget?.mine ? confirmDelete : confirmDelete}
        confirmLabel={deleteTarget?.mine ? 'Delete for everyone' : 'Delete'}
        secondaryLabel={deleteTarget?.mine ? 'Delete for me' : null}
        onSecondary={deleteTarget?.mine ? confirmDeleteForMe : null}
      />
    </div>
  );
}

function StatsModal({ open, onClose, conversationId }) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !conversationId) return;
    setLoading(true);
    api
      .get(`/conversations/${conversationId}/stats`)
      .then((data) => setStats(data.stats))
      .catch(() => toast.error('Could not load statistics'))
      .finally(() => setLoading(false));
  }, [open, conversationId]);

  const maxMessages = Math.max(1, ...(stats?.perMember || []).map((m) => m.messages));

  return (
    <Modal open={open} onClose={onClose} title="Group message statistics" size="lg">
      {loading && <div className="flex justify-center py-8"><Spinner className="h-6 w-6 text-accent" /></div>}
      {stats && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <StatCard label="Total messages" value={stats.total} />
            <StatCard label="Members" value={stats.members} />
            <StatCard
              label="Top sender"
              value={stats.topSender?.user.name || '—'}
              small={stats.topSender?.messages ? `${stats.topSender.messages} msgs` : null}
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Messages per member</p>
            <div className="space-y-2">
              {stats.perMember.map((m) => (
                <div key={m.user.id} className="flex items-center gap-3">
                  <Avatar user={m.user} size={26} />
                  <span className="w-28 truncate text-sm">{m.user.name}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full bg-accent transition-all duration-500" style={{ width: `${(m.messages / maxMessages) * 100}%` }} />
                  </div>
                  <span className="w-10 text-right text-sm font-semibold">{m.messages}</span>
                </div>
              ))}
            </div>
          </div>

          {stats.messagesPerDay?.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Activity by day (last 30)</p>
              <div className="flex h-20 items-end gap-1">
                {stats.messagesPerDay.slice(-30).map((d) => {
                  const max = Math.max(...stats.messagesPerDay.slice(-30).map((x) => x.count));
                  return (
                    <div key={d._id} className="group relative flex-1" title={`${d._id}: ${d.count} messages`}>
                      <div className="w-full rounded-t bg-accent/70 transition hover:bg-accent" style={{ height: `${Math.max(6, (d.count / max) * 100)}%` }} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {stats.firstMessageAt && (
            <p className="text-xs text-muted">
              First message: <span className="font-medium text-main">{new Date(stats.firstMessageAt).toLocaleString()}</span>
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}

function StatCard({ label, value, small }) {
  return (
    <div className="rounded-xl border border-edge bg-surface-2 p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1 truncate text-xl font-bold">{value}</p>
      {small && <p className="text-xs text-muted">{small}</p>}
    </div>
  );
}

function Lightbox({ file, onClose }) {
  if (!file) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6" onClick={onClose}>
      <button className="absolute right-5 top-5 rounded-xl bg-white/10 p-2 text-white hover:bg-white/20">
        <X size={20} />
      </button>
      <a
        href={fileURL(file.id, true)}
        download
        className="absolute right-16 top-5 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm text-white hover:bg-white/20"
      >
        <ExternalLink size={15} /> Open
      </a>
      <img src={fileURL(file.id)} alt={file.name} className="max-h-full max-w-full rounded-2xl object-contain" />
    </div>
  );
}
