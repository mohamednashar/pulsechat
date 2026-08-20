'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Users, MessageSquarePlus } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input } from '../ui/Input';
import Avatar from '../ui/Avatar';
import { useChatStore } from '../../lib/stores/chatStore';
import { api } from '../../lib/api';
import { toast } from '../ui/Toast';
import { cn } from '../../lib/utils';

export default function NewGroupModal({ open, onClose }) {
  const router = useRouter();
  const startDM = useChatStore((s) => s.startDM);
  const createGroup = useChatStore((s) => s.createGroup);
  const [mode, setMode] = useState('group');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuery(''); setUsers([]); setSelected([]); setName(''); setMode('group');
  }, [open]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setUsers([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const { users: found } = await api.get(`/users/search?q=${encodeURIComponent(query)}`);
        setUsers(found);
      } catch {}
    }, 250);
    return () => clearTimeout(t);
  }, [query, open]);

  const toggleSelect = (user) => {
    setSelected((prev) =>
      prev.some((u) => u.id === user.id) ? prev.filter((u) => u.id !== user.id) : [...prev, user]
    );
  };

  const submit = async () => {
    if (mode === 'dm') {
      if (selected.length !== 1) return toast.error('Select one person to start a chat');
      setSubmitting(true);
      try {
        const conv = await startDM(selected[0].id);
        onClose();
        router.push(`/chat/${conv.id}`);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!name.trim()) return toast.error('Give your group a name');
      if (selected.length === 0) return toast.error('Select at least one member');
      setSubmitting(true);
      try {
        const conv = await createGroup({ name, participantIds: selected.map((u) => u.id) });
        toast.success('Group created');
        onClose();
        router.push(`/chat/${conv.id}`);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setSubmitting(false);
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={mode === 'dm' ? 'New direct message' : 'Create a group chat'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={submitting} onClick={submit}>
            {mode === 'dm' ? 'Start chat' : 'Create group'}
          </Button>
        </>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2">
        {[
          { key: 'dm', label: 'Direct message', icon: MessageSquarePlus },
          { key: 'group', label: 'Group chat', icon: Users },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setMode(key)}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition',
              mode === key ? 'border-accent bg-accent-soft text-accent' : 'border-edge text-muted hover:bg-surface-2'
            )}
          >
            <Icon size={16} />
            {label}
          </button>
        ))}
      </div>

      {mode === 'group' && (
        <Input
          className="mb-3"
          placeholder="Group name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
        />
      )}

      <Input
        placeholder={mode === 'dm' ? 'Search by name, username or email...' : 'Add people by name, username or email...'}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus
      />

      <div className="mt-3 max-h-64 space-y-1 overflow-y-auto">
        {users.map((u) => {
          const isSelected = selected.some((s) => s.id === u.id);
          return (
            <button
              key={u.id}
              onClick={() => toggleSelect(u)}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                isSelected ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-surface-2'
              )}
            >
              <Avatar user={u} size={36} />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{u.name}</p>
                <p className="truncate text-xs text-muted">{u.username ? `@${u.username}` : u.email}</p>
              </div>
              {isSelected && <span className="chip ml-auto bg-accent text-white">{mode === 'dm' ? 'Chat' : 'Added'}</span>}
            </button>
          );
        })}
        {query.trim() && users.length === 0 && (
          <p className="py-4 text-center text-sm text-muted">No users found.</p>
        )}
        {!query.trim() && <p className="py-4 text-center text-sm text-muted">Start typing to search users.</p>}
      </div>

      {mode === 'group' && selected.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {selected.map((u) => (
            <button key={u.id} onClick={() => toggleSelect(u)} className="chip bg-surface-3 text-main hover:bg-danger/10 hover:text-danger">
              {u.name} ✕
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
}
