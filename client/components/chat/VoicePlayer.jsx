'use client';

import { useRef, useState, useEffect } from 'react';
import { Play, Pause, Loader2, AlertTriangle } from 'lucide-react';
import { cn, fileURL, clamp } from '../../lib/utils';

const RATES = [1, 1.5, 2];

function fmt(s) {
  if (typeof s !== 'number' || !Number.isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export default function VoicePlayer({ file, light = false }) {
  const audioRef = useRef(null);
  const trackRef = useRef(null);
  const draggingRef = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [current, setCurrent] = useState(0);
  const [audioDuration, setAudioDuration] = useState(null);
  const [rate, setRate] = useState(1);

  const storedDuration =
    typeof file?.duration === 'number' && Number.isFinite(file.duration) && file.duration > 0
      ? file.duration
      : null;
  const total = audioDuration ?? storedDuration;
  const seekable = total && total > 0;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const applyDuration = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setAudioDuration(audio.duration);
    };
    const onMeta = () => {
      setLoading(false);
      applyDuration();
    };
    const onTime = () => setCurrent(audio.currentTime || 0);
    const onEnd = () => {
      setPlaying(false);
      setCurrent(0);
      audio.currentTime = 0;
    };
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', applyDuration);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    audio.addEventListener('error', () => {
      setError(true);
      setLoading(false);
    });
    return () => {
      audio.pause();
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', applyDuration);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
    };
  }, []);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio || error) return;
    if (playing) {
      audio.pause();
    } else {
      audio.play().catch(() => setError(true));
    }
  };

  const cycleRate = () => {
    const next = RATES[(RATES.indexOf(rate) + 1) % RATES.length];
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  const seekFromEvent = (e) => {
    const audio = audioRef.current;
    const el = trackRef.current;
    if (!audio || !seekable || !el) return;
    const rect = el.getBoundingClientRect();
    const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const dur = audioDuration && audioDuration > 0 ? audioDuration : total;
    audio.currentTime = ratio * dur;
    setCurrent(ratio * dur);
  };

  const onTrackPointerDown = (e) => {
    if (!seekable) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    seekFromEvent(e);
  };
  const onTrackPointerMove = (e) => {
    if (draggingRef.current) seekFromEvent(e);
  };
  const onTrackPointerUp = () => {
    draggingRef.current = false;
  };

  const pct = seekable ? clamp((current / total) * 100, 0, 100) : 0;
  const shown = error ? '—' : playing || current > 0 ? fmt(current) : total ? fmt(total) : '';

  return (
    <div
      className={cn(
        'flex min-w-[240px] max-w-[300px] items-center gap-2.5 rounded-2xl px-3 py-2.5',
        light ? 'bg-white/15' : 'bg-black/5'
      )}
    >
      <audio ref={audioRef} src={fileURL(file.id)} preload="metadata" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />

      <button
        onClick={toggle}
        disabled={loading || error}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
        title={error ? 'Unavailable' : playing ? 'Pause' : 'Play'}
      >
        {loading ? (
          <Loader2 size={16} className="animate-spin" />
        ) : error ? (
          <AlertTriangle size={16} />
        ) : playing ? (
          <Pause size={16} className="fill-current" />
        ) : (
          <Play size={16} className="ml-0.5 fill-current" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex h-8 items-end gap-[3px]">
          {[6, 12, 8, 16, 10, 14, 7, 12, 9, 15, 11, 6].map((h, i) => (
            <span
              key={i}
              className={cn(
                'w-[3px] rounded-full transition-all duration-150',
                light ? 'bg-white/80' : 'bg-accent/80',
                playing && 'animate-pulse'
              )}
              style={{ height: playing ? h + 4 : h }}
            />
          ))}
        </div>

        <div
          ref={trackRef}
          onPointerDown={onTrackPointerDown}
          onPointerMove={onTrackPointerMove}
          onPointerUp={onTrackPointerUp}
          onPointerCancel={onTrackPointerUp}
          className={cn(
            'relative mt-1.5 h-1.5 touch-none rounded-full transition-colors',
            light ? 'bg-white/20' : 'bg-black/10',
            seekable ? 'cursor-pointer' : 'cursor-default'
          )}
          title={seekable ? 'Seek' : undefined}
        >
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-accent transition-[width] duration-100"
            style={{ width: `${pct}%` }}
          />
          <div
            className={cn(
              'absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow ring-2 ring-accent',
              pct > 0 ? 'opacity-100' : 'opacity-0',
              light ? 'bg-white' : 'bg-white'
            )}
            style={{ left: `${pct}%` }}
          />
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        {playing && (
          <button
            onClick={cycleRate}
            className={cn(
              'rounded-md px-1.5 py-0.5 text-[10px] font-semibold tabular-nums transition hover:opacity-80',
              light ? 'bg-white/20 text-white' : 'bg-black/10 text-main'
            )}
            title="Playback speed"
          >
            {rate === 1 ? '1x' : rate === 1.5 ? '1.5x' : '2x'}
          </button>
        )}
        <span className="text-[11px] font-medium tabular-nums opacity-80">{shown}</span>
      </div>
    </div>
  );
}
