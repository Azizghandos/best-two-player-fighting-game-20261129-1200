// Dusk Bridge Clash — all sound is synthesized with WebAudio, no audio files.
// Every effect is a short oscillator/noise burst built on demand. The context
// is created lazily on the first user gesture (browsers block audio before
// that); in headless screenshot runs it simply stays silent.

let ctx = null;
let muted = false;
let noiseBuf = null;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Create the AudioContext on a user gesture; safe to call any time. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      const len = ctx.sampleRate * 0.5;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freqFrom, freqTo, dur, type, vol, when = 0) {
  if (!ctx || muted) return;
  try {
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freqFrom), t0);
    if (freqTo !== freqFrom) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch { /* audio is cosmetic; never break the game */ }
}

function noise(dur, vol, filterFreq, when = 0) {
  if (!ctx || muted || !noiseBuf) return;
  try {
    const t0 = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  } catch { /* cosmetic */ }
}

/** Named effects the fight code triggers. Keep them short and punchy. */
export const sfx = {
  jab()    { tone(190, 70, 0.09, 'square', 0.16); noise(0.06, 0.12, 1800); },
  kick()   { tone(140, 55, 0.13, 'square', 0.22); noise(0.10, 0.18, 900); },
  block()  { tone(720, 620, 0.07, 'triangle', 0.14); noise(0.05, 0.10, 3200); },
  whiff()  { noise(0.08, 0.05, 2400); },
  jump()   { tone(280, 520, 0.10, 'sine', 0.08); },
  dash()   { noise(0.12, 0.10, 1400); },
  special(){ tone(320, 900, 0.22, 'sawtooth', 0.10); noise(0.25, 0.14, 1200); },
  projectileHit() { tone(500, 120, 0.16, 'sawtooth', 0.16); noise(0.14, 0.16, 700); },
  ko()     { tone(90, 30, 0.55, 'sine', 0.35); noise(0.4, 0.22, 300); tone(60, 28, 0.5, 'triangle', 0.2, 0.05); },
  bell()   { tone(880, 880, 0.35, 'sine', 0.18); tone(1320, 1320, 0.5, 'sine', 0.12, 0.02); },
  roundWin() { tone(523, 523, 0.14, 'triangle', 0.16); tone(659, 659, 0.14, 'triangle', 0.16, 0.12); tone(784, 784, 0.3, 'triangle', 0.18, 0.24); },
};
