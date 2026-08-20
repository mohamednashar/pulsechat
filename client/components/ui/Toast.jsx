'use client';

import { create } from 'zustand';
import { CheckCircle2, XCircle, Info } from 'lucide-react';
import { cn } from '../../lib/utils';

export const useToastStore = create((set) => ({
  toasts: [],
  add: (toast) => {
    const id = Date.now() + Math.random();
    set((s) => ({ toasts: [...s.toasts, { id, ...toast }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), toast.duration || 3500);
  },
  remove: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  success: (message) => useToastStore.getState().add({ type: 'success', message }),
  error: (message) => useToastStore.getState().add({ type: 'error', message }),
  info: (message) => useToastStore.getState().add({ type: 'info', message }),
};

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[70] flex w-full max-w-sm -translate-x-1/2 flex-col items-center gap-2 px-4">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            'card pointer-events-auto flex w-full items-center gap-3 bg-surface px-4 py-3 animate-fade-in shadow-lift',
            t.type === 'success' && 'border-success/40',
            t.type === 'error' && 'border-danger/40'
          )}
        >
          {t.type === 'success' && <CheckCircle2 size={18} className="shrink-0 text-success" />}
          {t.type === 'error' && <XCircle size={18} className="shrink-0 text-danger" />}
          {t.type === 'info' && <Info size={18} className="shrink-0 text-accent" />}
          <span className="text-sm">{t.message}</span>
        </div>
      ))}
    </div>
  );
}
