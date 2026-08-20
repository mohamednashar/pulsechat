'use client';

import { useState, useEffect } from 'react';
import { CalendarClock, Trash2, Clock } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { Input, Textarea, Field } from '../ui/Input';
import { api } from '../../lib/api';
import { toast } from '../ui/Toast';

function toLocalInput(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ScheduleModal({ open, onClose, conversationId }) {
  const [text, setText] = useState('');
  const [when, setWhen] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (open) {
      setText('');
      setWhen(toLocalInput(new Date(Date.now() + 60 * 60 * 1000)));
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, conversationId]);

  const load = async () => {
    setLoading(true);
    try {
      const { scheduled } = await api.get(`/messages/scheduled?conversationId=${conversationId}`);
      setItems(scheduled || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const create = async () => {
    if (!text.trim()) return toast.error('Message is required');
    if (!when) return toast.error('Pick a time');
    setCreating(true);
    try {
      await api.post('/messages/scheduled', { conversationId, text, scheduledAt: new Date(when).toISOString() });
      toast.success('Message scheduled');
      setText('');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const cancel = async (id) => {
    try {
      await api.del(`/messages/scheduled/${id}`);
      await load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Schedule a message" footer={
      <Button onClick={create} loading={creating}>
        <CalendarClock size={15} /> Schedule
      </Button>
    }>
      <div className="space-y-4">
        <Field label="Message">
          <Textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Write the message to send later…" rows={3} />
        </Field>
        <Field label="Send at">
          <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>

        <div>
          <p className="label">Scheduled messages</p>
          {items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-edge p-4 text-center text-sm text-muted">Nothing scheduled yet.</p>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {items.map((it) => (
                <div key={it.id} className="flex items-center gap-3 rounded-xl border border-edge bg-surface-2 px-3 py-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <Clock size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-main">{it.text}</p>
                    <p className="text-xs text-muted">
                      {new Date(it.scheduledAt).toLocaleString()}
                    </p>
                  </div>
                  <button onClick={() => cancel(it.id)} className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger" title="Cancel">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
