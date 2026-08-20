import { avatarColor, initials } from '../../lib/utils';
import { cn } from '../../lib/utils';

export default function Avatar({ user, size = 40, showStatus = false, status, className }) {
  const name = user?.name || user?.displayName || '?';
  const avatarId = user?.avatarId;
  const colors = { text: { backgroundColor: avatarColor(name) } };
  const s = typeof size === 'number' ? `${size}px` : size;

  return (
    <div className={cn('relative shrink-0', className)} style={{ width: s, height: s }}>
      {avatarId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/files/${avatarId}`}
          alt={name}
          className="h-full w-full rounded-full object-cover ring-1 ring-black/5"
          style={{ width: s, height: s }}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center rounded-full text-white font-semibold select-none"
          style={{ ...colors.text, fontSize: size < 32 ? 10 : size < 48 ? 13 : 16 }}
        >
          {initials(name)}
        </div>
      )}
      {showStatus && (
        <span
          className={cn(
            'absolute bottom-0 right-0 block rounded-full ring-2 ring-surface',
            (status || user?.status) === 'online' ? 'bg-success' : 'bg-muted'
          )}
          style={{ width: size / 4 + 2, height: size / 4 + 2 }}
        />
      )}
    </div>
  );
}
