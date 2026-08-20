'use client';

import { useRouter } from 'next/navigation';
import {
  LayoutDashboard, MessageSquareText, ClipboardList, ListChecks, UserCheck,
  Users, Settings, ChevronDown, X,
} from 'lucide-react';
import Avatar from '../ui/Avatar';
import { useAuthStore } from '../../lib/stores/authStore';
import { cn } from '../../lib/utils';

const NAV_ITEMS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, color: 'text-sky-400 bg-sky-500/10' },
  { key: 'all-tasks', label: 'All Tasks', icon: ClipboardList, color: 'text-amber-400 bg-amber-500/10' },
  { key: 'my-tasks', label: 'My Tasks', icon: UserCheck, color: 'text-emerald-400 bg-emerald-500/10' },
  { key: 'chat', label: 'Chat', icon: MessageSquareText, color: 'text-blue-400 bg-blue-500/10' },
  { key: 'members', label: 'Members', icon: Users, color: 'text-cyan-400 bg-cyan-500/10' },
];

export default function WorkspaceSidebar({ workspace, activeTab, onTabChange, open, onClose, counts }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  const badges = {
    'all-tasks': counts?.tasks,
    'my-tasks': counts?.tasks,
  };

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={onClose} />}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-[240px] flex-col border-r border-edge bg-surface transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="border-b border-edge px-3 py-3">
          <button
            onClick={() => router.push('/workspaces')}
            className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-surface-3"
            title="All workspaces"
          >
            <Avatar user={{ name: workspace?.name }} size={34} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{workspace?.name}</p>
              <p className="truncate text-[11px] text-muted">
                {workspace?.members?.length ?? 0} members
              </p>
            </div>
            <ChevronDown size={15} className="shrink-0 text-muted" />
          </button>
          <button onClick={onClose} className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs text-muted transition hover:bg-surface-3 lg:hidden">
            <X size={14} /> Close
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-4">
          <div>
            <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-muted">Workspace</p>
            <div className="space-y-0.5">
              {NAV_ITEMS.map(({ key, label, icon: Icon, color }) => {
                const badge = badges[key];
                return (
                  <button
                    key={key}
                    onClick={() => { onTabChange(key); onClose?.(); }}
                    className={activeTab === key ? 'nav-item-active' : 'nav-item-inactive'}
                  >
                    <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg', color)}>
                      <Icon size={15} />
                    </span>
                    <span className="flex-1 text-left">{label}</span>
                    {badge > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-white">
                        {badge > 99 ? '99+' : badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="border-t border-edge px-3 py-3">
          <button
            onClick={() => router.push('/me')}
            className="nav-item-inactive w-full"
          >
            <Settings size={18} />
            Settings
          </button>
          <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-surface-2 px-3 py-2.5">
            <Avatar user={user} size={32} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{user?.name}</p>
              <p className="truncate text-[10px] text-muted">{user?.username ? `@${user.username}` : 'Online'}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
