'use client';

import { useEffect, useRef } from 'react';
import { cn } from '../../lib/utils';

export const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '🎉', '👏', '😍', '🤔', '💯', '✅', '⭐', '🚀', '👀', '💡', '🙌', '😎', '🥳', '🤝', '💪', '🧠', '🎯'];

export default function EmojiPicker({ onPick, className }) {
  const ref = useRef(null);

  useEffect(() => {
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onPick(null);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [onPick]);

  return (
    <div ref={ref} className={cn('card absolute z-30 grid grid-cols-6 gap-1 rounded-2xl bg-surface p-2 shadow-lift animate-pop', className)}>
      {EMOJIS.map((e) => (
        <button
          key={e}
          onClick={() => onPick(e)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition hover:bg-surface-3"
        >
          {e}
        </button>
      ))}
    </div>
  );
}
