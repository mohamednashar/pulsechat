'use client';

import { useState, useEffect, useRef, memo } from 'react';
import { Check, CheckCheck, Pencil, Trash2, Reply, Smile, MoreVertical, Download, FileText, Image as ImageIcon, CircleCheckBig, Star, Forward, Globe, Bell, BarChart3, PhoneCall, PhoneMissed, X } from 'lucide-react';
import Avatar from '../ui/Avatar';
import Menu, { MenuItem, MenuSeparator } from '../ui/Menu';
import EmojiPicker from './EmojiPicker';
import VoicePlayer from './VoicePlayer';
import { useAuthStore } from '../../lib/stores/authStore';
import { api } from '../../lib/api';
import { cn, formatTime, fileURL, formatBytes, callSummary } from '../../lib/utils';

const SENDER_COLORS = ['text-green-400', 'text-pink-400', 'text-sky-400', 'text-amber-400', 'text-violet-400'];

function senderColor(name) {
  if (!name) return SENDER_COLORS[0];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return SENDER_COLORS[h % SENDER_COLORS.length];
}

function linkify(text) {
  if (!text) return null;
  const url = /(https?:\/\/[^\s<]+[^\s<.)])/g;
  const parts = text.split(url);
  return parts.map((part, i) =>
    url.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="underline decoration-1 underline-offset-2 hover:opacity-80 break-all">
        {part}
      </a>
    ) : (
      <span key={i} className="whitespace-pre-wrap break-words">{part}</span>
    )
  );
}

function StatusTicks({ message, othersCount, onClickReadBy }) {
  if (message.deleted || !message.mine) return null;
  if (message.readBy.length >= othersCount && othersCount > 0) {
    return (
      <button onClick={(e) => { e.stopPropagation(); onClickReadBy?.(); }} title="Read by" className="cursor-pointer rounded p-0 transition hover:opacity-80">
        <CheckCheck size={14} className="shrink-0 text-sky-400" />
      </button>
    );
  }
  if (othersCount > 0) return (
    <button onClick={(e) => { e.stopPropagation(); onClickReadBy?.(); }} title="Read by" className="cursor-pointer rounded p-0 transition hover:opacity-80">
      <CheckCheck size={14} className="shrink-0 opacity-60" />
    </button>
  );
  return <Check size={14} className="shrink-0 opacity-60" />;
}

function ReadByPopover({ messageId, onClose }) {
  const [readers, setReaders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { readBy } = await api.get(`/messages/${messageId}/read-by`);
        setReaders(readBy || []);
      } catch {} finally {
        setLoading(false);
      }
    })();
  }, [messageId]);

  return (
    <div className="absolute bottom-full left-0 z-50 mb-1 w-56 rounded-xl border border-edge bg-surface shadow-lg" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between border-b border-edge px-3 py-2">
        <span className="text-xs font-semibold">Read by</span>
        <button onClick={onClose} className="rounded p-0.5 text-muted transition hover:bg-surface-3 hover:text-main">
          <X size={13} />
        </button>
      </div>
      <div className="max-h-48 overflow-y-auto px-2 py-1.5">
        {loading ? (
          <p className="py-2 text-center text-xs text-muted">Loading…</p>
        ) : readers.length === 0 ? (
          <p className="py-2 text-center text-xs text-muted">Not read yet</p>
        ) : (
          readers.map((r) => (
            <div key={r._id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-surface-3">
              <Avatar user={r} size={24} />
              <span className="truncate text-xs font-medium">{r.name}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default memo(function MessageBubble({
  message, conversation, showSender, onReply, onReact, onEdit, onDelete, onSelect,
  onOpenImage, onCreateTask, onOpenUser, selected, focusHighlight, onToggleStar, onForward, onTranslate, onRemind, onVotePoll,
  onFocusMessage, variant = 'default',
}) {
  const user = useAuthStore((s) => s.user);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [readByOpen, setReadByOpen] = useState(false);
  const [swipeX, setSwipeX] = useState(0);
  const swipeRef = useRef({ startX: 0, tracking: false, swiped: false });
  const isWorkspace = variant === 'workspace' || conversation?.type === 'workspace';

  if (message.deleted) {
    return (
      <div className={cn('mx-auto flex max-w-[75%] justify-center px-3 py-1 text-xs text-muted/70 italic', message.mine ? 'mr-3' : 'ml-3')}>
        <div className={cn('rounded-xl bg-surface-3 px-4 py-2')}>This message was deleted</div>
      </div>
    );
  }

  if (message.type === 'call' && message.call) {
    const missed = message.call.status === 'missed';
    const Icon = missed ? PhoneMissed : PhoneCall;
    return (
      <div className="mx-auto flex max-w-[85%] items-center justify-center gap-1.5 px-3 py-1 text-xs">
        <Icon size={13} className={cn('shrink-0', missed ? 'text-danger' : 'text-muted')} />
        <span className={cn('font-medium', missed ? 'text-danger' : 'text-muted')}>{callSummary(message.call)}</span>
        <span className="shrink-0 opacity-60">{formatTime(message.createdAt)}</span>
      </div>
    );
  }

  const mine = message.mine;
  const otherCount = conversation?.participants?.filter((p) => p.user.id !== user.id).length || 0;
  const reactions = groupReactions(message.reactions || []);
  const myReactions = new Set((message.reactions || []).filter((r) => String(r.user) === String(user.id)).map((r) => r.emoji));

  const actions = (
    <div className="flex items-center gap-0.5">
      <ActionBtn title="Reply" onClick={onReply}><Reply size={13} /></ActionBtn>
      <ActionBtn title="React" onClick={() => setPickerOpen((o) => !o)}><Smile size={13} /></ActionBtn>
      {onCreateTask && <ActionBtn title="Create task" onClick={onCreateTask}><CircleCheckBig size={13} /></ActionBtn>}
      <Menu
        width="w-48"
        trigger={
          <span className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition hover:bg-surface-3 hover:text-main">
            <MoreVertical size={13} />
          </span>
        }
      >
        {message.type === 'text' && (
          <>
            <MenuItem icon={Reply} label="Reply" onClick={onReply} />
            {onCreateTask && <MenuItem icon={CircleCheckBig} label="Create a task" onClick={onCreateTask} />}
          </>
        )}
        <MenuItem icon={Star} label={message.starred ? 'Unstar' : 'Star'} onClick={() => onToggleStar?.(message)} />
        {message.type === 'text' && <MenuItem icon={Globe} label="Translate" onClick={() => onTranslate?.(message)} />}
        <MenuItem icon={Bell} label="Remind me" onClick={() => onRemind?.(message)} />
        <MenuItem icon={Forward} label="Forward" onClick={() => onForward?.(message)} />
        {mine && message.type === 'text' && (
          <MenuItem icon={Pencil} label="Edit" onClick={() => onEdit(message.text)} />
        )}
        {mine && (
          <>
            <MenuSeparator />
            <MenuItem icon={Trash2} label="Delete for everyone" danger onClick={onDelete} />
          </>
        )}
        {!mine && (
          <>
            <MenuSeparator />
            <MenuItem icon={Trash2} label="Delete for me" danger onClick={onDelete} />
          </>
        )}
      </Menu>
    </div>
  );

  const handlePointerDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipeRef.current = { startX: e.clientX, tracking: true, swiped: false };
  };
  const handlePointerMove = (e) => {
    if (!swipeRef.current.tracking) return;
    const dx = e.clientX - swipeRef.current.startX;
    if (dx > 50 && !swipeRef.current.swiped) {
      swipeRef.current.swiped = true;
      setSwipeX(50);
      onReply?.();
      setTimeout(() => setSwipeX(0), 150);
    }
    if (dx > 0) setSwipeX(Math.min(dx * 0.5, 60));
  };
  const handlePointerUp = () => {
    swipeRef.current.tracking = false;
    setSwipeX(0);
  };

  return (
    <div
      className={cn('group relative flex gap-2.5 px-3 py-0.5', mine && !isWorkspace ? 'flex-row-reverse' : 'flex-row', focusHighlight && 'rounded-xl bg-accent/10')}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{ transform: swipeX ? `translateX(${swipeX * 0.3}px)` : undefined, transition: swipeX ? 'none' : 'transform 0.15s ease' }}
    >
      {swipeX > 5 && (
        <div className="absolute -left-1 top-1/2 z-20 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-accent/20 text-accent transition-opacity">
          <Reply size={14} />
        </div>
      )}
      {(showSender && !mine) || isWorkspace ? (
        <button onClick={() => onOpenUser?.(message.sender)} className="mt-1 shrink-0 cursor-pointer rounded-full transition hover:opacity-80">
          <Avatar user={message.sender} size={30} />
        </button>
      ) : null}

      <div className={cn('relative max-w-[82%] sm:max-w-[72%]', mine && !isWorkspace ? 'items-end' : 'items-start')}>
        <div className={cn('flex', mine && !isWorkspace ? 'justify-end' : 'justify-start')}>
          {mine && !isWorkspace && <div className="flex items-end pr-1.5">{actions}</div>}
          <div
            onClick={() => onSelect(message)}
            className={cn(
              'relative rounded-2xl px-3.5 py-2 text-sm shadow-sm transition',
              isWorkspace
                ? 'rounded-xl border border-edge/60 border-l-[3px] border-l-accent/50 bg-surface text-main'
                : mine
                  ? 'bg-gradient-to-br from-[#1f6feb] to-[#1a55c0] text-white rounded-tr-md'
                  : 'bg-bubble text-main border border-edge/60 rounded-tl-md',
              selected && 'ring-2 ring-accent'
            )}
          >
            {((showSender && !mine) || isWorkspace) && (
              <p className={cn('mb-0.5 text-xs font-semibold', mine && isWorkspace ? 'text-accent' : senderColor(message.sender?.name))}>
                {message.sender.name}
              </p>
            )}

            {message.replyTo?.id && (
              <button
                onClick={(e) => { e.stopPropagation(); onFocusMessage?.(message.replyTo.id); }}
                className="mb-1.5 block w-full rounded-lg border-l-4 border-accent/60 bg-black/5 px-2.5 py-1.5 text-left text-xs opacity-90 hover:opacity-100"
              >
                <span className="font-semibold">{message.replyTo.sender}:</span> <span className="line-clamp-1">{message.replyTo.text}</span>
              </button>
            )}

            {message.type === 'image' && message.file && (
              <button onClick={(e) => { e.stopPropagation(); onOpenImage(message.file); }} className="block overflow-hidden rounded-xl">
                <img
                  src={fileURL(message.file.id)}
                  alt={message.file.name}
                  className="max-h-72 w-auto rounded-xl object-cover"
                  loading="lazy"
                />
              </button>
            )}

            {message.type === 'file' && message.file && (
              <a
                href={fileURL(message.file.id, true)}
                download
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-3 rounded-xl border border-white/20 bg-black/10 px-3 py-2.5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/20">
                  <FileText size={18} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{message.file.name}</p>
                  <p className="text-xs opacity-80">{formatBytes(message.file.size)}</p>
                </div>
                <Download size={16} className="ml-auto shrink-0 opacity-80" />
              </a>
            )}

            {message.type === 'voice' && message.file && (
              <div className="py-0.5"><VoicePlayer file={message.file} light={mine} /></div>
            )}

            {message.type === 'poll' && message.poll && <PollBubble message={message} mine={mine} onVote={(i) => onVotePoll?.(message, i)} />}

            {message.text && <div className={cn('text-[0.925rem] leading-relaxed', message.type !== 'text' && 'mt-1.5')}>{linkify(message.text)}</div>}

            <div className={cn('mt-0.5 flex items-center gap-1.5', mine && !isWorkspace ? 'justify-end' : 'justify-start')}>
              {message.starred && <Star size={11} className="fill-amber-300 text-amber-300" />}
              {message.editedAt && <span className="text-[10px] opacity-60">edited</span>}
              <span className="text-[10px] opacity-70">{formatTime(message.createdAt)}</span>
              <StatusTicks message={message} othersCount={otherCount} onClickReadBy={() => setReadByOpen((o) => !o)} />
              {readByOpen && <ReadByPopover messageId={message.id} onClose={() => setReadByOpen(false)} />}
            </div>
          </div>
          {!mine && !isWorkspace && <div className="flex items-end pl-1.5 opacity-0 transition group-hover:opacity-100">{actions}</div>}
          {isWorkspace && <div className="flex items-end pl-1.5 opacity-0 transition group-hover:opacity-100">{actions}</div>}
        </div>

        {reactions.length > 0 && (
          <div className={cn('mt-0.5 flex flex-wrap gap-1', mine ? 'justify-end' : 'justify-start')}>
            {reactions.map(([emoji, usersList]) => {
              const reacted = myReactions.has(emoji);
              return (
                <button
                  key={emoji}
                  onClick={() => onReact(emoji)}
                  className={cn('chip border text-[11px] transition hover:scale-105', reacted ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-surface')}
                  title={usersList.join(', ')}
                >
                  {emoji} {usersList.length}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {pickerOpen && <EmojiPicker onPick={(e) => { if (e) onReact(e); setPickerOpen(false); }} onClose={() => setPickerOpen(false)} className={mine ? 'right-0 top-0' : 'left-0 top-0'} />}
    </div>
  );
});

function PollBubble({ message, mine, onVote }) {
  const { question, options = [], votedFor } = message.poll || {};
  const voted = votedFor !== null && votedFor !== undefined;
  const total = options.reduce((s, o) => s + (o.votes || 0), 0);
  return (
    <div className="w-64 sm:w-72">
      <p className="mb-2 flex items-start gap-1.5 text-sm font-semibold">
        <BarChart3 size={15} className="mt-0.5 shrink-0 opacity-80" />
        <span>{question || 'Poll'}</span>
      </p>
      <div className="space-y-1.5">
        {options.map((opt, i) => {
          const pct = total > 0 ? Math.round((opt.votes / total) * 100) : 0;
          const mineChoice = votedFor === i;
          return (
            <button
              key={i}
              disabled={voted}
              onClick={() => onVote(i)}
              className={cn(
                'relative block w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-sm transition',
                mineChoice
                  ? 'border-accent bg-accent/15 font-medium'
                  : voted
                    ? 'border-edge bg-black/10'
                    : 'border-edge bg-black/5 hover:opacity-80',
                !voted && 'cursor-pointer'
              )}
            >
              {voted && <span className="absolute inset-y-0 left-0 bg-white/15" style={{ width: `${pct}%` }} />}
              <span className="relative z-10 flex items-center justify-between gap-2">
                <span className="truncate">{opt.text}</span>
                {voted && <span className="shrink-0 text-xs font-semibold tabular-nums">{pct}%</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-1.5 text-[10px] opacity-75">
        {total} vote{total === 1 ? '' : 's'}
        {voted ? ' · You voted' : ' · Tap an option to vote'}
      </p>
    </div>
  );
}

function ActionBtn({ children, onClick, title }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition hover:bg-surface-3 hover:text-main"
    >
      {children}
    </button>
  );
}

function groupReactions(reactions) {
  const map = new Map();
  reactions.forEach((r) => {
    if (!map.has(r.emoji)) map.set(r.emoji, []);
    map.get(r.emoji).push(r.user);
  });
  return [...map.entries()];
}
