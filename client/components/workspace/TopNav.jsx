'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, Briefcase, Plus } from 'lucide-react';
import Button from '../ui/Button';
import { cn } from '../../lib/utils';

export default function TopNav({ title, subtitle, onNew, backTo = '/chat', right }) {
  const router = useRouter();
  return (
    <div className="flex h-14 shrink-0 items-center gap-3 border-b border-edge bg-surface px-4">
      <button onClick={() => router.push(backTo)} className="rounded-lg p-2 text-muted transition hover:bg-surface-3" title="Back">
        <ArrowLeft size={18} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{title}</p>
        {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
      </div>
      {right}
      {onNew && (
        <Button size="sm" onClick={onNew}>
          <Plus size={15} /> New
        </Button>
      )}
    </div>
  );
}

export function WorkspaceNav({ tabs, active, onChange, memberRole }) {
  return (
    <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-edge bg-surface px-3 no-scrollbar">
      {tabs.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          onClick={() => onChange(key)}
          className={cn(
            'flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium transition',
            active === key ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-main'
          )}
        >
          <Icon size={15} />
          {label}
        </button>
      ))}
      {memberRole === 'owner' && (
        <button className="ml-auto hidden px-2 text-xs text-muted sm:block">Owner</button>
      )}
    </div>
  );
}
