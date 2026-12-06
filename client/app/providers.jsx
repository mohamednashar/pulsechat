'use client';

import { useEffect } from 'react';
import { ThemeProvider } from 'next-themes';
import { useAuthStore } from '../lib/stores/authStore';
import { useChatStore } from '../lib/stores/chatStore';
import { useWorkspaceStore } from '../lib/stores/workspaceStore';
import { useNotificationStore } from '../lib/stores/notificationStore';

export default function Providers({ children }) {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const user = useAuthStore((s) => s.user);
  const chatInit = useChatStore((s) => s.init);
  const workspaceInit = useWorkspaceStore((s) => s.init);
  const notifInit = useNotificationStore((s) => s.init);

  useEffect(() => {
    chatInit();
    bootstrap().then((u) => {
      if (u) {
        workspaceInit();
        notifInit();
        useNotificationStore.getState().fetch();
        if ('Notification' in window && Notification.permission === 'default') {
          setTimeout(() => Notification.requestPermission(), 3000);
        }
      }
    });
  }, [bootstrap, chatInit, workspaceInit, notifInit]);

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      {children}
    </ThemeProvider>
  );
}
