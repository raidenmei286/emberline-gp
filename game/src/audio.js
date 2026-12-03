// audio.js — every sound is synthesised with WebAudio: a two-oscillator
// engine whose pitch follows speed, filtered noise for drift and spray,
// and plain beeps for countdowns, laps and the finish. No audio files.

let ctx = null;
let engineOsc = null, engineOsc2 = null, engineGain = null;
let noiseGain = null;
let muted = false;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = "sawtooth";
    engineOsc2 = ctx.createOscillator(); engineOsc2.type = "square";
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900;
    engineOsc.connect(lp); engineOsc2.connect(lp); lp.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); engineOsc2.start();
    // drift / spray noise: a looped noise buffer through a bandpass
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 700; bp.Q.value = 0.8;
    noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
    src.connect(bp); bp.connect(noiseGain); noiseGain.connect(ctx.destination);
    src.start();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (ctx) ctx.destination && (ctx.resume());
  return muted;
}

export function isMuted() { return muted; }

// speedRatio 0..1, drifting 0..1, active: engine audible only in a race
export function engineSound(speedRatio, driftAmount, active) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const f = 55 + speedRatio * 165;
  engineOsc.frequency.setTargetAtTime(f, t, 0.05);
  engineOsc2.frequency.setTargetAtTime(f * 0.5 + 3, t, 0.05);
  engineGain.gain.setTargetAtTime(active ? 0.028 + speedRatio * 0.03 : 0, t, 0.09);
  noiseGain.gain.setTargetAtTime(active ? driftAmount * 0.075 : 0, t, 0.06);
}

function beep(freq, dur, delay = 0, type = "sine", vol = 0.12) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

export function countBeep(final) {
  beep(final ? 880 : 440, final ? 0.42 : 0.16, 0, "square", 0.1);
}

export function lapChime() {
  beep(660, 0.12); beep(990, 0.2, 0.1);
}

export function boostWhoosh() {
  beep(220, 0.3, 0, "sawtooth", 0.05);
  beep(440, 0.34, 0.05, "sawtooth", 0.05);
  beep(880, 0.4, 0.1, "sawtooth", 0.04);
}

export function finishJingle() {
  [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.24, i * 0.13, "triangle", 0.12));
}

export function scrapeTick() {
  beep(140 + Math.random() * 60, 0.05, 0, "square", 0.03);
}
