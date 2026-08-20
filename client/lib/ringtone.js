let ctx = null;
let active = null;

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(ctx, dest, { freq, duration, start, type = 'sine', gain = 0.2 }) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(gain, ctx.currentTime + start + 0.02);
  g.gain.setValueAtTime(gain, ctx.currentTime + start + duration - 0.03);
  g.gain.linearRampToValueAtTime(0, ctx.currentTime + start + duration);
  osc.connect(g);
  g.connect(dest);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.05);
}

function schedule(pattern) {
  const c = getCtx();
  if (!c) return null;
  const master = c.createGain();
  master.gain.value = 0.55;
  master.connect(c.destination);
  const id = Math.random().toString(36).slice(2);
  const loop = () => {
    if (active?.id !== id) return;
    const now = c.currentTime;
    for (const [freq, dur, gap, count] of pattern) {
      for (let i = 0; i < count; i++) {
        const start = gap * i;
        tone(c, master, { freq, duration: dur, start: now + start, type: 'sine', gain: 0.35 });
      }
    }
  };
  active = { id, master, ctx: c };
  loop();
  const timer = setInterval(() => {
    if (active?.id !== id) {
      clearInterval(timer);
      return;
    }
    loop();
  }, (pattern[0]?.[1] || 0.5) * 1000 + (pattern[0]?.[2] || 0) * (pattern[0]?.[3] || 1) * 1000);
  return () => {
    clearInterval(timer);
    if (active?.id === id) {
      try {
        master.disconnect();
      } catch {}
      active = null;
    }
  };
}

export function startRingtone(kind = 'outgoing') {
  const pattern =
    kind === 'incoming'
      ? [
          [1046, 0.28, 0.4, 4],
          [1046, 0.28, 0.4, 4],
        ]
      : [
          [880, 0.22, 0.28, 3],
          [880, 0.22, 0.28, 3],
        ];
  return schedule(pattern);
}

export function stopRingtone() {
  if (active) {
    try {
      active.master.disconnect();
    } catch {}
    active = null;
  }
}
