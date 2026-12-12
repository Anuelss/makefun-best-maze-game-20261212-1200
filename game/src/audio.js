// audio.js — tiny WebAudio synth: every sound is an oscillator, no files.
// The cartographer's lantern ticks, seals chime, the shade hums low.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  if (ac.state === "suspended") ac.resume();
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  step() { tone(190 + Math.random() * 40, 0.05, "triangle", 0.015); },
  bump() { tone(90, 0.09, "square", 0.03, 60); },
  chalk() { tone(1400, 0.07, "sawtooth", 0.012, 900); },
  seal() { tone(880, 0.35, "sine", 0.09); tone(1318, 0.45, "sine", 0.07, null, 0.09); },
  oil() { tone(520, 0.18, "triangle", 0.06, 780); },
  unlock() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, "triangle", 0.08, null, i * 0.1)); },
  shadeTouch() { tone(160, 0.6, "sawtooth", 0.09, 55); tone(80, 0.7, "sine", 0.1, 40, 0.05); },
  compass() { tone(1174, 0.5, "sine", 0.05, 1568); },
  descend() { [784, 659, 523, 392].forEach((f, i) => tone(f, 0.45, "triangle", 0.08, null, i * 0.12)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, "triangle", 0.09, null, i * 0.13)); },
};
