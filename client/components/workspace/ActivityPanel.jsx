'use client';

import { useEffect } from 'react';
import { Activity as ActivityIcon, ClipboardList, StickyNote, CalendarDays, FolderOpen, UserPlus, UserMinus, Briefcase, Trash2 } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { timeAgo } from '../../lib/utils';
import { EmptyState } from '../ui/EmptyState';

const ICONS = {
  'task.created': { icon: ClipboardList, cls: 'text-amber-500 bg-amber-500/10' },
  'task.completed': { icon: ClipboardList, cls: 'text-success bg-success/10' },
  'task.deleted': { icon: Trash2, cls: 'text-danger bg-danger/10' },
  'note.created': { icon: StickyNote, cls: 'text-sky-500 bg-sky-500/10' },
  'note.deleted': { icon: StickyNote, cls: 'text-danger bg-danger/10' },
  'event.created': { icon: CalendarDays, cls: 'text-violet-500 bg-violet-500/10' },
  'event.deleted': { icon: CalendarDays, cls: 'text-danger bg-danger/10' },
  'file.uploaded': { icon: FolderOpen, cls: 'text-emerald-500 bg-emerald-500/10' },
  'file.deleted': { icon: FolderOpen, cls: 'text-danger bg-danger/10' },
  'member.joined': { icon: UserPlus, cls: 'text-brand-500 bg-brand-500/10' },
  'member.removed': { icon: UserMinus, cls: 'text-danger bg-danger/10' },
  'workspace.created': { icon: Briefcase, cls: 'text-brand-500 bg-brand-500/10' },
  'workspace.updated': { icon: Briefcase, cls: 'text-brand-500 bg-brand-500/10' },
};

const LABELS = {
  'task.created': 'created a task',
  'task.completed': 'completed a task',
  'task.deleted': 'deleted a task',
  'note.created': 'created a note',
  'note.deleted': 'deleted a note',
  'event.created': 'scheduled an event',
  'event.deleted': 'deleted an event',
  'file.uploaded': 'uploaded a file',
  'file.deleted': 'deleted a file',
  'member.joined': 'added a member',
  'member.removed': 'removed a member',
  'workspace.created': 'created the workspace',
  'workspace.updated': 'updated the workspace',
};

export default function ActivityPanel() {
  const activities = useWorkspaceStore((s) => s.activities);
  const fetchActivity = useWorkspaceStore((s) => s.fetchActivity);

  useEffect(() => {
    fetchActivity();
  }, [fetchActivity]);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-edge px-4 py-3">
        <h2 className="text-base font-semibold">Activity overview</h2>
        <p className="text-xs text-muted">Everything happening in this workspace.</p>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {activities.length === 0 ? (
          <EmptyState icon={ActivityIcon} title="No activity yet" description="Tasks, notes, files and members will show up here." />
        ) : (
          <div className="relative mx-auto max-w-2xl space-y-1 border-l border-edge pl-6">
            {activities.map((a) => {
              const def = ICONS[a.action] || { icon: ActivityIcon, cls: 'bg-surface-3 text-muted' };
              const Icon = def.icon;
              return (
                <div key={a._id} className="relative pb-4">
                  <div className={`absolute -left-[31px] flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-surface ${def.cls}`}>
                    <Icon size={12} />
                  </div>
                  <div className="flex items-start gap-3">
                    <Avatar user={a.actor} size={30} />
                    <div className="min-w-0">
                      <p className="text-sm">
                        <span className="font-semibold">{a.actor?.name}</span>{' '}
                        <span className="text-muted">{LABELS[a.action] || a.action}</span>{' '}
                        {a.target && <span className="font-medium">“{a.target}”</span>}
                      </p>
                      <p className="text-xs text-muted">{timeAgo(a.createdAt)}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
