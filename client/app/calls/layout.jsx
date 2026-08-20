'use client';

import { useEffect, useState } from 'react';
import AuthGuard from '../../components/ui/AuthGuard';
import Sidebar from '../../components/chat/Sidebar';
import CallManager from '../../components/chat/CallManager';
import { useChatStore } from '../../lib/stores/chatStore';
import { useRouter } from 'next/navigation';

export default function CallsLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const fetchConversations = useChatStore((s) => s.fetchConversations);
  const router = useRouter();

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  return (
    <AuthGuard>
      <div className="flex h-full">
        <Sidebar
          open={sidebarOpen}
          setOpen={setSidebarOpen}
          onOpenConversation={(id) => router.push(`/chat/${id}`)}
        />
        <main className="relative flex min-w-0 flex-1 flex-col">{children}</main>
        <CallManager />
      </div>
    </AuthGuard>
  );
}
