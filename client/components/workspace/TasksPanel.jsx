'use client';

import { useEffect, useState, useCallback } from 'react';
import { Plus, Clock, Paperclip, MessageSquare, ChevronDown, Send, Check, Undo2, X, Download, FileText, Loader2, ClipboardList, User as UserIcon } from 'lucide-react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import { Input, Textarea, Field } from '../ui/Input';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { useAuthStore } from '../../lib/stores/authStore';
import { toast } from '../ui/Toast';
import { cn, formatDate, timeAgo, fileURL, formatBytes } from '../../lib/utils';
import { api } from '../../lib/api';
import { EmptyState } from '../ui/EmptyState';
import ConfirmDialog from '../ui/ConfirmDialog';

const STATUS_META = {
  assigned: { label: 'Assigned', badge: 'bg-slate-400/10 text-slate-400' },
  in_progress: { label: 'In Progress', badge: 'bg-amber-400/10 text-amber-500' },
  submitted: { label: 'Awaiting review', badge: 'bg-violet-400/10 text-violet-400' },
  resubmitted: { label: 'Resubmitted', badge: 'bg-violet-400/10 text-violet-400' },
  changes_requested: { label: 'Changes needed', badge: 'bg-danger/10 text-danger' },
  completed: { label: 'Completed', badge: 'bg-success/10 text-success' },
};

const COLUMNS = [
  { key: 'assigned', label: 'Assigned', statuses: ['assigned'], dot: 'bg-slate-400' },
  { key: 'in_progress', label: 'In Progress', statuses: ['in_progress'], dot: 'bg-amber-400' },
  { key: 'submitted', label: 'Submitted', statuses: ['submitted', 'resubmitted', 'changes_requested'], dot: 'bg-violet-400' },
  { key: 'completed', label: 'Completed', statuses: ['completed'], dot: 'bg-success' },
];

const PRIORITY_STYLES = {
  high: 'text-danger bg-danger/10',
  medium: 'text-amber-500 bg-amber-500/10',
  low: 'text-success bg-success/10',
};

const FLOW_STEPS = [
  { key: 'assigned', label: 'Assigned' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'completed', label: 'Completed' },
];

function isReviewing(status) {
  return ['submitted', 'resubmitted', 'changes_requested'].includes(status);
}

function isDone(status) {
  return status === 'completed';
}

export default function TasksPanel({ scope = 'all' }) {
  const workspace = useWorkspaceStore((s) => s.workspace);
  const memberRole = useWorkspaceStore((s) => s.memberRole);
  const tasks = useWorkspaceStore((s) => s.tasks);
  const fetchTasks = useWorkspaceStore((s) => s.fetchTasks);
  const setTaskScope = useWorkspaceStore((s) => s.setTaskScope);
  const createTask = useWorkspaceStore((s) => s.createTask);
  const updateTask = useWorkspaceStore((s) => s.updateTask);
  const deleteTask = useWorkspaceStore((s) => s.deleteTask);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [prefill, setPrefill] = useState(null);
  const [selected, setSelected] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const isAdmin = memberRole === 'owner' || memberRole === 'admin';
  const mine = scope === 'mine';

  useEffect(() => {
    setTaskScope(scope);
    fetchTasks({ mine });
    const draft = useWorkspaceStore.getState().takeTaskDraft();
    if (draft && String(draft.workspaceId) === String(workspace?.id)) {
      setPrefill({
        title: draft.message?.text?.slice(0, 120) || 'Task from message',
        description: draft.message?.text ? `From a message in ${draft.conversationName || 'conversation'}` : '',
      });
      setModalOpen(true);
    }
  }, [fetchTasks, setTaskScope, workspace?.id, scope]);

  const remove = (task) => setConfirmDelete(task);

  const confirmDeleteTask = async () => {
    if (!confirmDelete) return;
    try {
      await deleteTask(confirmDelete._id);
      if (selected?._id === confirmDelete._id) setSelected(null);
      setConfirmDelete(null);
    } catch (err) {
      setConfirmDelete(null);
      toast.error(err.message);
    }
  };

  const total = tasks.length;
  const done = tasks.filter((t) => isDone(t.status)).length;
  const active = total - done;
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;
  const countBy = (statuses) => tasks.filter((t) => statuses.includes(t.status)).length;

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-edge bg-surface px-4 py-4 lg:px-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{mine ? 'My Tasks' : 'All Tasks'}</h1>
            <p className="mt-1 text-xs text-muted">
              {mine
                ? 'Tasks assigned to you — start, work and submit them for review.'
                : 'Team task board — from assignment to approval. Everyone sees the whole flow.'}
            </p>
          </div>
          {isAdmin && (
            <Button size="sm" onClick={() => { setEditing(null); setPrefill(null); setModalOpen(true); }}>
              <Plus size={15} /> New task
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatBox label="Total" value={total} />
          <StatBox label="Assigned" value={countBy(['assigned'])} />
          <StatBox label="In Progress" value={countBy(['in_progress'])} />
          <StatBox label="Awaiting review" value={countBy(['submitted', 'resubmitted', 'changes_requested'])} />
        </div>

        {total > 0 && (
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold">Progress</span>
              <span className="text-xs font-semibold text-accent">{completionRate}% · {done}/{total} done</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-surface-3">
              <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent/70 transition-all duration-500" style={{ width: `${completionRate}%` }} />
            </div>
          </div>
        )}
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={mine ? 'Nothing assigned to you yet' : 'No tasks yet'}
          description={
            isAdmin
              ? 'Create a task, assign it to a teammate and the whole workflow kicks off: Start → Submit → Review.'
              : 'Tasks assigned to you will show up here. Admins create and assign tasks.'
          }
          action={isAdmin ? <Button size="sm" onClick={() => setModalOpen(true)}><Plus size={15} /> Create a task</Button> : null}
        />
      ) : (
        <div className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((col) => {
              const items = tasks.filter((t) => col.statuses.includes(t.status));
              return (
                <div key={col.key} className="flex flex-col rounded-2xl border border-edge bg-surface-2/40">
                  <div className="flex items-center gap-2 border-b border-edge bg-surface/80 px-4 py-3 backdrop-blur-sm">
                    <span className={cn('h-2.5 w-2.5 rounded-full', col.dot)} />
                    <span className="text-sm font-semibold">{col.label}</span>
                    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-surface-3 text-[11px] font-bold text-muted">
                      {items.length}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-3">
                    {items.length === 0 ? (
                      <div className="flex items-center justify-center py-8 text-center">
                        <p className="text-xs text-muted">No tasks</p>
                      </div>
                    ) : (
                      items.map((t) => (
                        <TaskCard
                          key={t._id}
                          task={t}
                          onClick={() => setSelected(t)}
                          onDelete={isAdmin ? () => remove(t) : null}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <TaskModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        prefill={prefill}
        onCreate={async (data) => {
          await createTask(data);
          toast.success('Task created and assigned');
        }}
        onUpdate={async (data) => {
          await updateTask(editing._id, data);
          toast.success('Task updated');
        }}
        members={workspace?.members || []}
      />

      {selected && <TaskDetailModal taskId={selected._id} onClose={() => setSelected(null)} onEdited={() => setSelected(null)} onDeleted={() => { setSelected(null); }} />}

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Delete task?"
        message={confirmDelete ? `"${confirmDelete.title}" will be permanently deleted.` : ''}
        onConfirm={confirmDeleteTask}
      />
    </div>
  );
}

function StatBox({ label, value }) {
  return (
    <div className="rounded-xl bg-surface-2 px-3 py-2">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-lg font-bold">{value}</p>
    </div>
  );
}

function TaskCard({ task, onClick, onDelete }) {
  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && !isDone(task.status);
  const meta = STATUS_META[task.status] || STATUS_META.assigned;
  const reviewing = isReviewing(task.status);

  return (
    <div className="group cursor-pointer rounded-xl border border-edge bg-surface p-3 transition hover:border-accent/30 hover:shadow-soft" onClick={onClick}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className={cn('text-sm font-medium leading-tight', isDone(task.status) && 'text-muted line-through')}>{task.title}</p>
          {task.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{task.description}</p>}
        </div>
        {onDelete && (
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="shrink-0 rounded-lg p-1.5 text-muted opacity-0 transition hover:bg-danger/10 hover:text-danger group-hover:opacity-100"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className={cn('chip text-[11px]', PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.medium)}>
          {task.priority}
        </span>
        <span className={cn('chip text-[11px]', meta.badge)}>{meta.label}</span>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {task.dueDate && (
          <span className={cn('flex items-center gap-1 text-[11px]', overdue ? 'font-medium text-danger' : 'text-muted')}>
            <Clock size={11} /> {formatDate(task.dueDate)}
          </span>
        )}
        {task.attachments?.length > 0 && (
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <Paperclip size={11} /> {task.attachments.length}
          </span>
        )}
        {task.comments?.length > 0 && (
          <span className="flex items-center gap-1 text-[11px] text-muted">
            <MessageSquare size={11} /> {task.comments.length}
          </span>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-edge pt-2">
        <div className="flex min-w-0 items-center gap-2">
          {task.assignedTo ? (
            <>
              <Avatar user={task.assignedTo} size={20} />
              <span className="truncate text-[11px] text-muted">{task.assignedTo.name}</span>
            </>
          ) : (
            <span className="flex items-center gap-1.5 text-[11px] text-muted">
              <UserIcon size={13} /> Unassigned
            </span>
          )}
        </div>
        {reviewing && <ChevronDown size={14} className="shrink-0 rotate-[-90deg] text-muted" />}
      </div>
    </div>
  );
}

function FileUploader({ files, onChange, label = 'Add files' }) {
  const [uploading, setUploading] = useState(false);

  const upload = async (fileList) => {
    for (const file of Array.from(fileList || [])) {
      setUploading(true);
      try {
        const fd = new FormData();
        fd.append('file', file);
        const { file: uploaded } = await api.upload('/files', fd);
        onChange([...files, uploaded]);
      } catch {
        toast.error(`Could not upload ${file.name}`);
      } finally {
        setUploading(false);
      }
    }
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {files.map((f, i) => (
          <span key={`${f.id}-${i}`} className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-2 py-1 text-xs">
            <FileText size={12} className="text-muted" />
            <span className="max-w-[140px] truncate">{f.name}</span>
            <button onClick={() => onChange(files.filter((_, j) => j !== i))} className="text-muted hover:text-danger">
              <X size={12} />
            </button>
          </span>
        ))}
      </div>
      <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-edge bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted transition hover:border-accent/50 hover:text-main">
        {uploading ? <Loader2 size={12} className="animate-spin" /> : <Paperclip size={12} />}
        {uploading ? 'Uploading…' : label}
        <input type="file" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
      </label>
    </div>
  );
}

function TaskModal({ open, onClose, editing, prefill, onCreate, onUpdate, members }) {
  const user = useAuthStore((s) => s.user);
  const [form, setForm] = useState({ title: '', description: '', assignedTo: '', priority: 'medium', dueDate: '' });
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        title: editing?.title || prefill?.title || '',
        description: editing?.description || prefill?.description || '',
        assignedTo: editing?.assignedTo?._id || editing?.assignedTo || '',
        priority: editing?.priority || 'medium',
        dueDate: editing?.dueDate ? editing.dueDate.slice(0, 10) : '',
      });
      setAttachments(editing?.attachments || []);
    }
  }, [open, editing, prefill]);

  const submit = async () => {
    if (!form.title.trim()) return toast.error('Task title is required');
    setLoading(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        assignedTo: form.assignedTo || null,
        priority: form.priority,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        attachments,
      };
      if (editing) {
        await onUpdate(payload);
      } else {
        await onCreate(payload);
      }
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit task' : 'New task'}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button loading={loading} onClick={submit}>{editing ? 'Save changes' : 'Create task'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Title">
          <Input autoFocus value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="What needs to be done?" />
        </Field>
        <Field label="Description">
          <Textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Add details…" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Assignee">
            <select className="input" value={form.assignedTo} onChange={(e) => setForm((f) => ({ ...f, assignedTo: e.target.value }))}>
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select className="input" value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </Field>
        </div>
        <Field label="Due date">
          <Input type="date" value={form.dueDate} onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))} />
        </Field>
        <Field label="Attachments (optional)">
          <FileUploader files={attachments} onChange={setAttachments} />
        </Field>
      </div>
    </Modal>
  );
}

function TaskDetailModal({ taskId, onClose, onDeleted }) {
  const workspace = useWorkspaceStore((s) => s.workspace);
  const memberRole = useWorkspaceStore((s) => s.memberRole);
  const getTask = useWorkspaceStore((s) => s.getTask);
  const startTask = useWorkspaceStore((s) => s.startTask);
  const submitTask = useWorkspaceStore((s) => s.submitTask);
  const reviewTask = useWorkspaceStore((s) => s.reviewTask);
  const commentTask = useWorkspaceStore((s) => s.commentTask);
  const deleteTask = useWorkspaceStore((s) => s.deleteTask);
  const user = useAuthStore((s) => s.user);

  const [task, setTask] = useState(null);
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitNote, setSubmitNote] = useState('');
  const [submitFiles, setSubmitFiles] = useState([]);
  const [requesting, setRequesting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [comment, setComment] = useState('');
  const [commentFiles, setCommentFiles] = useState([]);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    try {
      setTask(await getTask(taskId));
    } catch (err) {
      toast.error(err.message);
      onClose();
    }
  }, [taskId, getTask, onClose]);

  useEffect(() => {
    load();
  }, [load]);

  if (!task) {
    return (
      <Modal open onClose={onClose} title="Task">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-accent" />
        </div>
      </Modal>
    );
  }

  const isAdmin = memberRole === 'owner' || memberRole === 'admin';
  const isAssignee = task.assignedTo && String(task.assignedTo._id || task.assignedTo) === String(user?.id);
  const meta = STATUS_META[task.status] || STATUS_META.assigned;
  const canSubmit = isAssignee && ['in_progress', 'changes_requested'].includes(task.status);
  const canReview = isAdmin && ['submitted', 'resubmitted'].includes(task.status);
  const overdue = task.dueDate && new Date(task.dueDate) < new Date() && !isDone(task.status);

  const run = async (fn, successMsg) => {
    setBusy(true);
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const doSubmit = () =>
    run(async () => {
      await submitTask(task._id, { note: submitNote, files: submitFiles });
    }, 'Task submitted for review');

  const doReview = (approve) =>
    run(async () => {
      await reviewTask(task._id, { approve, feedback });
      if (approve) setRequesting(false);
    }, approve ? 'Task approved' : 'Changes requested');

  const doComment = () =>
    run(async () => {
      await commentTask(task._id, { text: comment, files: commentFiles });
      setComment('');
      setCommentFiles([]);
    });

  const stepIndex = task.status === 'completed' ? 3 : task.status === 'in_progress' ? 1 : isReviewing(task.status) ? 2 : 0;

  return (
    <Modal open onClose={onClose} title="Task details" size="lg">
      <div className="space-y-5">
        {/* Title + meta */}
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn('chip', meta.badge)}>{meta.label}</span>
            <span className={cn('chip', PRIORITY_STYLES[task.priority] || PRIORITY_STYLES.medium)}>{task.priority}</span>
            {overdue && <span className="chip bg-danger/15 text-danger">Overdue</span>}
          </div>
          <h2 className="mt-2 text-lg font-bold leading-snug">{task.title}</h2>
          {task.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{task.description}</p>}

          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              {task.assignedTo ? (
                <>
                  <Avatar user={task.assignedTo} size={18} /> {task.assignedTo.name}
                </>
              ) : (
                'Unassigned'
              )}
            </span>
            <span className="flex items-center gap-1.5">
              <Avatar user={task.createdBy} size={18} /> Created by {task.createdBy.name}
            </span>
            {task.dueDate && (
              <span className={cn('flex items-center gap-1', overdue && 'font-medium text-danger')}>
                <Clock size={12} /> Due {formatDate(task.dueDate)}
              </span>
            )}
          </div>
        </div>

        {/* Workflow */}
        <div className="rounded-2xl border border-edge bg-surface-2/50 p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Workflow</p>
          <div className="flex items-center gap-1">
            {FLOW_STEPS.map((s, i) => (
              <div key={s.key} className="flex flex-1 items-center">
                <div className="flex flex-col items-center gap-1">
                  <span
                    className={cn(
                      'flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold transition',
                      i < stepIndex || isDone(task.status) ? 'bg-success text-white' : i === stepIndex ? 'bg-accent text-white' : 'bg-surface-3 text-muted'
                    )}
                  >
                    {i < stepIndex || isDone(task.status) ? <Check size={12} /> : i + 1}
                  </span>
                  <span className={cn('whitespace-nowrap text-[9px] font-medium', i === stepIndex ? 'text-accent' : 'text-muted')}>{s.label}</span>
                </div>
                {i < FLOW_STEPS.length - 1 && <div className={cn('mx-1 mb-4 h-0.5 flex-1 rounded', i < stepIndex ? 'bg-success' : 'bg-surface-3')} />}
              </div>
            ))}
          </div>

          {task.status === 'changes_requested' && task.feedback && (
            <div className="mt-3 rounded-xl border border-danger/30 bg-danger/5 p-3">
              <p className="text-xs font-semibold text-danger">Changes requested</p>
              <p className="mt-1 whitespace-pre-wrap text-sm">{task.feedback}</p>
              {task.reviewedBy && <p className="mt-1 text-[11px] text-muted">— {task.reviewedBy.name}</p>}
            </div>
          )}

          {/* Latest submission */}
          {task.submission && (
            <div className="mt-3 rounded-xl border border-edge bg-surface p-3">
              <p className="text-xs font-semibold text-main">Latest submission</p>
              {task.submission.note && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{task.submission.note}</p>}
              {task.submission.files?.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {task.submission.files.map((f, i) => (
                    <a key={`${f.id}-${i}`} href={fileURL(f.id, true)} download className="flex items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs transition hover:bg-surface-3">
                      <FileText size={13} className="shrink-0 text-accent" />
                      <span className="min-w-0 flex-1 truncate">{f.name}</span>
                      <span className="shrink-0 text-muted">{formatBytes(f.size)}</span>
                      <Download size={12} className="shrink-0 text-muted" />
                    </a>
                  ))}
                </div>
              )}
              <p className="mt-1.5 text-[11px] text-muted">
                Submitted by {task.submission.submittedBy?.name || 'Member'} · {timeAgo(task.submission.submittedAt)}
              </p>
            </div>
          )}

          {/* Task attachments */}
          {task.attachments?.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">Requirements & attachments</p>
              <div className="space-y-1.5">
                {task.attachments.map((f, i) => (
                  <a key={`${f.id}-${i}`} href={fileURL(f.id, true)} download className="flex items-center gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-xs transition hover:bg-surface-3">
                    <Paperclip size={13} className="shrink-0 text-accent" />
                    <span className="min-w-0 flex-1 truncate">{f.name}</span>
                    <Download size={12} className="shrink-0 text-muted" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="mt-4 space-y-3">
            {task.status === 'assigned' && isAssignee && (
              <Button loading={busy} onClick={() => run(() => startTask(task._id), 'Task started')}>
                Start task
              </Button>
            )}

            {canSubmit && !submitting && (
              <Button onClick={() => setSubmitting(true)}>
                <Send size={14} /> Submit for review
              </Button>
            )}

            {canSubmit && submitting && (
              <div className="rounded-xl border border-edge bg-surface p-3">
                <p className="text-sm font-semibold">Submit your work</p>
                <Textarea value={submitNote} onChange={(e) => setSubmitNote(e.target.value)} placeholder="Add a note about what you did…" className="mt-2" rows={3} />
                <div className="mt-2">
                  <FileUploader files={submitFiles} onChange={setSubmitFiles} label="Upload your deliverable files" />
                </div>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" loading={busy} onClick={doSubmit}>
                    <Send size={13} /> Submit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setSubmitting(false); setSubmitNote(''); setSubmitFiles([]); }}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            {canReview && !requesting && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" loading={busy} onClick={() => doReview(true)}>
                  <Check size={14} /> Approve
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setRequesting(true)}>
                  <Undo2 size={14} /> Request changes
                </Button>
              </div>
            )}

            {canReview && requesting && (
              <div className="rounded-xl border border-edge bg-surface p-3">
                <p className="text-sm font-semibold">What needs to change?</p>
                <Textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Explain what the assignee should adjust…" className="mt-2" rows={3} />
                <div className="mt-3 flex gap-2">
                  <Button size="sm" loading={busy} onClick={() => doReview(false)}>Send feedback</Button>
                  <Button size="sm" variant="ghost" onClick={() => setRequesting(false)}>Cancel</Button>
                </div>
              </div>
            )}

            {isAdmin && !isReviewing(task.status) && (
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)}>
                  Delete task
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Comments */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Comments · {task.comments?.length || 0}</p>
          <div className="max-h-56 space-y-2.5 overflow-y-auto">
            {task.comments?.length === 0 && <p className="text-sm text-muted">No comments yet. Ask questions or leave updates here.</p>}
            {task.comments?.map((c, i) => (
              <div key={i} className="flex gap-2.5">
                <Avatar user={c.user} size={28} />
                <div className="min-w-0 flex-1 rounded-xl bg-surface-2 px-3 py-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-semibold">{c.user?.name || 'Member'}</span>
                    <span className="text-[10px] text-muted">{timeAgo(c.createdAt)}</span>
                  </div>
                  {c.text && <p className="mt-0.5 whitespace-pre-wrap text-sm">{c.text}</p>}
                  {c.files?.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {c.files.map((f, j) => (
                        <a key={`${f.id}-${j}`} href={fileURL(f.id, true)} download className="flex items-center gap-1 rounded-lg bg-surface px-2 py-1 text-[11px] text-muted transition hover:text-main">
                          <FileText size={11} /> {f.name}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 rounded-xl border border-edge bg-surface-2/60 p-2.5">
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Write a comment…" rows={2} className="bg-surface" />
            <div className="mt-2 flex items-center justify-between gap-2">
              <FileUploader files={commentFiles} onChange={setCommentFiles} label="Attach files" />
              <Button size="sm" loading={busy} disabled={!comment.trim() && commentFiles.length === 0} onClick={doComment}>
                Comment
              </Button>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete task?"
        message={`"${task.title}" will be permanently deleted.`}
        loading={busy}
        onConfirm={() => run(async () => { await deleteTask(task._id); onDeleted(); }, 'Task deleted')}
      />
    </Modal>
  );
}
