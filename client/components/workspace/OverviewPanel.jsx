'use client';

import { useEffect } from 'react';
import {
  Users, MessageSquareText, ClipboardList, ArrowRight, CheckCircle2,
  Circle, Send, Clock, AlertCircle,
} from 'lucide-react';
import Avatar from '../ui/Avatar';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { useChatStore } from '../../lib/stores/chatStore';
import { useAuthStore } from '../../lib/stores/authStore';
import { timeAgo, cn } from '../../lib/utils';

const STATUS_META = {
  assigned: { label: 'Assigned', badge: 'bg-slate-400/10 text-slate-400' },
  in_progress: { label: 'In Progress', badge: 'bg-amber-400/10 text-amber-500' },
  submitted: { label: 'Awaiting review', badge: 'bg-violet-400/10 text-violet-400' },
  resubmitted: { label: 'Resubmitted', badge: 'bg-violet-400/10 text-violet-400' },
  changes_requested: { label: 'Changes needed', badge: 'bg-danger/10 text-danger' },
  completed: { label: 'Completed', badge: 'bg-success/10 text-success' },
};

export default function OverviewPanel({ onNavigate }) {
  const user = useAuthStore((s) => s.user);
  const workspace = useWorkspaceStore((s) => s.workspace);
  const tasks = useWorkspaceStore((s) => s.tasks);
  const fetchTasks = useWorkspaceStore((s) => s.fetchTasks);
  const loadMessages = useChatStore((s) => s.loadMessages);
  const messages = useChatStore((s) => s.messages);

  useEffect(() => {
    fetchTasks({ mine: false });
    if (workspace?.conversationId) loadMessages(workspace.conversationId);
  }, [fetchTasks, loadMessages, workspace?.conversationId]);

  if (!workspace) return null;

  const chatMessages = messages[workspace.conversationId] || [];
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'completed').length;
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;
  const countBy = (statuses) => tasks.filter((t) => statuses.includes(t.status)).length;
  const myTasks = tasks.filter(
    (t) => t.status !== 'completed' && String(t.assignedTo?._id || t.assignedTo) === String(user?.id)
  );
  const needsAttention = tasks.filter((t) => t.status === 'changes_requested');

  const perMember = workspace.members.map((m) => ({
    member: m,
    assigned: tasks.filter((t) => String(t.assignedTo?._id || t.assignedTo) === String(m.user.id)).length,
    done: tasks.filter(
      (t) => t.status === 'completed' && String(t.assignedTo?._id || t.assignedTo) === String(m.user.id)
    ).length,
  }));

  return (
    <div className="h-full overflow-y-auto p-4 lg:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Workspace header */}
        <div className="overflow-hidden rounded-2xl border border-edge bg-surface shadow-soft">
          <div className="workspace-gradient flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-2xl font-bold text-accent">
              {workspace.name?.[0]?.toUpperCase() || 'W'}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-bold">{workspace.name}</h1>
              <p className="mt-0.5 line-clamp-2 text-sm text-muted">
                {workspace.description || 'A project workspace on PulseChat'}
              </p>
              <button
                onClick={() => onNavigate?.('members')}
                className="mt-2 flex items-center gap-2 text-xs text-muted transition hover:text-main"
              >
                <div className="flex -space-x-2">
                  {workspace.members.slice(0, 6).map((m) => (
                    <Avatar key={m.user.id} user={m.user} size={24} className="ring-2 ring-surface" />
                  ))}
                </div>
                {workspace.members.length} members
              </button>
            </div>
            <div className="flex shrink-0 gap-2">
              <button onClick={() => onNavigate?.('chat')} className="btn-ghost !rounded-xl !px-3 !py-2 text-sm">
                <MessageSquareText size={15} /> Chat
              </button>
              <button onClick={() => onNavigate?.('my-tasks')} className="btn-ghost !rounded-xl !px-3 !py-2 text-sm">
                <ClipboardList size={15} /> My tasks
              </button>
            </div>
          </div>

          {/* Progress strip */}
          <div className="grid grid-cols-2 gap-3 border-t border-edge p-4 sm:grid-cols-4">
            <MiniStat label="Total tasks" value={total} />
            <MiniStat label="In progress" value={countBy(['in_progress'])} />
            <MiniStat label="Awaiting review" value={countBy(['submitted', 'resubmitted', 'changes_requested'])} />
            <MiniStat label="Completed" value={done} tone="success" />
          </div>
          {total > 0 && (
            <div className="px-4 pb-4">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold">Overall progress</span>
                <span className="font-semibold text-accent">{completionRate}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent/70 transition-all duration-500" style={{ width: `${completionRate}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Alerts */}
        {needsAttention.length > 0 && (
          <div className="flex items-center gap-3 rounded-2xl border border-danger/30 bg-danger/5 px-4 py-3">
            <AlertCircle size={18} className="shrink-0 text-danger" />
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-semibold text-danger">{needsAttention.length} task{needsAttention.length > 1 ? 's' : ''}</span>{' '}
              <span className="text-muted">need{needsAttention.length === 1 ? 's' : ''} changes — check the Submitted column.</span>
            </p>
            <button onClick={() => onNavigate?.('all-tasks')} className="chip shrink-0 bg-danger/10 text-danger transition hover:bg-danger hover:text-white">
              Review
            </button>
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-2">
          {/* My tasks */}
          <div className="widget-card">
            <div className="widget-header">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <ClipboardList size={16} className="text-accent" /> My Tasks
              </h3>
              <button onClick={() => onNavigate?.('my-tasks')} className="text-xs font-medium text-accent hover:underline">
                View all
              </button>
            </div>
            <div className="flex-1 space-y-2 p-4">
              {myTasks.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">Nothing assigned to you right now.</p>
              ) : (
                myTasks.slice(0, 6).map((t) => {
                  const meta = STATUS_META[t.status] || STATUS_META.assigned;
                  const overdue = t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'completed';
                  return (
                    <button
                      key={t._id}
                      onClick={() => onNavigate?.('all-tasks')}
                      className="flex w-full items-center gap-3 rounded-xl border border-edge bg-surface-2 px-3 py-2.5 text-left transition hover:border-accent/30"
                    >
                      <span className={t.status === 'completed' ? 'text-success' : 'text-muted'}>
                        {t.status === 'completed' ? <CheckCircle2 size={15} /> : <Circle size={15} />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={cn('truncate text-sm', t.status === 'completed' && 'text-muted line-through')}>{t.title}</p>
                        <p className={cn('mt-0.5 flex items-center gap-1 text-[11px]', overdue ? 'text-danger' : 'text-muted')}>
                          <Clock size={10} />
                          {overdue ? 'Overdue' : t.dueDate ? timeAgo(t.dueDate) : 'No due date'}
                        </p>
                      </div>
                      <span className={cn('chip shrink-0 text-[11px]', meta.badge)}>{meta.label}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Team load */}
          <div className="widget-card">
            <div className="widget-header">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Users size={16} className="text-accent" /> Team Tasks
              </h3>
              <button onClick={() => onNavigate?.('members')} className="text-xs font-medium text-accent hover:underline">
                Members
              </button>
            </div>
            <div className="flex-1 space-y-2 p-4">
              {perMember.map(({ member, assigned, done: d }) => (
                <div key={member.user.id} className="flex items-center gap-3">
                  <Avatar user={member.user} size={30} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{member.user.name}</p>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-accent to-success transition-all duration-500"
                        style={{ width: `${assigned > 0 ? Math.round((d / assigned) * 100) : 0}%` }}
                      />
                    </div>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums text-muted">{d}/{assigned}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Workspace chat */}
        <div className="widget-card">
          <div className="widget-header">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <MessageSquareText size={16} className="text-accent" /> Workspace Chat
            </h3>
            <button onClick={() => onNavigate?.('chat')} className="text-xs font-medium text-accent hover:underline">
              Open chat
            </button>
          </div>
          <div className="divide-y divide-edge">
            {chatMessages.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted">No messages yet. Start the conversation!</p>
            ) : (
              chatMessages.slice(-5).map((msg) => (
                <div key={msg.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Avatar user={msg.sender} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-xs font-semibold">{msg.sender?.name || 'User'}</span>
                      <span className="text-[10px] text-muted">{timeAgo(msg.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-muted">
                      {msg.type === 'image' ? '📷 Photo' : msg.type === 'file' ? '📎 File' : msg.type === 'voice' ? '🎤 Voice message' : msg.text || ''}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
          <button
            onClick={() => onNavigate?.('chat')}
            className="flex items-center justify-center gap-2 border-t border-edge py-3 text-xs font-medium text-accent transition hover:bg-accent/5"
          >
            <Send size={13} /> Go to workspace chat <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, tone }) {
  return (
    <div className="rounded-xl bg-surface-2 px-3 py-2">
      <p className="text-xs text-muted">{label}</p>
      <p className={cn('text-lg font-bold', tone === 'success' && 'text-success')}>{value}</p>
    </div>
  );
}
