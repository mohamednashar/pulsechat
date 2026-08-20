'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, useRouter } from 'next/navigation';
import AuthGuard from '../../../components/ui/AuthGuard';
import WorkspaceShell from '../../../components/workspace/WorkspaceShell';
import ChatWindow from '../../../components/chat/ChatWindow';
import OverviewPanel from '../../../components/workspace/OverviewPanel';
import TasksPanel from '../../../components/workspace/TasksPanel';
import NotesPanel from '../../../components/workspace/NotesPanel';
import CalendarPanel from '../../../components/workspace/CalendarPanel';
import FilesPanel from '../../../components/workspace/FilesPanel';
import StatsPanel from '../../../components/workspace/StatsPanel';
import MembersPanel from '../../../components/workspace/MembersPanel';
import { useWorkspaceStore } from '../../../lib/stores/workspaceStore';
import { useChatStore } from '../../../lib/stores/chatStore';
import { getSocket } from '../../../lib/socket';
import { LoadingScreen } from '../../../components/ui/EmptyState';
import { toast } from '../../../components/ui/Toast';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';

export default function WorkspacePage() {
  const router = useRouter();
  const { id } = useParams();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState('overview');
  const workspace = useWorkspaceStore((s) => s.workspace);
  const memberRole = useWorkspaceStore((s) => s.memberRole);
  const counts = useWorkspaceStore((s) => s.counts);
  const fetchWorkspace = useWorkspaceStore((s) => s.fetchWorkspace);
  const leaveWorkspace = useWorkspaceStore((s) => s.leaveWorkspace);
  const deleteWorkspace = useWorkspaceStore((s) => s.deleteWorkspace);
  const init = useWorkspaceStore((s) => s.init);
  const chatInit = useChatStore((s) => s.init);
  const [notFound, setNotFound] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const VALID_TABS = ['overview', 'chat', 'tasks', 'all-tasks', 'my-tasks', 'files', 'notes', 'calendar', 'members', 'stats'];

  useEffect(() => {
    init();
    chatInit();
    const t = searchParams.get('tab');
    if (t && VALID_TABS.includes(t)) setTab(t);
    fetchWorkspace(id).catch(() => setNotFound(true));
    return () => leaveWorkspace();
  }, [id, init, chatInit, fetchWorkspace, leaveWorkspace, searchParams]);

  useEffect(() => {
    const socket = getSocket();
    const onDeleted = ({ workspaceId }) => {
      if (String(workspaceId) === String(id)) {
        toast.info('This workspace was deleted');
        router.replace('/workspaces');
      }
    };
    socket.on('workspace:deleted', onDeleted);
    return () => socket.off('workspace:deleted', onDeleted);
  }, [id, router]);

  const handleTabChange = useCallback((newTab) => {
    setTab(newTab);
    const url = newTab === 'overview' ? `/workspace/${id}` : `/workspace/${id}?tab=${newTab}`;
    router.replace(url, { scroll: false });
  }, [id, router]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteWorkspace();
      setConfirmDeleteOpen(false);
      toast.success('Workspace deleted');
      router.replace('/workspaces');
    } catch (err) {
      setConfirmDeleteOpen(false);
      toast.error(err.message);
      setDeleting(false);
    }
  };

  if (notFound) {
    return (
      <AuthGuard>
        <div className="flex h-full items-center justify-center text-muted">Workspace not found.</div>
      </AuthGuard>
    );
  }

  if (!workspace) {
    return (
      <AuthGuard>
        <div className="flex h-full items-center justify-center">
          <LoadingScreen label="Opening workspace" />
        </div>
      </AuthGuard>
    );
  }

  const showNewButton = ['tasks', 'all-tasks', 'my-tasks', 'notes', 'calendar', 'files'].includes(tab);

  return (
    <AuthGuard>
      <WorkspaceShell
        workspace={workspace}
        activeTab={tab}
        onTabChange={handleTabChange}
        counts={counts}
        memberRole={memberRole}
        onNew={showNewButton ? () => document.querySelector('[data-workspace-new]')?.click() : undefined}
        onDelete={() => setConfirmDeleteOpen(true)}
        deleting={deleting}
      >
        {tab === 'overview' && <OverviewPanel onNavigate={handleTabChange} />}
        {tab === 'chat' && <ChatWindow variant="workspace" conversationId={workspace.conversationId} />}
        {(tab === 'tasks' || tab === 'all-tasks') && <TasksPanel scope="all" />}
        {tab === 'my-tasks' && <TasksPanel scope="mine" />}
        {tab === 'notes' && <NotesPanel />}
        {tab === 'calendar' && <CalendarPanel />}
        {tab === 'files' && <FilesPanel />}
        {tab === 'stats' && <StatsPanel />}
        {tab === 'members' && <MembersPanel />}
      </WorkspaceShell>

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        title="Delete workspace?"
        message="This will permanently delete the workspace and everything in it (chat, tasks, notes, calendar, files). This cannot be undone."
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </AuthGuard>
  );
}
