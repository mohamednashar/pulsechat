'use client';

import { useEffect, useRef, useState } from 'react';
import { Phone, Video, Mic, MicOff, VideoOff, PhoneOff, PhoneIncoming } from 'lucide-react';
import Avatar from '../ui/Avatar';
import { useCallStore } from '../../lib/stores/callStore';
import { cn } from '../../lib/utils';

function Spinner() {
  return (
    <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

function VideoView({ stream, muted = false, className }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current && stream) ref.current.srcObject = stream;
  }, [stream]);
  return <video ref={ref} autoPlay playsInline muted={muted} className={className} />;
}

function formatElapsed(startTime) {
  const total = Math.max(0, Math.floor((Date.now() - startTime) / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function CallModal({ call }) {
  if (!call) return null;
  return <CallView call={call} />;
}

function ControlButton({ onClick, icon, label, tone = 'default', disabled }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <button
        onClick={onClick}
        disabled={disabled}
        className={cn(
          'flex h-14 w-14 items-center justify-center rounded-full text-white shadow-soft transition hover:opacity-90 disabled:pointer-events-none disabled:opacity-40',
          tone === 'danger' ? 'bg-danger' : tone === 'primary' ? 'bg-emerald-500' : tone === 'accent' ? 'bg-accent' : 'bg-white/15'
        )}
      >
        {icon}
      </button>
      <span className="text-[10px] font-medium uppercase tracking-wider text-white/70">{label}</span>
    </div>
  );
}

function CallView({ call }) {
  const muted = useCallStore((s) => s.muted);
  const videoOff = useCallStore((s) => s.videoOff);
  const toggleMute = useCallStore((s) => s.toggleMute);
  const toggleVideo = useCallStore((s) => s.toggleVideo);
  const endCall = useCallStore((s) => s.endCall);
  const rejectCall = useCallStore((s) => s.rejectCall);
  const acceptCall = useCallStore((s) => s.acceptCall);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (call.status !== 'active') return;
    const t = setInterval(() => setElapsed((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [call.status]);

  useEffect(() => {
    if (call.status === 'active') setBusy(false);
  }, [call.status]);

  const handleAccept = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await acceptCall();
    } finally {
      setBusy(false);
    }
  };

  const isIncoming = call.direction === 'incoming' && call.status === 'incoming';
  const isRinging = call.direction === 'outgoing' && call.status === 'ringing';
  const isActive = call.status === 'active';
  const isVideo = call.callType === 'video';

  const statusText = isRinging
    ? 'Ringing…'
    : isIncoming
    ? `Incoming ${isVideo ? 'video' : 'voice'} call`
    : isActive
    ? 'Connected'
    : 'Calling…';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#1f2937] via-[#111827] to-black shadow-2xl">
        <div className={cn('relative flex h-[26rem] items-center justify-center', isVideo ? 'p-3' : 'p-8')}>
          {isVideo && call.remoteStream ? (
            <VideoView stream={call.remoteStream} className="h-full w-full rounded-2xl bg-black object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className={cn('relative rounded-full bg-gradient-to-tr from-accent to-emerald-400 p-[3px]', (isRinging || isIncoming) && 'call-pulse')}>
                <div className="rounded-full bg-black/60 p-1.5">
                  <Avatar user={call.peer} size={112} />
                </div>
              </div>
              <div className="text-center">
                <p className="text-xl font-bold text-white">{call.peer.name}</p>
                <p className={cn('mt-0.5 text-sm font-medium', isActive ? 'text-emerald-400' : 'text-white/60')}>{statusText}</p>
              </div>
            </div>
          )}

          {isVideo && (
            <div className="absolute right-4 top-4 h-32 w-24 overflow-hidden rounded-2xl border border-white/20 bg-black shadow-lg">
              {call.localStream && !videoOff ? (
                <VideoView stream={call.localStream} muted className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/50">
                  <VideoOff size={18} />
                </div>
              )}
            </div>
          )}

          {isActive && (
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-4 py-1.5 text-xs font-semibold tabular-nums text-white backdrop-blur">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              {formatElapsed(call.startTime)}
            </div>
          )}
        </div>

        <div className="flex items-start justify-center gap-7 px-6 pb-8 pt-2">
          {isIncoming ? (
            <>
              <ControlButton onClick={rejectCall} icon={<PhoneOff size={22} />} label="Decline" tone="danger" />
              <ControlButton
                onClick={handleAccept}
                icon={busy ? <Spinner /> : isVideo ? <PhoneIncoming size={22} /> : <Phone size={22} />}
                label="Accept"
                tone="primary"
                disabled={busy}
              />
            </>
          ) : isActive || isRinging ? (
            <>
              <ControlButton
                onClick={toggleMute}
                icon={muted ? <MicOff size={20} /> : <Mic size={20} />}
                label={muted ? 'Unmute' : 'Mute'}
                tone={muted ? 'accent' : 'default'}
                disabled={!isActive}
              />
              <ControlButton onClick={endCall} icon={<PhoneOff size={22} />} label="End" tone="danger" />
              {isVideo && (
                <ControlButton
                  onClick={toggleVideo}
                  icon={videoOff ? <VideoOff size={20} /> : <Video size={20} />}
                  label={videoOff ? 'Camera on' : 'Camera off'}
                  tone={videoOff ? 'accent' : 'default'}
                  disabled={!isActive}
                />
              )}
            </>
          ) : (
            <ControlButton onClick={endCall} icon={<PhoneOff size={22} />} label="Hang up" tone="danger" />
          )}
        </div>
      </div>
    </div>
  );
}
