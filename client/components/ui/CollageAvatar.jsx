import { avatarColor, initials } from '../../lib/utils';
import { cn } from '../../lib/utils';

function Cell({ user, w, h, rounded }) {
  const name = user?.name || '?';
  const avatarId = user?.avatarId;
  const fontSize = h < 10 ? 8 : h < 14 ? 10 : 12;
  return (
    <div className="relative shrink-0 overflow-hidden" style={{ width: w, height: h }}>
      {avatarId ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/files/${avatarId}`}
          alt={name}
          className="h-full w-full object-cover"
          style={{ borderRadius: rounded }}
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center font-semibold text-white select-none"
          style={{ backgroundColor: avatarColor(name), fontSize, borderRadius: rounded }}
        >
          {initials(name)}
        </div>
      )}
    </div>
  );
}

export default function CollageAvatar({ members = [], size = 44, className }) {
  const list = members.filter(Boolean).slice(0, 4);
  if (list.length === 0) list.push({ name: '?' });

  const gap = Math.max(1, Math.round(size * 0.07));
  const inner = (size - gap) / 2;
  const radius = size / 6;

  if (list.length === 1) {
    return (
      <div className={cn('relative shrink-0 overflow-hidden rounded-full ring-1 ring-black/5', className)} style={{ width: size, height: size }}>
        <Cell user={list[0]} w={size} h={size} rounded="50%" />
      </div>
    );
  }

  if (list.length === 2) {
    return (
      <div
        className={cn('relative grid shrink-0 overflow-hidden rounded-full ring-1 ring-black/5', className)}
        style={{ width: size, height: size, gap, gridTemplateRows: '1fr 1fr' }}
      >
        {list.map((u) => (
          <Cell key={u.id || Math.random()} user={u} w={size} h={inner} rounded={radius} />
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn('relative grid shrink-0 overflow-hidden rounded-full ring-1 ring-black/5', className)}
      style={{ width: size, height: size, gap, gridTemplateColumns: 'repeat(2, 1fr)', gridTemplateRows: 'repeat(2, 1fr)' }}
    >
      {list.map((u) => (
        <Cell key={u.id || Math.random()} user={u} w={inner} h={inner} rounded={radius} />
      ))}
    </div>
  );
}
