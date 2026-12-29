// All sound is synthesised here: no audio files. One small mixer, a few voices, and a step sequencer for the tune.
import { state } from './util.js';

let ac = null, master, sfxBus, musicBus, noiseBuf;
function boot() {
  if (ac) return true;
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; }
  master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 6; master.connect(ac.destination);
  sfxBus = ac.createGain(); musicBus = ac.createGain(); sfxBus.connect(master); musicBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  levels(); return true;
}
export function levels(duck = 1) {
  if (!ac) return;
  const v = state.settings.volume / 100;
  sfxBus.gain.setTargetAtTime(v * 0.9, ac.currentTime, 0.02);
  musicBus.gain.setTargetAtTime(v * (state.settings.music / 100) * 0.55 * duck, ac.currentTime, 0.05);
}
export function wake() { if (boot() && ac.state === 'suspended') ac.resume().catch(() => {}); }
/** Silent until the next wake(). The tune keeps its place. */
export function hush() { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); }
export function sleep() { stopTune(); hush(); }
const clock = () => (ac ? ac.currentTime : performance.now() / 1000);

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
function env(g, at, peak, a, d) { g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + a); g.gain.exponentialRampToValueAtTime(0.0001, at + a + d); }

/** One voice. f = Hz, to = Hz at the end, d = seconds, w = wave, v = volume, lp = low-pass Hz */
export function tone({ f, to, d = 0.12, w = 'triangle', v = 0.3, at = 0, a = 0.004, lp = 0, bus = 'sfx' }) {
  if (!ac || ac.state !== 'running') return;
  const t0 = Math.max(ac.currentTime, at || ac.currentTime), o = ac.createOscillator(), g = ac.createGain();
  o.type = w; o.frequency.setValueAtTime(f, t0); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + d);
  env(g, t0, v, a, d);
  let out = o; if (lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; o.connect(q); out = q; }
  out.connect(g); g.connect(bus === 'music' ? musicBus : sfxBus); o.start(t0); o.stop(t0 + a + d + 0.05);
}
function noise({ d = 0.15, v = 0.25, at = 0, type = 'bandpass', f = 1200, to = 0, q = 0.8, bus = 'sfx' }) {
  if (!ac || ac.state !== 'running') return;
  const t0 = Math.max(ac.currentTime, at || ac.currentTime), s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t0); if (to) b.frequency.exponentialRampToValueAtTime(to, t0 + d); b.Q.value = q;
  env(g, t0, v, 0.003, d); s.connect(b); b.connect(g); g.connect(bus === 'music' ? musicBus : sfxBus); s.start(t0, Math.random() * 0.5); s.stop(t0 + d + 0.08);
}
const run = (notes, step, o = {}) => notes.forEach((n, i) => tone({ f: hz(n), d: 0.14, v: 0.22, at: clock() + i * step, ...o }));

/** Named sounds shared by the game and the page. */
export const sfx = {
  tick: () => tone({ f: 660, d: 0.03, w: 'square', v: 0.06, lp: 2500 }),
  slide: () => noise({ d: 0.32, v: 0.16, f: 700, to: 2600, q: 0.6 }),
  coin: () => run([79, 84, 91], 0.06, { w: 'triangle', v: 0.25 }),
  count: () => tone({ f: hz(67), d: 0.12, v: 0.3 }),
  go: () => tone({ f: hz(79), d: 0.35, v: 0.35 }),
  fanfare: () => run([67, 71, 74, 79, 83], 0.09, { d: 0.28, v: 0.24 }),
  error: () => run([55, 51], 0.11, { w: 'square', v: 0.12, lp: 900 }),
  over: () => run([64, 60, 57, 52], 0.13, { d: 0.3, v: 0.24 }),
  land: () => { noise({ d: 0.06, v: 0.2, type: 'lowpass', f: 420 }); tone({ f: 110, to: 70, d: 0.07, v: 0.2 }); },
  pick: (n = 0) => run([76 + n, 83 + n], 0.05, { d: 0.12, v: 0.22 }),
  crash: () => { noise({ d: 0.4, v: 0.45, type: 'lowpass', f: 1800, to: 160 }); tone({ f: 120, to: 38, d: 0.4, v: 0.45 }); },
  place: () => { noise({ d: 0.05, v: 0.24, type: 'lowpass', f: 700 }); tone({ f: 160, to: 100, d: 0.08, w: 'square', v: 0.14, lp: 700 }); },
};

// ---------- the tune ----------
// Root notes per bar, a bass and a lead pattern in scale steps (null = rest), 16 steps per bar.
const _ = null;
const TUNE = { bpm: 88, key: 62, scale: [0, 2, 4, 5, 7, 9, 11], bars: [0, 4, 5, 3], bass: [0, _, _, _, 4, _, _, _, 2, _, _, _, 4, _, _, _], lead: [7, _, 4, _, _, _, 2, _, 4, _, _, _, 1, _, _, _], hat: '..x...x...x...x.', kick: 'x.......x.......' };
let seq = null;
const note = (bar, deg) => { const n = TUNE.bars[bar % TUNE.bars.length] + deg; return TUNE.key + 12 * Math.floor(n / 7) + TUNE.scale[((n % 7) + 7) % 7]; };
export function playTune() {
  if (seq || !boot()) return;
  const T = TUNE; seq = { step: 0, next: ac.currentTime + 0.1 };
  seq.timer = setInterval(() => {
    if (!seq || ac.state !== 'running') return;
    if (seq.next < ac.currentTime - 0.3) seq.next = ac.currentTime + 0.05;              // the tab was asleep
    while (seq.next < ac.currentTime + 0.18) {
      const i = seq.step % 16, bar = Math.floor(seq.step / 16), at = seq.next, sp = 15 / T.bpm, fill = bar % 8 === 7;
      if (T.bass[i] !== null) tone({ f: hz(note(bar, T.bass[i]) - 24), d: sp * 1.8, w: 'triangle', v: 0.42, at, bus: 'music', lp: 700 });
      if (T.lead[i] !== null && bar % 4 !== 3) tone({ f: hz(note(bar, T.lead[i])), d: sp * 2.4, w: 'triangle', v: 0.2, at, bus: 'music', lp: 1800 });
      if (T.kick[i] === 'x') tone({ f: 120, to: 45, d: 0.11, v: 0.5, at, bus: 'music' });
      if (T.hat[i] === 'x' || (fill && i > 11)) noise({ d: 0.03, v: 0.09, f: 7000, type: 'highpass', at, bus: 'music' });
      seq.next += sp; seq.step++;
    }
  }, 60);
}
export function stopTune() { if (seq) { clearInterval(seq.timer); seq = null; } }
