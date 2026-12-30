// Every sound of the tapes, worked out here once for each pitch. No sound files.
// make(voice, pitch) -> { x: Float32Array, rate }. VOICES says how long a voice sounds on after its note, and where it may be stretched.

const TAU = 2 * Math.PI, hertz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Noise that is the same on every PC, -1 to 1 */
function hiss(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1; };
}
const add = (a, b, g) => { for (let i = 0; i < a.length && i < b.length; i++) a[i] += b[i] * g; return a; };
const scale = (a, g) => { for (let i = 0; i < a.length; i++) a[i] *= g; return a; };
const top = (a) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i])); return m || 1; };
const bend = (x, drive, lean = 0) => { const d = drive / top(x), z = Math.tanh(lean); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * d + lean) - z; return x; };

/** A filter with two poles, over a whole sound */
function filter(x, rate, type, hz, q, mix = 1) {
  const w = TAU * Math.min(hz, rate * 0.45) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const [b0, b1, b2] = type === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : type === 'high' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [al, 0, -al], out = mix === 1 ? x : new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = (b0 * v + b1 * x1 + b2 * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; out[i] = mix === 1 ? y : v + mix * y; }
  return out;
}

/**
 * A plucked string (Karplus and Strong): one swing of the string runs round a loop and loses a little each time.
 * dull 0 to 0.5: how fast the high overtones die. ring: seconds until it has faded by 60 dB. pick 0 to 0.5: where it is plucked.
 * fall: how much weaker each overtone is. cut: Hz above which the finger is too soft. nail: the scratch of the pick.
 */
function string(rate, hz, seconds, { dull, ring, pick, fall, cut, nail = 0, seed }) {
  const w = TAU * hz / rate, n = Math.ceil(rate * seconds), out = new Float32Array(n);
  const slow = Math.atan2(dull * Math.sin(w), 1 - dull + dull * Math.cos(w)) / w;
  const whole = rate / hz - slow, len = Math.max(2, Math.floor(whole - 0.3)), part = whole - len, all = Math.sin((1 - part) * w / 2) / Math.sin((1 + part) * w / 2);
  const keep = 10 ** (-3 / (hz * ring)), loop = new Float32Array(len), rnd = hiss(seed);
  for (let k = 1; k < len / 2 && k * hz < 12000; k++) {
    const loud = Math.abs(Math.sin(Math.PI * k * pick)) / k ** fall / Math.sqrt(1 + (k * hz / cut) ** 4), step = TAU * k / len, turn = 2 * Math.cos(step), at = rnd() * Math.PI;
    if (loud < 0.0004) continue;
    let s1 = Math.sin(at), s2 = Math.sin(at - step); for (let i = 0; i < len; i++) { loop[i] += s1 * loud; const s0 = turn * s1 - s2; s2 = s1; s1 = s0; }
  }
  let at = 0, last = 0, ax = 0, ay = 0;
  for (let i = 0; i < n; i++) {
    const v = loop[at]; out[i] = v;
    const y = ((1 - dull) * v + dull * last) * keep; last = v;
    ay = all * y + ax - all * ay; ax = y; loop[at] = ay; if (++at === len) at = 0;
  }
  if (nail) for (let i = 0, low = 0, m = Math.min(n, Math.floor(rate * 0.012)); i < m; i++) { const v = rnd(); low += (v - low) * 0.35; out[i] += (v - low) * nail * Math.exp(-i / rate * 420); }
  return out;
}

/** A sound built from single overtones. list: [times the pitch, strength, seconds until it has fallen to a third, start angle]. rise: seconds until it is there. */
function tones(rate, hz, seconds, list, { rise = 0.002 } = {}) {
  const n = Math.ceil(rate * seconds), x = new Float32Array(n);
  for (const [times, loud, life, angle = 0] of list) {
    const f = hz * times; if (f > rate * 0.45 || Math.abs(loud) < 1e-4) continue;
    const w = TAU * f / rate, turn = 2 * Math.cos(w), fade = life ? Math.exp(-1 / (life * rate)) : 1; let s1 = Math.sin(angle), s2 = Math.sin(angle - w), g = loud;
    for (let i = 0; i < n; i++) { x[i] += s1 * g; const s0 = turn * s1 - s2; s2 = s1; s1 = s0; g *= fade; }
  }
  for (let i = 0, m = Math.floor(rate * rise); i < m && i < n; i++) x[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / m);
  return x;
}
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1)).filter(Boolean);

/** One swing of a steady tone as a table, read as fast as the pitch wants. voices: cents apart. That is far quicker than one sine for each overtone. */
function steady(rate, hz, seconds, list, { rise = 0.004, wobble = 0, speed = 5, apart = [0] } = {}) {
  const N = 2048, table = new Float32Array(N + 1), n = Math.ceil(rate * seconds), x = new Float32Array(n);
  for (const [times, loud, angle = 0] of list) if (times * hz < rate * 0.45) for (let i = 0; i <= N; i++) table[i] += Math.sin(TAU * times * i / N + angle) * loud;
  apart.forEach((cents, k) => { let p = k * 0.37 * N; const d = hz * 2 ** (cents / 1200) * N / rate; for (let i = 0; i < n; i++) { const j = p | 0, f = p - j; x[i] += table[j] + (table[j + 1] - table[j]) * f; p += wobble ? d * (1 + wobble * Math.min(1, i / rate * 2.5) * Math.sin(TAU * speed * i / rate)) : d; while (p >= N) p -= N; } });
  for (let i = 0, m = Math.floor(rate * rise); i < m && i < n; i++) x[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / m);
  return x;
}

/** A saw behind a filter that opens or closes: from and to in Hz, over `close` seconds. Several of them a hair apart sound wide. */
function saw(rate, hz, seconds, { from, to, close, apart = [0], fall = 0, rise = 0.003, bite = 0.9 }) {
  const n = Math.ceil(rate * seconds), x = new Float32Array(n);
  apart.forEach((cents, k) => { const d = hz * 2 ** (cents / 1200) / rate; let p = (k * 0.381) % 1; for (let i = 0; i < n; i++) { let v = 2 * p - 1; if (p < d) { const t = p / d; v -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; v -= t * t + t + t + 1; } x[i] += v; p += d; if (p >= 1) p -= 1; } }); // the edge is rounded, so nothing folds back
  let a1 = 0, a2 = 0, b1 = 0, b2 = 0, g = 0; // two filters in a row, their corner moves
  for (let i = 0; i < n; i++) {
    if (i % 16 === 0) g = Math.tan(Math.PI * Math.min(rate * 0.42, to + (from - to) * Math.exp(-i / rate / close)) / rate);
    let v = x[i] * (fall ? Math.exp(-i / rate * fall) : 1), k = 1 / bite, h = 1 / (1 + g * (g + k)), q = (v - a2) * h * g + a1 * h, r = a2 + g * q; a1 = 2 * q - a1; a2 = 2 * r - a2; v = r;
    k = 1.8; h = 1 / (1 + g * (g + k)); q = (v - b2) * h * g + b1 * h; r = b2 + g * q; b1 = 2 * q - b1; b2 = 2 * r - b2; x[i] = r;
  }
  for (let i = 0, m = Math.floor(rate * rise); i < m && i < n; i++) x[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / m);
  return x;
}

/** Electric piano: a bar that is struck, its overtones come from bending one sine with another */
function epiano(rate, hz) {
  const n = Math.ceil(rate * 3), x = new Float32Array(n), life = 1.9 * (220 / Math.max(110, hz)) ** 0.45, bite = Math.min(1.5, 260 / hz + 0.5);
  for (let i = 0; i < n; i++) { const t = i / rate, w = TAU * hz * t, tine = Math.sin(w * 14) * 0.16 * Math.exp(-t * 26); x[i] = Math.sin(w + bite * Math.exp(-t * 2.6) * Math.sin(w) + tine) * Math.exp(-t / life) + 0.3 * Math.sin(w * 1.0014) * Math.exp(-t / life); }
  return filter(bend(x, 1.25, 0.12), rate, 'low', 4800, 0.7);
}

/** Skins, shells and metal. body: [Hz at the beginning, Hz it falls to, seconds of the fall, seconds it rings, strength]. noise: [type, Hz, q, seconds, strength, seconds of delay] */
function hit(rate, seconds, body, noises, { drive = 0, seed = 61 } = {}) {
  const n = Math.ceil(rate * seconds), x = new Float32Array(n);
  for (const [from, to, fall, ring, loud] of body) { let p = 0; for (let i = 0; i < n; i++) { const t = i / rate; p += TAU * (to + (from - to) * Math.exp(-t / fall)) / rate; x[i] += Math.sin(p) * loud * Math.exp(-t / ring); } }
  noises.forEach(([type, hz, q, life, loud, late = 0], k) => { const rnd = hiss(seed + k * 7), y = new Float32Array(n), s = Math.floor(late * rate); for (let i = s; i < n; i++) y[i] = rnd() * Math.exp(-(i - s) / rate / life); filter(y, rate, type, hz, q); add(x, y, loud); });
  return drive ? bend(x, drive) : x;
}
/** Six squares that fit nowhere together: the metal in a hi-hat */
function metal(rate, seconds, life, low, seed) {
  const n = Math.ceil(rate * seconds), x = new Float32Array(n), rnd = hiss(seed), F = [2050, 3070, 3690, 5230, 5870, 7930];
  for (let i = 0; i < n; i++) { const t = i / rate; let v = 0; for (const f of F) v += (t * f) % 1 < 0.5 ? 1 : -1; x[i] = (v / 6 * 0.7 + rnd() * 0.75) * Math.exp(-t / life); }
  return filter(filter(x, rate, 'high', low, 0.8), rate, 'high', low * 0.8, 0.7);
}
const grains = (rate, seconds, count, hz, seed, spread) => { const n = Math.ceil(rate * seconds), x = new Float32Array(n), rnd = hiss(seed); for (let g = 0; g < count; g++) { const s = Math.floor((rnd() * 0.5 + 0.5) * n * spread), a = rnd() * 0.5 + 0.6; for (let i = 0; i < rate * 0.004 && s + i < n; i++) x[s + i] += rnd() * a * Math.exp(-i / rate / 0.0012); } return filter(x, rate, 'band', hz, 0.8); };

// The voices ------------------------------------------------------------------------------------------------------------------
// tail: s a note sounds on when it is let go. half: worked out at 24 kHz, enough for a dull sound. drum: no pitch.
const S = (tail, build, more) => ({ tail, build, ...more }), D = (level, build) => ({ tail: 0.01, build, drum: true, level });
export const VOICES = {
  nylon: S(0.14, (r, f) => { const high = Math.min(1, f / 500), x = string(r, f, 2.4, { dull: 0.44 - 0.14 * high, ring: 3.6 - 1.5 * high, pick: 0.21, fall: 1.1, cut: 2500, nail: 0.3, seed: 11 }); add(x, string(r, f * 1.0006, 2.4, { dull: 0.48, ring: 2.4, pick: 0.31, fall: 1.4, cut: 1600, seed: 23 }), 0.55); let y = filter(x, r, 'band', 104, 3.2, 0.75); y = filter(y, r, 'band', 215, 4.2, 0.6); return filter(filter(y, r, 'high', 72, 0.7), r, 'low', 5200, 0.6); }),
  nylonLead: S(0.12, (r, f) => { const x = string(r, f, 2.2, { dull: 0.3, ring: 3.4, pick: 0.13, fall: 0.95, cut: 3600, nail: 0.55, seed: 13 }); add(x, string(r, f * 1.0008, 2.2, { dull: 0.44, ring: 2.4, pick: 0.27, fall: 1.2, cut: 2200, seed: 29 }), 0.5); return filter(filter(filter(x, r, 'band', 210, 3.6, 0.5), r, 'band', 2600, 1.2, 0.35), r, 'high', 90, 0.7); }),
  steel: S(0.14, (r, f) => { const x = string(r, f, 2.4, { dull: 0.24, ring: 4.4, pick: 0.15, fall: 0.85, cut: 4600, nail: 0.4, seed: 31 }); add(x, string(r, f * 1.001, 2.4, { dull: 0.3, ring: 3.2, pick: 0.34, fall: 1.1, cut: 2800, seed: 37 }), 0.45); return filter(filter(filter(bend(x, 1.3, 0.08), r, 'high', 95, 0.7), r, 'band', 1900, 1.1, 0.4), r, 'low', 5600, 0.7); }),
  chop: S(0.03, (r, f) => { const x = string(r, f, 0.5, { dull: 0.22, ring: 1.3, pick: 0.09, fall: 0.7, cut: 5200, nail: 0.5, seed: 41 }); return filter(filter(bend(x, 1.8, 0.1), r, 'high', 330, 0.7), r, 'band', 2400, 1.1, 0.7); }),
  clav: S(0.03, (r, f) => { const x = string(r, f, 1.4, { dull: 0.18, ring: 1.9, pick: 0.07, fall: 0.62, cut: 5000, nail: 0.4, seed: 47 }); return filter(filter(bend(x, 1.6), r, 'high', 210, 0.7), r, 'band', 1500, 1.3, 0.6); }),
  upright: S(0.09, (r, f) => { const x = string(r, f, 2, { dull: 0.48, ring: 1.7, pick: 0.3, fall: 1.15, cut: 780, nail: 0.12, seed: 43 }); return filter(filter(filter(bend(x, 1.3), r, 'high', 38, 0.7), r, 'band', 2 * f, 1.1, 0.7), r, 'low', 1700, 0.7); }),
  slap: S(0.04, (r, f) => { const x = string(r, f, 1.5, { dull: 0.32, ring: 2.2, pick: 0.14, fall: 0.85, cut: 2600, nail: 0.35, seed: 53 }); return filter(filter(filter(bend(x, 1.9), r, 'high', 40, 0.7), r, 'band', 2 * f, 1.1, 0.5), r, 'band', 1900, 1.2, 0.5); }),
  sub: S(0.06, (r, f) => bend(tones(r, f, 3.2, [[1, 1, 2.4], [2, 0.42, 1.1], [3, 0.2, 0.5], [4, 0.08, 0.3]], { rise: 0.006 }), 1.5), { half: true }),
  synbass: S(0.04, (r, f) => bend(saw(r, f, 1.2, { from: 1900, to: 380, close: 0.09, apart: [-5, 6], rise: 0.003 }), 1.4), {}),
  organBass: S(0.04, (r, f) => bend(tones(r, f, 1.6, [[1, 1, 0], [2, 0.6, 0.7], [3, 0.4, 0.16], [4, 0.2, 0.1]], { rise: 0.003 }), 1.5)),
  epiano: S(0.16, epiano),
  piano: S(0.12, (r, f) => { const n = Math.min(16, Math.floor(9000 / f)), l = []; for (const c of [-0.7, 0.8]) for (let k = 1; k <= n; k++) l.push([k * Math.sqrt(1 + 0.0004 * k * k) * 2 ** (c / 1200), Math.abs(Math.sin(Math.PI * k * 0.12)) / k ** 0.8 / Math.sqrt(1 + (k * f / 3800) ** 4), 1.5 * (262 / f) ** 0.5 / (1 + 0.24 * k), k * c]); const x = tones(r, f, 2.2, l, { rise: 0.0015 }), knock = hit(r, 0.08, [[180, 150, 0.01, 0.02, 0.5]], [['band', 1800, 0.8, 0.006, 0.8]]); return add(x, knock, 0.12 * top(x)); }),
  organ: S(0.05, (r, f) => add(steady(r, f / 2, 4, [[1, 0.5], [2, 1, 1], [3, 0.35, 2], [4, 0.6, 3], [6, 0.24, 1], [8, 0.2, 2], [12, 0.08]], { wobble: 0.0028, speed: 6.1 }), tones(r, f, 0.5, [[3, 1, 0.09]]), 0.5), { half: true }),
  reed: S(0.12, (r, f) => filter(steady(r, f, 3.6, row(14, (k) => [k, (k % 2 ? 1 : 0.55) / k ** 0.85 / Math.sqrt(1 + (k * f / 2600) ** 4), k]), { rise: 0.05, wobble: 0.0035, speed: 5.2, apart: [-4, 5] }), r, 'band', 1300, 0.9, 0.5), { half: true }),
  melodica: S(0.08, (r, f) => steady(r, f, 3.2, row(16, (k) => [k, (k % 2 ? 1 : 0.35) / k ** 0.9 / Math.sqrt(1 + (k * f / 2900) ** 4), k]), { rise: 0.035, wobble: 0.004, speed: 5.6 }), { half: true }),
  flute: S(0.1, (r, f) => { const x = steady(r, f, 3.2, [[1, 1], [2, 0.32, 1], [3, 0.12, 2], [4, 0.04]], { rise: 0.045, wobble: 0.005, speed: 5.1 }), rnd = hiss(71), y = new Float32Array(x.length); for (let i = 0; i < y.length; i++) y[i] = rnd() * (0.35 + 0.9 * Math.exp(-i / r * 22)); return add(x, filter(y, r, 'band', Math.min(8000, f * 2.2), 1.4), 0.16); }, { half: true }),
  vibes: S(0.3, (r, f) => { const x = tones(r, f, 2.8, [[1, 1, 1.5], [4, 0.24, 0.36], [10.1, 0.07, 0.06]], { rise: 0.002 }); for (let i = 0; i < x.length; i++) x[i] *= 1 + 0.16 * Math.sin(TAU * 4.6 * i / r); return x; }),
  celesta: S(0.4, (r, f) => tones(r, f, 2.4, [[1, 1, 0.9], [2, 0.16, 0.5], [4, 0.36, 0.3, 1], [6.8, 0.1, 0.08, 2], [11.3, 0.05, 0.03]], { rise: 0.0015 })),
  musicbox: S(0.6, (r, f) => tones(r, f, 1.8, [[1, 1, 0.55], [2.02, 0.2, 0.3], [5.9, 0.3, 0.1, 1], [9.6, 0.12, 0.04]], { rise: 0.001 })),
  brass: S(0.05, (r, f) => { const x = saw(r, f, 1.4, { from: 500, to: 3000, close: 0.03, apart: [-7, 0, 8], rise: 0.02, fall: 1, bite: 1.1 }); return bend(filter(x, r, 'band', 1100, 0.8, 0.4), 1.1); }),
  pad: S(0.6, (r, f) => { const x = saw(r, f, 5, { from: 700, to: 1500, close: 1.6, apart: [-9, 0, 8], rise: 0.45 }); return filter(x, r, 'high', 120, 0.7); }, { half: true }),
  pluck: S(0.12, (r, f) => saw(r, f, 0.9, { from: 5200, to: 500, close: 0.07, apart: [-6, 6], fall: 4.5 })),
  saw: S(0.1, (r, f) => { const x = saw(r, f, 3.6, { from: 3600, to: 1700, close: 0.35, apart: [-8, 7], rise: 0.012 }); return filter(x, r, 'high', 160, 0.7); }),
  kickSoft: D(0.55, (r) => hit(r, 0.4, [[110, 52, 0.03, 0.14, 1], [160, 104, 0.02, 0.05, 0.4]], [['low', 900, 0.7, 0.012, 0.7]])),
  kickTight: D(0.72, (r) => hit(r, 0.35, [[190, 58, 0.022, 0.11, 1], [230, 116, 0.02, 0.05, 0.5]], [['band', 3200, 0.8, 0.005, 1.4]], { drive: 1.5 })),
  kickDust: D(0.7, (r) => filter(hit(r, 0.4, [[140, 54, 0.03, 0.13, 1], [200, 108, 0.03, 0.07, 0.45]], [['low', 1200, 0.7, 0.012, 1]], { drive: 2.2 }), r, 'low', 3200, 0.7)),
  kickDeep: D(0.75, (r) => hit(r, 0.55, [[150, 48, 0.035, 0.2, 1], [180, 98, 0.03, 0.08, 0.5]], [['band', 2200, 0.8, 0.005, 0.9]], { drive: 1.6 })),
  kickHouse: D(0.78, (r) => hit(r, 0.45, [[260, 52, 0.026, 0.16, 1], [300, 106, 0.024, 0.06, 0.45]], [['band', 3800, 0.8, 0.004, 1.2]], { drive: 1.8 })),
  snareTight: D(0.5, (r) => hit(r, 0.3, [[260, 196, 0.012, 0.05, 0.8], [400, 332, 0.012, 0.035, 0.4]], [['high', 1700, 0.7, 0.055, 0.8], ['band', 5200, 0.7, 0.03, 0.8]], { drive: 1.4 })),
  snareDust: D(0.45, (r) => filter(hit(r, 0.3, [[230, 178, 0.014, 0.06, 0.9]], [['band', 2300, 0.6, 0.07, 1.6]], { drive: 1.8 }), r, 'low', 5200, 0.7)),
  snareGate: D(0.55, (r) => { const x = hit(r, 0.34, [[240, 182, 0.015, 0.09, 0.8]], [['high', 1200, 0.7, 0.4, 0.75]], { drive: 1.5 }); for (let i = 0; i < x.length; i++) { const t = i / r; if (t > 0.2) x[i] *= Math.exp(-(t - 0.2) * 60); } return x; }),
  clap: D(0.42, (r) => hit(r, 0.35, [], [['band', 1500, 0.9, 0.005, 1.6], ['band', 1600, 0.9, 0.005, 1.5, 0.011], ['band', 1500, 0.9, 0.006, 1.5, 0.022], ['band', 1700, 0.8, 0.075, 1.8, 0.032]], { drive: 1.3 })),
  brush: D(0.3, (r) => hit(r, 0.35, [[210, 180, 0.02, 0.03, 0.25]], [['high', 2200, 0.6, 0.07, 0.8], ['band', 4200, 0.6, 0.04, 0.6, 0.008]])),
  swish: D(0.16, (r) => { const n = Math.ceil(r * 0.32), x = new Float32Array(n), rnd = hiss(97); for (let i = 0; i < n; i++) x[i] = rnd() * Math.sin(Math.PI * i / n) ** 2; return filter(x, r, 'band', 4600, 0.6); }),
  hat: D(0.2, (r) => metal(r, 0.12, 0.018, 6800, 101)),
  hatDust: D(0.18, (r) => filter(metal(r, 0.12, 0.022, 4600, 103), r, 'low', 8200, 0.7)),
  hatOpen: D(0.22, (r) => metal(r, 0.4, 0.1, 6400, 107)),
  rim: D(0.4, (r) => hit(r, 0.12, [[1720, 1680, 0.01, 0.012, 0.7], [820, 800, 0.01, 0.02, 0.6], [420, 400, 0.01, 0.02, 0.3]], [['band', 3500, 0.8, 0.004, 0.6]])),
  tom: D(0.6, (r) => hit(r, 0.5, [[190, 108, 0.05, 0.16, 1], [300, 178, 0.04, 0.07, 0.3]], [['low', 1500, 0.7, 0.012, 0.6]], { drive: 1.2 })),
  cajon: D(0.65, (r) => hit(r, 0.35, [[130, 76, 0.02, 0.09, 1], [240, 168, 0.02, 0.05, 0.5]], [['low', 1300, 0.7, 0.016, 0.9]], { drive: 1.2 })),
  cajonSlap: D(0.42, (r) => hit(r, 0.25, [[340, 290, 0.01, 0.03, 0.6]], [['band', 2600, 0.6, 0.026, 1.4], ['high', 4500, 0.7, 0.05, 0.4]])),
  cajonTap: D(0.3, (r) => hit(r, 0.12, [[420, 380, 0.01, 0.014, 0.6]], [['band', 2100, 0.8, 0.009, 1]])),
  palmas: D(0.36, (r) => hit(r, 0.2, [], [['band', 1150, 1.4, 0.009, 1.7], ['band', 2300, 1, 0.013, 1.2, 0.004], ['band', 1600, 1, 0.03, 0.5, 0.009]])),
  shaker: D(0.16, (r) => { const n = Math.ceil(r * 0.11), x = new Float32Array(n), rnd = hiss(113); for (let i = 0; i < n; i++) { const t = i / r; x[i] = rnd() * Math.min(1, t / 0.022) * Math.exp(-Math.max(0, t - 0.022) / 0.018); } return filter(x, r, 'high', 5200, 0.7); }),
  sleigh: D(0.24, (r) => { const x = tones(r, 1, 0.45, [2760, 3420, 4180, 4890, 5630, 6710, 7480].map((f, i) => [f, 0.5 - i * 0.04, 0.09 + (i % 3) * 0.03, i])), g = grains(r, 0.45, 26, 5600, 127, 0.55); return add(x, g, 1.6); }),
  crackle: D(0.2, (r) => { const n = Math.ceil(r * 3.2), x = new Float32Array(n), rnd = hiss(131); let low = 0; for (let i = 0; i < n; i++) { low += (rnd() - low) * 0.12; x[i] = low * 0.16; } for (let g = 0; g < 60; g++) { const s = Math.floor((rnd() * 0.5 + 0.5) * n), a = (rnd() * 0.5 + 0.5) ** 3; for (let i = 0; i < 50 && s + i < n; i++) x[s + i] += rnd() * a * Math.exp(-i / 9); } return filter(x, r, 'high', 500, 0.7); }),
};
const LEVEL = 0.12; // how strong each pitched sound is made (rms of its first quarter of a second)
export const GRID = 3; // one sound serves three neighbouring pitches: it is played a semitone faster or slower

/** One sound, ready to play: starts and ends in silence */
export function make(name, pitch) {
  const v = VOICES[name], rate = v.half ? 24000 : 48000, x = v.build(rate, hertz(pitch));
  if (v.drum) scale(x, v.level / top(x)); // a stroke is measured by its peak
  else { const from = Math.floor(rate * 0.01), span = Math.min(x.length - from, Math.floor(rate * (v.tail > 0.5 ? 1.2 : 0.3))); let sum = 0; for (let i = 0; i < span; i++) sum += x[from + i] ** 2; scale(x, Math.min(LEVEL / Math.sqrt(sum / span || 1), 0.9 / top(x))); }
  const a = Math.floor(rate * (v.drum ? 0.0004 : 0.0015)), b = Math.min(x.length >> 1, Math.floor(rate * 0.05)), n = x.length; // soft edges: no click
  for (let i = 0; i < a; i++) x[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / a);
  for (let i = 0; i < b; i++) x[n - 1 - i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / b);
  return { x, rate };
}
/** A room: noise that dies away, darker the longer it lasts. Left and right are different, that makes it wide */
export function room(rate, seconds, side) {
  const n = Math.ceil(rate * seconds), x = new Float32Array(n), rnd = hiss(side ? 211 : 199); let low = 0, sum = 0;
  for (let i = Math.floor(rate * 0.012); i < n; i++) { const t = i / n, k = 0.65 * (1 - t) + 0.12; low += (rnd() - low) * k; x[i] = low * Math.exp(-t * 6.2); }
  filter(x, rate, 'high', 220, 0.7); for (let i = 0; i < n; i++) sum += x[i] * x[i]; return scale(x, 1 / Math.sqrt(sum || 1));
}
