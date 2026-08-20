'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  X, Users, Plus, BarChart3, LogOut, UserPlus, ExternalLink, Search,
  Paperclip, Pencil, Camera, ShieldCheck, ShieldOff,
} from 'lucide-react';
import Avatar from '../ui/Avatar';
import GroupAvatar from '../ui/GroupAvatar';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import { Input } from '../ui/Input';
import Menu, { MenuItem, MenuSeparator } from '../ui/Menu';
import { useAuthStore } from '../../lib/stores/authStore';
import { useChatStore } from '../../lib/stores/chatStore';
import { api } from '../../lib/api';
import { toast } from '../ui/Toast';
import { formatLastSeen, fileURL } from '../../lib/utils';
import ConfirmDialog from '../ui/ConfirmDialog';

function InfoRow({ icon: Icon, title, value, onClick }) {
  return (
    <button
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-surface-2"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-accent">
        <Icon size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        {value && <p className="truncate text-[11px] text-muted">{value}</p>}
      </div>
      <Chevron size={14} />
    </button>
  );
}

function Chevron({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function RoundAction({ icon: Icon, label, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      className="flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-full border border-edge bg-surface-2 text-muted transition hover:border-accent/50 hover:text-accent disabled:opacity-40"
    >
      <Icon size={16} />
      <span className="text-[9px] font-medium">{label}</span>
    </button>
  );
}

export default function GroupInfo({ conversation, onClose, onOpenStats, onOpenUser, onOpenMedia }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const presence = useChatStore((s) => s.presence);
  const fetchConversations = useChatStore((s) => s.fetchConversations);
  const updateConversation = useChatStore((s) => s.updateConversation);
  const setParticipantRole = useChatStore((s) => s.setParticipantRole);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [removingUser, setRemovingUser] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [roleBusy, setRoleBusy] = useState(null);

  const me = conversation.participants.find((p) => p.user.id === user.id);
  const isAdmin = me?.role === 'admin' || String(conversation.createdBy) === String(user.id);
  const isWorkspace = conversation.type === 'workspace';
  const canEdit = !isWorkspace && isAdmin;

  const search = async (q) => {
    setQuery(q);
    if (!q.trim()) return setResults([]);
    try {
      const { users } = await api.get(`/users/search?q=${encodeURIComponent(q)}`);
      const memberIds = new Set(conversation.participants.map((p) => String(p.user.id)));
      setResults(users.filter((u) => !memberIds.has(String(u.id))));
    } catch {}
  };

  const addMember = async (userId) => {
    setBusy(true);
    try {
      await api.post(`/conversations/${conversation.id}/participants`, { participantIds: [userId] });
      toast.success('Member added');
      setResults([]);
      setQuery('');
      await fetchConversations();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const removeMember = (userId) => setRemovingUser(userId);

  const confirmRemoveMember = async () => {
    if (!removingUser) return;
    setRemoving(true);
    try {
      await api.del(`/conversations/${conversation.id}/participants/${removingUser}`);
      await fetchConversations();
      setRemovingUser(null);
    } catch (err) {
      toast.error(err.message);
      setRemovingUser(null);
    } finally {
      setRemoving(false);
    }
  };

  const changeRole = async (userId, role) => {
    setRoleBusy(userId);
    try {
      await setParticipantRole(conversation.id, userId, role);
      toast.success(role === 'admin' ? 'Member is now an admin' : 'Admin role removed');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRoleBusy(null);
    }
  };

  const leave = () => setLeaveOpen(true);

  const confirmLeave = async () => {
    setLeaving(true);
    try {
      await api.del(`/conversations/${conversation.id}/leave`);
      setLeaveOpen(false);
      router.push('/chat');
    } catch (err) {
      setLeaveOpen(false);
      toast.error(err.message);
    } finally {
      setLeaving(false);
    }
  };

  return (
    <div className="flex h-full w-full max-w-[390px] shrink-0 flex-col border-l border-edge bg-surface animate-slide-in sm:w-[390px]">
      <div className="flex items-center justify-between border-b border-edge px-4 py-3">
        <h3 className="text-sm font-semibold">Conversation info</h3>
        <button onClick={onClose} className="rounded-lg p-1.5 text-muted hover:bg-surface-3"><X size={16} /></button>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col items-center py-2 text-center">
          <div className="relative">
            <GroupAvatar conversation={conversation} size={72} />
            {canEdit && (
              <button
                onClick={() => setEditOpen(true)}
                className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border border-edge bg-surface-2 text-accent transition hover:bg-surface-3"
                title="Edit group"
              >
                <Pencil size={13} />
              </button>
            )}
          </div>
          <h2 className="mt-3 flex items-center gap-2 text-lg font-bold">
            {conversation.name}
            {canEdit && (
              <button onClick={() => setEditOpen(true)} className="rounded-lg p-1 text-muted transition hover:bg-surface-3 hover:text-accent" title="Edit group">
                <Pencil size={14} />
              </button>
            )}
          </h2>
          <p className="mt-0.5 text-xs text-muted">{conversation.participants.length} members</p>

          <div className="mt-4 flex items-center gap-2">
            <RoundAction icon={BarChart3} label="Stats" onClick={onOpenStats} />
            {isWorkspace && (
              <RoundAction icon={ExternalLink} label="Open" onClick={() => router.push(`/workspace/${conversation.workspaceId}`)} />
            )}
            {isAdmin && !isWorkspace && (
              <RoundAction icon={UserPlus} label="Add" onClick={() => setAdding((a) => !a)} />
            )}
          </div>
        </div>

        {conversation.description && (
          <div className="mt-5">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">About</p>
            <div className="rounded-xl border border-edge bg-surface-2 px-3 py-2.5 text-sm">{conversation.description}</div>
          </div>
        )}

        <div className="mt-5 space-y-1">
          <InfoRow icon={Paperclip} title="Media & files" value="Photos, files and links shared here" onClick={onOpenMedia} />
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              <Users size={13} /> Members ({conversation.participants.length})
            </p>
            {isAdmin && !isWorkspace && (
              <button onClick={() => setAdding((a) => !a)} className="flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                <UserPlus size={13} /> Add
              </button>
            )}
          </div>

          {adding && (
            <div className="mb-3 animate-fade-in">
              <div className="relative">
                <Input autoFocus value={query} onChange={(e) => search(e.target.value)} placeholder="Search users…" className="py-1.5 pl-8 text-xs" />
                <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
              </div>
              <div className="mt-2 space-y-1">
                {results.map((u) => (
                  <button key={u.id} onClick={() => addMember(u.id)} disabled={busy} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-surface-2 disabled:opacity-50">
                    <Avatar user={u} size={24} />
                    <span className="min-w-0 flex-1 truncate">{u.name} <span className="text-muted">{u.username ? `@${u.username}` : ''}</span></span>
                    <Plus size={14} className="text-accent" />
                  </button>
                ))}
                {results.length === 0 && query.trim() && (
                  <p className="px-2 py-1 text-xs text-muted">No new members found.</p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-1">
            {conversation.participants.map((p) => {
              const st = presence[p.user.id]?.status || p.user.status;
              const isMe = p.user.id === user.id;
              const isCreator = String(conversation.createdBy) === String(p.user.id);
              const showRoleMenu = isAdmin && !isMe && !isWorkspace && !isCreator;
              return (
                <div
                  key={p.user.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenUser?.(p.user)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onOpenUser?.(p.user); }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-surface-2"
                >
                  <Avatar user={p.user} size={34} showStatus status={st} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {p.user.name} {isMe && '(you)'}
                      {isCreator && <span className="ml-1 text-[10px] text-muted">· creator</span>}
                    </p>
                    <p className="truncate text-xs text-muted">{p.user.username ? `@${p.user.username} · ` : ''}{formatLastSeen(p.user.lastSeen, st)}</p>
                  </div>
                  {p.role === 'admin' && <span className="chip bg-accent-soft text-accent">Admin</span>}
                  {showRoleMenu && (
                    <Menu
                      width="w-44"
                      trigger={
                        <button
                          onClick={(e) => e.stopPropagation()}
                          className="rounded-lg p-1.5 text-muted transition hover:bg-surface-3 hover:text-main"
                          title="Manage member"
                        >
                          <MoreDots />
                        </button>
                      }
                    >
                      <MenuItem
                        icon={p.role === 'admin' ? ShieldOff : ShieldCheck}
                        label={roleBusy === p.user.id ? 'Working…' : p.role === 'admin' ? 'Remove admin' : 'Make admin'}
                        onClick={() => changeRole(p.user.id, p.role === 'admin' ? 'member' : 'admin')}
                        disabled={!!roleBusy}
                      />
                      <MenuSeparator />
                      <MenuItem icon={X} label="Remove from group" danger onClick={() => removeMember(p.user.id)} />
                    </Menu>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5">
          <InfoRow icon={BarChart3} title="Group statistics" value="Messages per member" onClick={onOpenStats} />
        </div>
      </div>

      <div className="border-t border-edge p-3">
        <Button variant="danger" className="w-full" size="sm" onClick={leave}>
          <LogOut size={14} /> Leave conversation
        </Button>
      </div>

      <ConfirmDialog
        open={!!removingUser}
        onClose={() => setRemovingUser(null)}
        title="Remove member?"
        message="This member will be removed from the conversation."
        loading={removing}
        onConfirm={confirmRemoveMember}
      />
      <ConfirmDialog
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Leave conversation?"
        message="You will no longer see messages from this conversation."
        confirmLabel="Leave"
        loading={leaving}
        onConfirm={confirmLeave}
      />

      <EditGroupModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        conversation={conversation}
        onSaved={() => {
          setEditOpen(false);
          fetchConversations();
        }}
      />
    </div>
  );
}

function MoreDots() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="1.7" />
      <circle cx="12" cy="12" r="1.7" />
      <circle cx="19" cy="12" r="1.7" />
    </svg>
  );
}

function EditGroupModal({ open, onClose, conversation, onSaved }) {
  const updateConversation = useChatStore((s) => s.updateConversation);
  const [name, setName] = useState(conversation.name || '');
  const [description, setDescription] = useState(conversation.description || '');
  const [avatarId, setAvatarId] = useState(conversation.avatarId || null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const pickAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { file: uploaded } = await api.upload('/files', fd);
      setAvatarId(uploaded.id);
      toast.success('Photo uploaded — save to apply');
    } catch {
      toast.error('Could not upload the photo');
    }
    e.target.value = '';
  };

  const save = async () => {
    if (!name.trim()) return toast.error('Group name cannot be empty');
    setSaving(true);
    try {
      await updateConversation(conversation.id, {
        name: name.trim(),
        description: description.trim(),
        avatarId,
      });
      toast.success('Group updated');
      onSaved?.();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Edit group" size="sm">
      <div className="space-y-4">
        <div className="flex flex-col items-center">
          <div className="relative">
            {preview || conversation.avatarId ? (
              <img
                src={preview || fileURL(conversation.avatarId)}
                alt=""
                className="h-20 w-20 rounded-full object-cover ring-1 ring-black/10"
              />
            ) : (
              <GroupAvatar conversation={conversation} size={80} />
            )}
            <button
              onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-edge bg-surface-2 text-accent transition hover:bg-surface-3"
              title="Change photo"
            >
              <Camera size={14} />
            </button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickAvatar} />
          <p className="mt-2 text-[11px] text-muted">Change group photo</p>
        </div>

        <div>
          <label className="label">Group name</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Group name" maxLength={80} />
        </div>

        <div>
          <label className="label">Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this group about?"
            maxLength={300}
            rows={3}
            className="input resize-none"
          />
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" onClick={save} loading={saving} disabled={!name.trim()}>
            Save changes
          </Button>
        </div>
      </div>
    </Modal>
  );
}
