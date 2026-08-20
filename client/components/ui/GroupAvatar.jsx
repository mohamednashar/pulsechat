import { fileURL, cn } from '../../lib/utils';
import CollageAvatar from './CollageAvatar';

export default function GroupAvatar({ conversation, size = 44, className }) {
  if (conversation?.avatarId) {
    return (
      <div className={cn('relative shrink-0 overflow-hidden rounded-full ring-1 ring-black/5', className)} style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fileURL(conversation.avatarId)} alt={conversation.name || ''} className="h-full w-full object-cover" />
      </div>
    );
  }
  return <CollageAvatar members={(conversation?.participants || []).map((p) => p.user)} size={size} className={className} />;
}
