'use client';

import { useState } from 'react';
import { Search, Plus, Menu, Trash2 } from 'lucide-react';
import Button from '../ui/Button';
import WorkspaceSidebar from './WorkspaceSidebar';

const TAB_TITLES = {
  overview: 'Overview',
  chat: 'Workspace Chat',
  tasks: 'All Tasks',
  'all-tasks': 'All Tasks',
  'my-tasks': 'My Tasks',
  files: 'Files',
  notes: 'Notes',
  calendar: 'Calendar',
  members: 'Members',
  stats: 'Analytics',
  activity: 'Activity',
};

export default function WorkspaceShell({
  workspace,
  activeTab,
  onTabChange,
  counts,
  memberRole,
  onNew,
  onDelete,
  deleting,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-full">
      <WorkspaceSidebar
        workspace={workspace}
        activeTab={activeTab}
        onTabChange={onTabChange}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        counts={counts}
      />
      <div className="workspace-gradient flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-4 border-b border-edge bg-surface/80 px-4 lg:px-6 backdrop-blur-sm">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-2 text-muted transition hover:bg-surface-3 lg:hidden"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <div className="flex-1">
            <h1 className="text-lg font-bold">{TAB_TITLES[activeTab] || 'Workspace'}</h1>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button className="hidden items-center gap-2 rounded-xl border border-edge bg-surface px-3 py-2 text-sm text-muted transition hover:border-accent/40 hover:bg-surface-2 sm:flex">
              <Search size={15} />
              Search
            </button>
            {onNew && (
              <Button size="sm" onClick={onNew}>
                <Plus size={15} /> New
              </Button>
            )}
            {memberRole === 'owner' && onDelete && (
              <button
                onClick={onDelete}
                disabled={deleting}
                title="Delete workspace"
                className="rounded-lg p-2 text-muted transition hover:bg-danger/10 hover:text-danger disabled:opacity-50"
              >
                <Trash2 size={17} />
              </button>
            )}
          </div>
        </header>
        <div className="min-h-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
