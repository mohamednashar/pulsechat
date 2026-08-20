'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserPlus, Users, Crown, Shield, User as UserIcon, Trash2, LogOut } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import { Input, Field } from '../ui/Input';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { useAuthStore } from '../../lib/stores/authStore';
import { toast } from '../ui/Toast';
import { formatLastSeen } from '../../lib/utils';
import { cn } from '../../lib/utils';
import { EmptyState } from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';

const ROLE_ICONS = { owner: Crown, admin: Shield, member: UserIcon };
const ROLE_LABELS = { owner: 'Owner', admin: 'Admin', member: 'Member' };

export default function MembersPanel() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const workspace = useWorkspaceStore((s) => s.workspace);
  const memberRole = useWorkspaceStore((s) => s.memberRole);
  const addMember = useWorkspaceStore((s) => s.addMember);
  const removeMember = useWorkspaceStore((s) => s.removeMember);
  const changeRole = useWorkspaceStore((s) => s.changeRole);
  const leaveWorkspaceMember = useWorkspaceStore((s) => s.leaveWorkspaceMember);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [leaveOpen, setLeaveOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (!open || !query.trim()) return setResults([]);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/users/search?q=${encodeURIComponent(query)}`, { credentials: 'include' });
        const data = await res.json();
        setResults(data.users || []);
      } catch {}
    }, 250);
    return () => clearTimeout(t);
  }, [query, open]);

  const isAdmin = memberRole === 'owner' || memberRole === 'admin';
  const isOwner = memberRole === 'owner';

  const add = async (userId) => {
    setBusy(true);
    try {
      await addMember(userId, 'member');
      toast.success('Member added');
      setQuery('');
      setResults([]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = (member) => setConfirmRemove(member);

  const confirmRemoveMember = async () => {
    if (!confirmRemove) return;
    try {
      await removeMember(confirmRemove.user.id);
      setConfirmRemove(null);
      toast.success('Member removed');
    } catch (err) {
      setConfirmRemove(null);
      toast.error(err.message);
    }
  };

  const leave = () => setLeaveOpen(true);

  const confirmLeave = async () => {
    setLeaving(true);
    try {
      await leaveWorkspaceMember();
      setLeaveOpen(false);
      toast.success('You left the workspace');
      router.push('/workspaces');
    } catch (err) {
      setLeaveOpen(false);
      toast.error(err.message);
    } finally {
      setLeaving(false);
    }
  };

  const role = async (member, newRole) => {
    try {
      await changeRole(member.user.id, newRole);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const members = workspace?.members || [];
  const sorted = [...members].sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.role === 'admin' ? -1 : b.role === 'admin' ? 1 : 0));

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-edge px-4 py-3">
        <div>
          <h2 className="text-base font-semibold">Team members</h2>
          <p className="text-xs text-muted">{members.length} people in this workspace.</p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={() => setOpen(true)}>
            <UserPlus size={15} /> Add member
          </Button>
        )}
      </div>

      {members.length === 0 ? (
        <EmptyState icon={Users} title="No members yet" />
      ) : (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="mx-auto max-w-2xl space-y-2">
            {sorted.map((m) => {
              const Icon = ROLE_ICONS[m.role] || UserIcon;
              const isMe = String(m.user.id) === String(user.id);
              return (
                <div key={m.user.id} className="card flex items-center gap-3 bg-surface p-3">
                  <Avatar user={m.user} size={42} showStatus status={m.user.status} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{m.user.name} {isMe && <span className="text-muted">(you)</span>}</p>
                    <p className="truncate text-xs text-muted">
                      {m.user.username && <span className="text-accent/80">@{m.user.username}</span>}
                      {m.user.username && <span className="mx-1">·</span>}
                      {formatLastSeen(m.user.lastSeen, m.user.status)}
                    </p>
                  </div>
                  <span className={cn('chip', m.role === 'owner' ? 'bg-amber-500/15 text-amber-500' : m.role === 'admin' ? 'bg-accent-soft text-accent' : 'bg-surface-3 text-muted')}>
                    <Icon size={11} /> {ROLE_LABELS[m.role]}
                  </span>
                  {isOwner && !isMe && m.role !== 'owner' && (
                    <select
                      value={m.role}
                      onChange={(e) => role(m, e.target.value)}
                      className="rounded-lg border border-edge bg-surface-2 px-2 py-1 text-xs"
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                  )}
                  {isAdmin && !isMe && m.role !== 'owner' && (
                    <button onClick={() => remove(m)} className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger" title="Remove">
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Add a member">
        <div className="space-y-3">
          <Field label="Search users">
            <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Name, username or email…" />
          </Field>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {results.map((u) => {
              const already = members.some((m) => String(m.user.id) === String(u.id));
              return (
                <button
                  key={u.id}
                  disabled={already || busy}
                  onClick={() => add(u.id)}
                  className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition hover:bg-surface-2 disabled:opacity-50"
                >
                  <Avatar user={u} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{u.name}</p>
                    <p className="truncate text-xs text-muted">{u.username ? `@${u.username}` : u.email}</p>
                  </div>
                  {already ? <span className="chip bg-surface-3 text-muted">Member</span> : <span className="chip bg-accent text-white">Add</span>}
                </button>
              );
            })}
            {query.trim() && results.length === 0 && <p className="py-4 text-center text-sm text-muted">No users found.</p>}
          </div>
        </div>
      </Modal>

      {memberRole && memberRole !== 'owner' && (
        <div className="shrink-0 border-t border-edge p-3">
          <Button variant="danger" size="sm" className="w-full" loading={leaving} onClick={leave}>
            <LogOut size={14} /> Leave workspace
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={!!confirmRemove}
        onClose={() => setConfirmRemove(null)}
        title="Remove member?"
        message={confirmRemove ? `${confirmRemove.user.name} will be removed from the workspace.` : ''}
        onConfirm={confirmRemoveMember}
      />
      <ConfirmDialog
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Leave workspace?"
        message="You can always be added back by an admin."
        confirmLabel="Leave"
        loading={leaving}
        onConfirm={confirmLeave}
      />
    </div>
  );
}
