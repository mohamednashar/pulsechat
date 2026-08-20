'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Briefcase, Plus, Users, MessageSquareText, ClipboardList, StickyNote,
  CalendarDays, ArrowRight, Sparkles, FolderOpen,
} from 'lucide-react';
import AuthGuard from '../../components/ui/AuthGuard';
import PulseLogo from '../../components/ui/PulseLogo';
import CreateWorkspaceModal from '../../components/workspace/CreateWorkspaceModal';
import Avatar from '../../components/ui/Avatar';
import Button from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';
import { LoadingScreen } from '../../components/ui/EmptyState';
import { useAuthStore } from '../../lib/stores/authStore';
import { cn } from '../../lib/utils';

export default function WorkspacesPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const workspaces = useWorkspaceStore((s) => s.workspaces);
  const fetchWorkspaces = useWorkspaceStore((s) => s.fetchWorkspaces);
  const [createOpen, setCreateOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWorkspaces().finally(() => setLoading(false));
  }, [fetchWorkspaces]);

  return (
    <AuthGuard>
      <div className="workspace-gradient flex h-full flex-col">
        <header className="flex h-14 shrink-0 items-center gap-4 border-b border-edge bg-surface/80 px-6 backdrop-blur-sm">
          <PulseLogo size="sm" />
          <div className="h-5 w-px bg-edge" />
          <h1 className="text-sm font-semibold text-muted">Workspaces</h1>
          <div className="ml-auto flex items-center gap-3">
            <button
              onClick={() => router.push('/chat')}
              className="text-xs font-medium text-muted transition hover:text-accent"
            >
              Back to Chat
            </button>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus size={15} /> New workspace
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-5xl px-6 py-8">
            <div className="mb-8">
              <div className="mb-2 flex items-center gap-2">
                <Sparkles size={18} className="text-accent" />
                <span className="text-xs font-semibold uppercase tracking-wider text-accent">Team Command Center</span>
              </div>
              <h2 className="text-3xl font-bold tracking-tight">
                Welcome back, {user?.name?.split(' ')[0] || 'there'}
              </h2>
              <p className="mt-2 max-w-xl text-sm text-muted">
                Your workspaces bring chat, tasks, files, notes, and calendar together — everything your team needs in one place.
              </p>
            </div>

            {loading ? (
              <div className="flex justify-center py-16">
                <LoadingScreen label="Loading workspaces" />
              </div>
            ) : workspaces.length === 0 ? (
              <EmptyState
                icon={Briefcase}
                title="No workspaces yet"
                description="Create your first workspace to unlock team chat, shared tasks, notes, calendar and files — all in one professional hub."
                action={
                  <Button onClick={() => setCreateOpen(true)}>
                    <Plus size={16} /> Create your first workspace
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {workspaces.map((w) => {
                  const owner = w.members.find((m) => String(m.user.id) === String(w.owner));
                  return (
                    <button
                      key={w.id}
                      onClick={() => router.push(`/workspace/${w.id}`)}
                      className="stat-card group p-5 text-left"
                    >
                      <div className="flex items-start gap-3">
                        <Avatar user={{ name: w.name }} size={48} />
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-base font-bold transition-colors group-hover:text-accent">
                            {w.name}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs text-muted">
                            {w.description || 'No description yet.'}
                          </p>
                        </div>
                        <ArrowRight
                          size={16}
                          className="mt-1 shrink-0 text-muted opacity-0 transition group-hover:opacity-100 group-hover:text-accent"
                        />
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        <span className="chip bg-surface-3 text-muted">
                          <Users size={11} /> {w.members.length} members
                        </span>
                        {owner && (
                          <span className="text-[11px] text-muted">by {owner.user.name}</span>
                        )}
                      </div>
                    </button>
                  );
                })}

                <button
                  onClick={() => setCreateOpen(true)}
                  className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-edge p-8 text-muted transition hover:border-accent/50 hover:text-accent"
                >
                  <Plus size={24} />
                  <span className="text-sm font-medium">Create workspace</span>
                </button>
              </div>
            )}

            <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {[
                { icon: MessageSquareText, label: 'Real-time chat', color: 'text-sky-400 bg-sky-500/10' },
                { icon: ClipboardList, label: 'Tasks & Kanban', color: 'text-amber-400 bg-amber-500/10' },
                { icon: FolderOpen, label: 'Shared files', color: 'text-emerald-400 bg-emerald-500/10' },
                { icon: StickyNote, label: 'Team notes', color: 'text-violet-400 bg-violet-500/10' },
                { icon: CalendarDays, label: 'Team calendar', color: 'text-rose-400 bg-rose-500/10' },
              ].map(({ icon: Icon, label, color }) => (
                <div key={label} className="flex items-center gap-2.5 rounded-xl border border-edge bg-surface px-3 py-3 text-xs font-medium">
                  <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', color)}>
                    <Icon size={15} />
                  </span>
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <CreateWorkspaceModal open={createOpen} onClose={() => setCreateOpen(false)} />
    </AuthGuard>
  );
}
