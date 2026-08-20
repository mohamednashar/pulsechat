'use client';

import { useEffect } from 'react';
import { BarChart3, MessageSquareText, ClipboardList, FolderOpen, CalendarDays } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { useWorkspaceStore } from '../../lib/stores/workspaceStore';

export default function StatsPanel() {
  const stats = useWorkspaceStore((s) => s.stats);
  const fetchStats = useWorkspaceStore((s) => s.fetchStats);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  if (!stats) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">Loading statistics…</div>
    );
  }

  const maxMessages = Math.max(1, ...(stats.memberMessages || []).map((m) => m.messages));
  const maxDay = Math.max(1, ...(stats.messagesPerDay || []).map((d) => d.count));

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-edge px-4 py-3">
        <h2 className="text-base font-semibold">Group statistics</h2>
        <p className="text-xs text-muted">Message activity and productivity across the workspace.</p>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard icon={MessageSquareText} label="Messages" value={stats.totalMessages} />
            <StatCard icon={ClipboardList} label="Tasks done" value={`${stats.tasks.done}/${stats.tasks.total}`} />
            <StatCard icon={FolderOpen} label="Shared files" value={stats.files} />
            <StatCard icon={CalendarDays} label="Events" value={stats.events} />
          </div>

          <div className="card bg-surface p-5">
            <h3 className="mb-4 text-sm font-semibold">Messages per member</h3>
            <div className="space-y-3">
              {stats.memberMessages.map((m) => (
                <div key={m.user.id} className="flex items-center gap-3">
                  <Avatar user={m.user} size={30} />
                  <span className="w-32 truncate text-sm">{m.user.name}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-surface-3">
                    <div className="flex h-full items-center justify-end rounded-full bg-gradient-to-r from-brand-500 to-violet-500 pr-2 transition-all duration-700" style={{ width: `${Math.max(4, (m.messages / maxMessages) * 100)}%` }}>
                      {m.messages > 0 && <span className="text-[10px] font-bold text-white">{m.messages}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card bg-surface p-5">
            <h3 className="mb-4 text-sm font-semibold">Daily message activity</h3>
            {stats.messagesPerDay.length === 0 ? (
              <p className="text-sm text-muted">No messages yet.</p>
            ) : (
              <div className="flex h-36 items-end gap-1">
                {stats.messagesPerDay.slice(-45).map((d) => (
                  <div key={d._id} className="group relative flex-1" title={`${d._id}: ${d.count} messages`}>
                    <div
                      className="w-full rounded-t bg-brand-500/60 transition group-hover:bg-brand-500"
                      style={{ height: `${Math.max(5, (d.count / maxDay) * 100)}%` }}
                    />
                  </div>
                ))}
              </div>
            )}
            {stats.messagesPerDay.length > 0 && (
              <p className="mt-2 text-xs text-muted">
                {stats.messagesPerDay[0]?._id} → {stats.messagesPerDay[stats.messagesPerDay.length - 1]?._id}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="card bg-surface p-4">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
        <Icon size={17} />
      </div>
      <p className="mt-3 text-2xl font-bold">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}
