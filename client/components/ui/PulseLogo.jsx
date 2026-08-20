import { cn } from '../../lib/utils';

export default function PulseLogo({ size = 'md', showText = true, className }) {
  const sizes = {
    sm: { icon: 28, text: 'text-sm' },
    md: { icon: 36, text: 'text-base' },
    lg: { icon: 44, text: 'text-lg' },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div
        className="relative flex shrink-0 items-center justify-center rounded-xl shadow-soft"
        style={{ width: s.icon, height: s.icon }}
      >
        <svg viewBox="0 0 40 40" fill="none" className="h-full w-full">
          <defs>
            <linearGradient id="pulse-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#2f81f7" />
              <stop offset="100%" stopColor="#1a55c0" />
            </linearGradient>
          </defs>
          <rect width="40" height="40" rx="10" fill="url(#pulse-grad)" />
          <path
            d="M10 20c2-4 4-4 6 0s4 4 6 0 4-4 6 0"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity="0.9"
          />
          <circle cx="14" cy="18" r="1.5" fill="white" opacity="0.7" />
          <circle cx="20" cy="18" r="1.5" fill="white" opacity="0.7" />
          <circle cx="26" cy="18" r="1.5" fill="white" opacity="0.7" />
        </svg>
      </div>
      {showText && (
        <div className="min-w-0 leading-tight">
          <span className={cn('block font-bold tracking-tight', s.text)}>
            <span className="text-main">Pulse </span>
            <span className="bg-gradient-to-r from-[#2f81f7] to-[#1a55c0] bg-clip-text text-transparent">Chat</span>
          </span>
        </div>
      )}
    </div>
  );
}
