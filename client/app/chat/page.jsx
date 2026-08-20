'use client';

import { MessageSquareText } from 'lucide-react';
import { EmptyState } from '../../components/ui/EmptyState';

export default function ChatEmpty() {
  return (
    <div className="flex h-full items-center justify-center">
      <EmptyState
        icon={MessageSquareText}
        title="Your conversations live here"
        description="Pick a chat from the sidebar, search for people, or start a new group conversation."
      />
    </div>
  );
}
