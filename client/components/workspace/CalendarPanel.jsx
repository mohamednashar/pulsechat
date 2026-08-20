'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import { Input, Textarea, Field } from '../ui/Input';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { toast } from '../ui/Toast';
import { cn, formatTime } from '../../lib/utils';
import { EmptyState } from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function CalendarPanel() {
  const events = useWorkspaceStore((s) => s.events);
  const fetchEvents = useWorkspaceStore((s) => s.fetchEvents);
  const createEvent = useWorkspaceStore((s) => s.createEvent);
  const updateEvent = useWorkspaceStore((s) => s.updateEvent);
  const deleteEvent = useWorkspaceStore((s) => s.deleteEvent);
  const members = useWorkspaceStore((s) => s.workspace?.members) || [];
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [defaultDate, setDefaultDate] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const grid = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [cursor]);

  const eventsFor = (date) =>
    events.filter((e) => {
      const s = new Date(e.start);
      return s.getFullYear() === date.getFullYear() && s.getMonth() === date.getMonth() && s.getDate() === date.getDate();
    });

  const upcomingEvents = events
    .filter((e) => new Date(e.start) >= new Date())
    .sort((a, b) => new Date(a.start) - new Date(b.start))
    .slice(0, 5);

  const openNew = (date) => {
    setEditing(null);
    setDefaultDate(date);
    setOpen(true);
  };

  const openEdit = (e) => {
    setEditing(e);
    setDefaultDate(null);
    setOpen(true);
  };

  const remove = (e) => setConfirmDelete(e);

  const confirmDeleteEvent = async () => {
    if (!confirmDelete) return;
    try {
      await deleteEvent(confirmDelete._id);
      setConfirmDelete(null);
    } catch (err) {
      toast.error(err.message);
      setConfirmDelete(null);
    }
  };

  const today = new Date();
  const monthLabel = cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-edge bg-surface px-4 lg:px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold">{monthLabel}</h1>
            <p className="text-xs text-muted mt-1">Schedule and manage team events</p>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))} 
              className="px-3 py-1.5 rounded-lg text-sm font-medium bg-surface-2 text-muted hover:text-main transition"
            >
              Today
            </button>
            <Button size="sm" onClick={() => openNew(new Date(cursor))}>
              <Plus size={15} /> New event
            </Button>
          </div>
        </div>

        {/* Month navigation */}
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} 
            className="flex items-center justify-center h-9 w-9 rounded-lg hover:bg-surface-2 text-muted transition"
          >
            <ChevronLeft size={18} />
          </button>
          <button 
            onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} 
            className="flex items-center justify-center h-9 w-9 rounded-lg hover:bg-surface-2 text-muted transition"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      {events.length === 0 ? (
        <EmptyState 
          icon={CalendarDays} 
          title="No events yet" 
          description="Schedule meetings, deadlines and team events on the shared calendar." 
          action={<Button size="sm" onClick={() => openNew(new Date(cursor))}><Plus size={15} /> Add an event</Button>} 
        />
      ) : (
        <div className="flex flex-1 gap-4 overflow-hidden p-4 lg:p-6">
          {/* Calendar */}
          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex-1 rounded-2xl border border-edge bg-surface overflow-hidden">
              <div className="grid grid-cols-7">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="border-b border-edge bg-surface-2 px-3 py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">
                    {d}
                  </div>
                ))}
                {grid.map((date, i) => {
                  if (!date) return <div key={`e${i}`} className="min-h-24 border-r border-edge bg-surface-2/40 last:border-r-0" />;
                  const dayEvents = eventsFor(date);
                  const isToday = date.toDateString() === today.toDateString();
                  return (
                    <div
                      key={date.toISOString()}
                      onClick={() => openNew(date)}
                      className={cn(
                        'min-h-24 border-r border-edge p-1.5 transition hover:bg-surface-2 cursor-pointer',
                        i % 7 === 6 && 'border-r-0',
                        isToday && 'bg-accent/5'
                      )}
                    >
                      <span className={cn(
                        'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold',
                        isToday && 'bg-accent text-white'
                      )}>
                        {date.getDate()}
                      </span>
                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map((e) => (
                          <button
                            key={e._id}
                            onClick={(ev) => { ev.stopPropagation(); openEdit(e); }}
                            className="block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[10px] font-medium text-white transition hover:opacity-90"
                            style={{ backgroundColor: e.color }}
                            title={e.title}
                          >
                            {e.title}
                          </button>
                        ))}
                        {dayEvents.length > 2 && (
                          <p className="px-1 text-[9px] font-medium text-accent">
                            +{dayEvents.length - 2} more
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Upcoming events sidebar */}
          {upcomingEvents.length > 0 && (
            <div className="w-80 hidden lg:flex flex-col rounded-2xl border border-edge bg-surface">
              <div className="border-b border-edge px-4 py-3">
                <h3 className="text-sm font-semibold">Upcoming Events</h3>
              </div>
              <div className="flex-1 overflow-y-auto space-y-2 p-3">
                {upcomingEvents.map((event) => (
                  <button
                    key={event._id}
                    onClick={() => openEdit(event)}
                    className="w-full text-left p-3 rounded-lg border border-edge bg-surface hover:bg-surface-2 hover:border-accent/30 transition group"
                  >
                    <div className="flex items-start gap-2">
                      <span className="mt-1 h-2 w-2 rounded-full flex-shrink-0" style={{ backgroundColor: event.color }} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate group-hover:text-accent transition">{event.title}</p>
                        <p className="text-xs text-muted mt-0.5">
                          {new Date(event.start).toLocaleDateString()} at {formatTime(event.start)}
                        </p>
                        {event.attendees?.length > 0 && (
                          <div className="flex items-center gap-1 mt-2">
                            {event.attendees.slice(0, 3).map((a) => (
                              <Avatar key={a._id} user={a} size={16} />
                            ))}
                            {event.attendees.length > 3 && (
                              <span className="text-[10px] text-muted">+{event.attendees.length - 3}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <EventModal
        open={open}
        onClose={() => setOpen(false)}
        editing={editing}
        defaultDate={defaultDate}
        onCreate={createEvent}
        onUpdate={updateEvent}
        onDelete={deleteEvent}
        members={members}
      />

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Delete event?"
        message={confirmDelete ? `"${confirmDelete.title}" will be permanently deleted.` : ''}
        onConfirm={confirmDeleteEvent}
      />
    </div>
  );
}

function EventModal({ open, onClose, editing, defaultDate, onCreate, onUpdate, onDelete, members }) {
  const [form, setForm] = useState({ title: '', description: '', start: '', end: '', color: '#6366f1', attendees: [] });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      if (editing) {
        setForm({
          title: editing.title,
          description: editing.description,
          start: editing.start.slice(0, 16),
          end: editing.end.slice(0, 16),
          color: editing.color,
          attendees: (editing.attendees || []).map((a) => String(a._id || a)),
        });
      } else {
        const base = defaultDate ? new Date(defaultDate) : new Date();
        base.setHours(9, 0, 0, 0);
        const end = new Date(base);
        end.setHours(10, 0, 0, 0);
        setForm({
          title: '',
          description: '',
          start: toLocalInput(base),
          end: toLocalInput(end),
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          attendees: [],
        });
      }
    }
  }, [open, editing, defaultDate]);

  const toLocalInput = (d) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const submit = async () => {
    if (!form.title.trim() || !form.start || !form.end) return toast.error('Title, start and end are required');
    setLoading(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        start: new Date(form.start).toISOString(),
        end: new Date(form.end).toISOString(),
        color: form.color,
        attendees: form.attendees,
      };
      if (editing) {
        await onUpdate(editing._id, payload);
        toast.success('Event updated');
      } else {
        await onCreate(payload);
        toast.success('Event scheduled');
      }
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleAttendee = (id) =>
    setForm((f) => ({ ...f, attendees: f.attendees.includes(id) ? f.attendees.filter((a) => a !== id) : [...f.attendees, id] }));

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit event' : 'Schedule event'}
      footer={
        <>
          {editing && (
            <Button variant="danger" className="mr-auto" size="sm" onClick={() => onDelete(editing).then(onClose)}>
              <Trash2 size={14} /> Delete
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={loading} onClick={submit}>{editing ? 'Save' : 'Create'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          {COLORS.map((c) => (
            <button key={c} onClick={() => setForm((f) => ({ ...f, color: c }))} className={cn('h-6 w-6 rounded-full transition', form.color === c && 'ring-2 ring-offset-2 ring-accent')} style={{ backgroundColor: c }} />
          ))}
        </div>
        <Field label="Title">
          <Input autoFocus value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="e.g. Weekly sync" />
        </Field>
        <Field label="Description">
          <Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Agenda…" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts">
            <Input type="datetime-local" value={form.start} onChange={(e) => setForm((f) => ({ ...f, start: e.target.value }))} />
          </Field>
          <Field label="Ends">
            <Input type="datetime-local" value={form.end} onChange={(e) => setForm((f) => ({ ...f, end: e.target.value }))} />
          </Field>
        </div>
        <Field label="Attendees">
          <div className="flex flex-wrap gap-1.5">
            {members.map((m) => (
              <button
                key={m.user.id}
                onClick={() => toggleAttendee(m.user.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs transition',
                  form.attendees.includes(m.user.id) ? 'border-accent bg-accent-soft text-accent' : 'border-edge text-muted hover:bg-surface-2'
                )}
              >
                <Avatar user={m.user} size={16} />
                {m.user.name}
              </button>
            ))}
          </div>
        </Field>
      </div>
    </Modal>
  );
}
