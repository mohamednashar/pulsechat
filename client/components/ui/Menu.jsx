import { useState, useRef, useEffect, useCallback } from 'react';
import { cn } from '../../lib/utils';

export default function Menu({ trigger, children, align = 'right', width = 'w-56', className }) {
  const [open, setOpen] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const ref = useRef(null);
  const menuRef = useRef(null);

  const updatePosition = useCallback(() => {
    if (!menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.top;
    setFlipped(spaceBelow < rect.height + 8);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          ref={menuRef}
          className={cn(
            'card absolute z-40 overflow-hidden bg-surface p-1.5 animate-pop shadow-lift',
            flipped ? 'mb-1.5 bottom-full' : 'mt-1.5 top-full',
            align === 'right' ? 'right-0' : 'left-0',
            width,
            className
          )}
          onClick={() => setOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon: Icon, label, onClick, danger = false, disabled = false }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition',
        danger ? 'text-danger hover:bg-danger/10' : 'text-main hover:bg-surface-3',
        disabled && 'opacity-40 pointer-events-none'
      )}
    >
      {Icon && <Icon size={16} />}
      {label}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="my-1.5 h-px bg-edge" />;
}
