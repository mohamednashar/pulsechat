'use client';

import { useState, useEffect } from 'react';
import { Bell, Trash2, Clock } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Field } from '../ui/Input';
import { api } from '../../lib/api';
import { toast } from '../ui/Toast';
import { cn } from '../../lib/utils';

const QUICK = [
  { label: 'In 1 hour', ms: 60 * 60 * 1000 },
  { label: 'In 2 hours', ms: 2 * 60 * 60 * 1000 },
  { label: 'In 4 hours', ms: 4 * 60 * 60 * 1000 },
  { label: 'Tomorrow', ms: 24 * 60 * 60 * 1000 },
  { label: 'Next week', ms: 7 * 24 * 60 * 60 * 1000 },
];

function toLocalInput(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ReminderModal({ open, onClose, message, conversationId }) {
  const [custom, setCustom] = useState('');
  const [items, setItems] = useState([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open) {
      setCustom('');
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const load = async () => {
    try {
      const { reminders } = await api.get('/reminders');
      setItems(reminders || []);
    } catch {}
  };

  const create = async (ms) => {
    const fireAt = new Date(Date.now() + ms);
    setCreating(true);
    try {
      await api.post('/reminders', {
        title: 'Message reminder',
        body: message?.text || 'You asked to be reminded of a message.',
        fireAt: fireAt.toISOString(),
        conversation: conversationId,
        link: conversationId ? `/chat/${conversationId}` : '',
      });
      toast.success(`Reminder set for ${fireAt.toLocaleString()}`);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const createCustom = async () => {
    if (!custom) return toast.error('Pick a time');
    setCreating(true);
    try {
      await api.post('/reminders', {
        title: 'Message reminder',
        body: message?.text || 'You asked to be reminded of a message.',
        fireAt: new Date(custom).toISOString(),
        conversation: conversationId,
        link: conversationId ? `/chat/${conversationId}` : '',
      });
      toast.success(`Reminder set for ${new Date(custom).toLocaleString()}`);
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const remove = async (id) => {
    try {
      await api.del(`/reminders/${id}`);
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={
      <span className="flex items-center gap-2"><Bell size={16} className="text-accent" /> Remind me</span>
    }>
      <div className="space-y-4">
        {message?.text && (
          <div className="rounded-xl border border-edge bg-surface-2 p-3">
            <p className="line-clamp-2 whitespace-pre-wrap text-sm text-main">“{message.text}”</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button
              key={q.label}
              disabled={creating}
              onClick={() => create(q.ms)}
              className="rounded-xl border border-edge bg-surface-2 px-3 py-2 text-sm font-medium transition hover:border-accent/50 hover:bg-accent-soft hover:text-accent disabled:opacity-50"
            >
              {q.label}
            </button>
          ))}
        </div>

        <div className={cn('flex items-end gap-2')}>
          <Field label="Custom time" className="flex-1">
            <Input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} />
          </Field>
          <Button variant="outline" size="sm" onClick={createCustom} disabled={creating} className="mb-1">
            Set
          </Button>
        </div>

        {items.length > 0 && (
          <div>
            <p className="label">Active reminders</p>
            <div className="max-h-48 space-y-2 overflow-y-auto">
              {items.map((r) => (
                <div key={r._id} className="flex items-center gap-3 rounded-xl border border-edge bg-surface-2 px-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
                    <Clock size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-main">{r.title}</p>
                    <p className="text-xs text-muted">{new Date(r.fireAt).toLocaleString()}</p>
                  </div>
                  <button onClick={() => remove(r._id)} className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger" title="Cancel reminder">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
