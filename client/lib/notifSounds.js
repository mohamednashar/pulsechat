let audioCtx = null;

function getCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function createNoiseBuffer(ctx, dur) {
  const len = ctx.sampleRate * dur;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function playMessageSound() {
  try {
    const ctx = getCtx();
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(0.3, now + 0.01);
    master.gain.setValueAtTime(0.3, now + 0.06);
    master.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    master.connect(ctx.destination);

    const reverb = ctx.createGain();
    reverb.gain.setValueAtTime(0.12, now);
    reverb.connect(master);

    const delay = ctx.createDelay(0.5);
    delay.delayTime.setValueAtTime(0.12, now);
    const fb = ctx.createGain();
    fb.gain.setValueAtTime(0.2, now);
    delay.connect(fb);
    fb.connect(delay);
    fb.connect(reverb);

    const pad = ctx.createGain();
    pad.gain.setValueAtTime(0, now);
    pad.gain.linearRampToValueAtTime(0.08, now + 0.03);
    pad.gain.setTargetAtTime(0, now + 0.03, 0.15);
    pad.connect(master);
    pad.connect(delay);

    const padOsc = ctx.createOscillator();
    padOsc.type = 'sine';
    padOsc.frequency.setValueAtTime(523.25, now);
    padOsc.connect(pad);
    padOsc.start(now);
    padOsc.stop(now + 0.5);

    const padOsc2 = ctx.createOscillator();
    padOsc2.type = 'sine';
    padOsc2.frequency.setValueAtTime(659.25, now);
    padOsc2.connect(pad);
    padOsc2.start(now);
    padOsc2.stop(now + 0.5);

    function strike(freq, t) {
      const osc = ctx.createOscillator();
      const oscH = ctx.createOscillator();
      const g = ctx.createGain();
      const gH = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.45, t + 0.008);
      g.gain.setTargetAtTime(0, t + 0.008, 0.06);
      osc.connect(g);
      g.connect(master);
      g.connect(delay);
      osc.start(t);
      osc.stop(t + 0.5);

      oscH.type = 'sine';
      oscH.frequency.setValueAtTime(freq * 2, t);
      gH.gain.setValueAtTime(0, t);
      gH.gain.linearRampToValueAtTime(0.1, t + 0.005);
      gH.gain.setTargetAtTime(0, t + 0.005, 0.04);
      oscH.connect(gH);
      gH.connect(master);
      oscH.start(t);
      oscH.stop(t + 0.4);
    }

    strike(1046.5, now);
    strike(1318.5, now + 0.09);
    strike(1567.98, now + 0.18);
  } catch {}
}

export function playSentSound() {
  try {
    const ctx = getCtx();
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(0.18, now + 0.003);
    master.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    master.connect(ctx.destination);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(400, now + 0.08);
    osc.connect(master);
    osc.start(now);
    osc.stop(now + 0.12);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(2400, now);
    osc2.frequency.exponentialRampToValueAtTime(800, now + 0.05);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.06, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc2.connect(g2);
    g2.connect(master);
    osc2.start(now);
    osc2.stop(now + 0.08);

    const noiseBuf = createNoiseBuffer(ctx, 0.06);
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(3000, now);
    nf.Q.setValueAtTime(1.5, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.04, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(master);
    noise.start(now);
    noise.stop(now + 0.06);
  } catch {}
}

export function showBrowserNotification(title, body) {
  try {
    if (Notification.permission !== 'granted') return;
    new Notification(title, { body, icon: '/favicon.ico', tag: 'pulsechat', renotify: true });
  } catch {}
}
