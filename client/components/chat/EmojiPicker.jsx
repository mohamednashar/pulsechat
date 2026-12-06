'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';

const CATEGORIES = [
  { name: 'Smileys', icon: '😀', emojis: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '😮‍💨', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '🥸', '😎', '🤓', '🧐'] },
  { name: 'Gestures', icon: '👋', emojis: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '💪', '🦾', '🦿'] },
  { name: 'Hearts', icon: '❤️', emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟', '♥️'] },
  { name: 'Objects', icon: '🔥', emojis: ['🔥', '✨', '🌟', '💫', '⚡', '💥', '🎉', '🎊', '🎈', '🎯', '💯', '🏆', '🥇', '🥈', '🥉', '⚽', '🏀', '🏈', '🎸', '🎮', '🎲', '🧩', '🎭', '🎨', '🎬', '🎤', '🎧', '🎵', '🎶', '🎹', '🎺', '🎻'] },
  { name: 'Animals', icon: '🐶', emojis: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🐤', '🐣', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞'] },
  { name: 'Food', icon: '🍔', emojis: ['🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍔', '🍟', '🍕', '🌮', '🌯', '🍣', '🍜', '🍝', '🍰', '🎂', '🍩', '🍪', '🍫', '🍬', '☕'] },
];

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

export default function EmojiPicker({ onPick, onClose, className, quickMode = false }) {
  const ref = useRef(null);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!quickMode) setTimeout(() => inputRef.current?.focus(), 50);
  }, [quickMode]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    if (!query) return null;
    return CATEGORIES.flatMap((c) => c.emojis).filter((e) => e.includes(query)).slice(0, 30);
  }, [query]);

  if (quickMode) {
    return (
      <div ref={ref} onPointerDown={(e) => e.stopPropagation()} className={cn('card absolute z-30 flex gap-1 rounded-2xl bg-surface p-1.5 shadow-lift animate-pop', className)}>
        {QUICK_REACTIONS.map((e) => (
          <button key={e} onClick={(ev) => { ev.stopPropagation(); onPick(e); }} className="flex h-9 w-9 items-center justify-center rounded-lg text-xl transition hover:bg-surface-3 hover:scale-110">{e}</button>
        ))}
      </div>
    );
  }

  return (
    <div ref={ref} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()} className={cn('card absolute z-30 flex w-72 flex-col rounded-2xl bg-surface shadow-lift animate-pop', className)}>
      <div className="flex items-center gap-1 border-b border-edge px-2 py-1.5">
        <Search size={14} className="shrink-0 text-muted" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search emoji…"
          className="w-full bg-transparent text-sm text-main outline-none placeholder:text-muted"
        />
        <button onClick={onClose} className="shrink-0 rounded p-0.5 text-muted transition hover:bg-surface-3 hover:text-main">
          <X size={14} />
        </button>
      </div>

      <div className="flex border-b border-edge px-1">
        {CATEGORIES.map((c, i) => (
          <button
            key={c.name}
            onClick={() => { setActiveTab(i); setQuery(''); }}
            className={cn('flex-1 py-1.5 text-center text-sm transition', activeTab === i && !query ? 'border-b-2 border-accent text-accent' : 'text-muted hover:text-main')}
            title={c.name}
          >
            {c.icon}
          </button>
        ))}
      </div>

      <div className="grid max-h-52 grid-cols-7 gap-0.5 overflow-y-auto p-1.5">
        {(filtered || CATEGORIES[activeTab].emojis).map((e) => (
          <button key={e} onClick={(ev) => { ev.stopPropagation(); onPick(e); }} className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition hover:bg-surface-3 hover:scale-110">{e}</button>
        ))}
      </div>
    </div>
  );
}
