/* Skyline Crew - deterministic core. The SAME files run in the page (player) and on the server (score check).
 *
 * Rules for the core: integers only, state changes only in step(), randomness only from s.rng,
 * no DOM, no Date, no Math.random, no Math.sin/cos/pow (engines may round them differently).
 */
(function (root) {
  'use strict';
  const A = root.CdrSkyline = root.CdrSkyline || {};
  A.TPS = 60;
  A.MAX_TICKS = 60 * 60 * 10;          // hard end after 10 minutes: bounds log size and replay time
  A.MAX_LOG_CHARS = 48000;
  A.DROP = 1;                          // the only button

  /* xorshift128, integer only */
  A.rng = function (seed) {
    let h = seed >>> 0;
    const next = () => { h = (h + 0x9e3779b9) | 0; let t = h ^ (h >>> 16); t = Math.imul(t, 0x21f0aaad); t ^= t >>> 15; t = Math.imul(t, 0x735a2d97); return (t ^ (t >>> 15)) >>> 0; };
    let x = next(), y = next(), z = next(), w = next() | 1;
    const u32 = () => { const t = x ^ (x << 11); x = y; y = z; z = w; w = (w ^ (w >>> 19) ^ t ^ (t >>> 8)); return w >>> 0; };
    return { int: (n) => u32() % n, range: (a, b) => a + (u32() % (b - a + 1)), chance: (pct) => (u32() % 100) < pct };
  };
  A.clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;

  /* A.game = { create(seed), step(state) } comes from skyline.js */
  A.create = function (seed) {
    const s = A.game.create(seed >>> 0);
    s.tick = 0; s.prev = 0; s.over = false; s.events = [];
    return s;
  };
  /* one tick; s.events is output for sound and particles only and never read back by the core */
  A.step = function (s, buttons) {
    if (s.over) return;
    const b = buttons & A.DROP;
    s.events.length = 0;
    s.pressed = b & ~s.prev;
    A.game.step(s);
    s.prev = b;
    s.tick++;
    if (s.tick >= A.MAX_TICKS) s.over = true;
  };

  /* input log: runs of (button, ticks) as base64url groups. First char = button (0 or 1),
   * then the run length in 5 bit groups, low first, bit 6 = more follows. */
  const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const REV = {}; for (let i = 0; i < 64; i++) REV[AB[i]] = i;
  A.Recorder = function () {
    let out = '', cur = -1, n = 0;
    const flush = () => { if (n > 0) { out += AB[cur]; let v = n; do { const d = v & 31; v >>>= 5; out += AB[v ? d | 32 : d]; } while (v); } };
    return {
      push(b) { b &= A.DROP; if (b === cur) n++; else { flush(); cur = b; n = 1; } },
      finish() { flush(); n = 0; cur = -1; return out; },
    };
  };
  A.decode = function (log) {
    if (typeof log !== 'string' || log.length === 0 || log.length > A.MAX_LOG_CHARS) return null;
    const runs = []; let i = 0, total = 0, last = -1;
    while (i < log.length) {
      const b = REV[log[i++]]; if (b === undefined || b > A.DROP) return null;
      let n = 0, sh = 0, d;
      do { d = REV[log[i++]]; if (d === undefined || sh > 15) return null; n += (d & 31) << sh; sh += 5; } while (d & 32);
      if (n < 1 || b === last) return null;         // canonical form only
      last = b; total += n; if (total > A.MAX_TICKS) return null;
      runs.push(b, n);
    }
    return { runs, ticks: total };
  };

  /* Plays a log again. advance(maxTicks) lets the server spread the work over several frames. */
  A.replay = function (seed, log) {
    const d = A.decode(log);
    if (!d) return { done: true, ok: false, reason: 'bad_log', advance() { return true; } };
    const s = A.create(seed), r = { done: false, ok: false, reason: null, score: 0, floors: 0, ticks: d.ticks };
    let ri = 0, left = d.runs[1];
    r.advance = function (max) {
      if (r.done) return true;
      while (max-- > 0) {
        if (ri >= d.runs.length) { r.done = true; r.ok = s.over; r.reason = s.over ? null : 'unfinished'; r.score = s.score; r.floors = s.floors; return true; }
        if (s.over) { r.done = true; r.reason = 'input_after_end'; return true; }
        A.step(s, d.runs[ri]);
        if (--left === 0) { ri += 2; left = d.runs[ri + 1]; }
      }
      return false;
    };
    return r;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = A;
})(typeof globalThis !== 'undefined' ? globalThis : this);
