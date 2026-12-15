// Web Audio API subtle needle-drop / vinyl placement sound ONLY (no continuous crackle)

let audioCtx = null;

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockNeedleAudio() {
  ensureContext();
}

/**
 * Plays a gentle 0.45s vinyl placement + soft stylus touchdown sound
 * right when a vinyl disc is mounted onto the turntable.
 */
export function playNeedleDropSfx() {
  const ctx = ensureContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  // 1. Soft low-frequency platter settle thump (vinyl touching felt mat)
  const osc = ctx.createOscillator();
  const thumpGain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(105, now);
  osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);

  thumpGain.gain.setValueAtTime(0.001, now);
  thumpGain.gain.linearRampToValueAtTime(0.14, now + 0.015);
  thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

  osc.connect(thumpGain);
  thumpGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.2);

  // 2. Gentle 140ms stylus groove touch micro-tick (fades cleanly to zero)
  const tickStart = now + 0.22;
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * 0.18);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i++) {
    const env = Math.exp(-i / (sampleRate * 0.045));
    // Soft band-limited noise + tiny initial click
    const spike = i < 40 ? 0.35 : 0.12;
    data[i] = (Math.random() * 2 - 1) * spike * env;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1600, tickStart);
  filter.Q.setValueAtTime(1.4, tickStart);

  const tickGain = ctx.createGain();
  tickGain.gain.setValueAtTime(0.18, tickStart);
  tickGain.gain.exponentialRampToValueAtTime(0.001, tickStart + 0.17);

  noise.connect(filter);
  filter.connect(tickGain);
  tickGain.connect(ctx.destination);
  noise.start(tickStart);
}

let lastScratchSfxTime = 0;

/**
 * Plays a very short, tactile vinyl groove scrub sound when scratching the platter.
 */
export function playScratchTickSfx(speed = 1) {
  const ctx = ensureContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  if (now - lastScratchSfxTime < 0.045) return;
  lastScratchSfxTime = now;

  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * 0.038);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const env = Math.sin((i / length) * Math.PI);
    data[i] = (Math.random() * 2 - 1) * 0.14 * env;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  const freq = Math.min(2600, Math.max(700, 950 + Math.abs(speed) * 45));
  filter.frequency.setValueAtTime(freq, now);
  filter.Q.setValueAtTime(2.2, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
}
