// Aurora House — fully synthesized WebAudio: slide rumble, stone clack, brush
// swish, crowd cheer. No audio files, no network. Everything is created lazily
// on the first user gesture so browsers never block it, and M mutes the lot.

let ctx = null;
let master = null;
let muted = false;
let rumble = null;   // { src, gain, filter } looping noise while a stone slides
let swish = null;    // same idea, brighter, while sweeping

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.55;
  master.connect(ctx.destination);
  return true;
}

function noiseBuffer(seconds = 2) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28;      // brown-ish: ice rumble, not hiss
    data[i] = last * 2.4;
  }
  return buf;
}

function loopNoise(freq, type, q) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2.5);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(filter).connect(gain).connect(master);
  src.start();
  return { src, gain, filter };
}

export const AudioFX = {
  unlock() { ensure(); },
  get muted() { return muted; },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.03);
    return muted;
  },
  // Continuous slide rumble whose volume follows the fastest moving stone.
  setSlide(speed) {
    if (!ctx) return;
    if (!rumble) rumble = loopNoise(240, 'lowpass', 0.6);
    const target = Math.min(0.34, speed * 0.055);
    rumble.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    rumble.filter.frequency.setTargetAtTime(160 + speed * 70, ctx.currentTime, 0.1);
  },
  setSweep(active) {
    if (!ctx) return;
    if (!swish) swish = loopNoise(2600, 'bandpass', 0.8);
    swish.gain.gain.setTargetAtTime(active ? 0.12 : 0, ctx.currentTime, 0.05);
    if (active) swish.filter.frequency.setTargetAtTime(2100 + Math.random() * 900, ctx.currentTime, 0.06);
  },
  // Granite clack: a short filtered noise burst plus a woody body knock.
  clack(strength = 0.5) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(0.25);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1900 + Math.random() * 700; bp.Q.value = 2.2;
    const g = ctx.createGain();
    const peak = Math.min(0.8, 0.15 + strength * 0.75);
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    src.connect(bp).connect(g).connect(master);
    src.start(t); src.stop(t + 0.16);
    const osc = ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.1);
    const og = ctx.createGain();
    og.gain.setValueAtTime(peak * 0.5, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(og).connect(master);
    osc.start(t); osc.stop(t + 0.13);
  },
  release() {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + 0.18);
  },
  cheer(big = false) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < (big ? 3 : 1); i++) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(2);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 900 + i * 350; bp.Q.value = 0.7;
      const g = ctx.createGain();
      const start = t + i * 0.12;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(big ? 0.22 : 0.12, start + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, start + (big ? 2.2 : 1.3));
      src.connect(bp).connect(g).connect(master);
      src.start(start); src.stop(start + 2.4);
    }
  },
  chime(win) {
    if (!ensure()) return;
    const notes = win ? [523.25, 659.25, 783.99, 1046.5] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.16;
      const osc = ctx.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      osc.connect(g).connect(master);
      osc.start(t); osc.stop(t + 0.75);
    });
  },
};
