// Plays the tapes. Every box has a small desk of its own (parts, room, echo, the box itself, distance, direction) and all of them
// run into one limiter. Notes are put on the sound card's clock ahead of time, so a slow frame can't delay them.
import { TAPES, compose, place } from './tapes.js';
import { GRID, VOICES, make, room as impulse } from './voices.js';

const LOOK = 1.0;      // s that notes are scheduled ahead
const EARLY = 8;       // s ahead that sounds are worked out
const NEED = 2.5;      // s of music whose sounds must be there before a box comes in
const LATE = 0.05;     // s a note may come late (a hitch of the game); later than that it is left out
const PATIENCE = 4;    // s without an answer of the helper, then the page works the sounds out itself
const KEEP = 30;       // s after the last box until the worked-out sounds are thrown away

/** Stops every planned change of a level and stays where it is now */
const hold = (p, at) => { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at); else { const v = p.value; p.cancelScheduledValues(at); p.setValueAtTime(v, at); } };
const curve = () => { const n = 2049, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); } return c; };
const node = (c, kind, set = {}) => { const n = c[`create${kind}`](); for (const [k, v] of Object.entries(set)) if (k === 'type') n.type = v; else n[k].value = v; return n; };

export class Room {
  /** ctx: AudioContext, time: Time of time.js, worker: () => Worker, or nothing (then the page works the sounds out itself) */
  constructor(ctx, time, worker) {
    Object.assign(this, { ctx, time, worker, helper: null, decks: new Map(), cache: new Map(), asked: new Set(), rooms: new Map(), idle: 0, still: 0, look: LOOK });
    this.master = node(ctx, 'Gain'); this.limit = node(ctx, 'DynamicsCompressor', { threshold: -6, knee: 0, ratio: 16, attack: 0.002, release: 0.16 });
    this.trim = node(ctx, 'Gain', { gain: 10 ** (-0.6 * 6 * (15 / 16) / 20) }); this.soft = node(ctx, 'WaveShaper'); // a compressor node always makes up for what it takes away; taken back here
    this.soft.curve = curve(); // whatever still gets through is bent, never cut: the output can't pass -0.4 dB
    this.master.connect(this.limit); this.limit.connect(this.trim); this.trim.connect(this.soft); this.soft.connect(ctx.destination);
  }

  /** 0 to 1 */
  volume(v, at = this.ctx.currentTime) { this.master.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), at, 0.05); }

  // The sounds -----------------------------------------------------------------------
  key(voice, pitch) { return VOICES[voice].drum ? voice : `${voice}|${Math.round(pitch / GRID) * GRID}`; }
  keep(key, x, rate) { const b = this.ctx.createBuffer(1, x.length, rate); b.getChannelData(0).set(x); this.cache.set(key, b); return b; }
  sound(voice, pitch) { const key = this.key(voice, pitch), b = this.cache.get(key); if (b) return b; const s = make(voice, Math.round(pitch / GRID) * GRID); return this.keep(key, s.x, s.rate); }
  /** Asks for a sound that will be needed soon */
  want(voice, pitch) {
    const key = this.key(voice, pitch); if (this.cache.has(key) || this.asked.has(key)) return;
    if (this.worker && !this.helper) {
      try { this.helper = this.worker(); this.helper.onmessage = (e) => { this.still = 0; this.asked.delete(e.data[0]); this.keep(...e.data); }; this.helper.onerror = () => this.alone(); } catch { this.alone(); }
    }
    this.asked.add(key);
    if (this.helper) this.helper.postMessage([key, voice, Math.round(pitch / GRID) * GRID]);
  }
  /** No helper to be had, or one that says nothing for four seconds: from now on the page does it, one sound at each step */
  alone() { this.helper?.terminate(); this.helper = this.worker = null; this.asked.clear(); }
  room(seconds) { let b = this.rooms.get(seconds); if (!b) { const c = this.ctx, l = impulse(c.sampleRate, seconds, 0); b = c.createBuffer(2, l.length, c.sampleRate); b.getChannelData(0).set(l); b.getChannelData(1).set(impulse(c.sampleRate, seconds, 1)); this.rooms.set(seconds, b); } return b; }

  // The boxes --------------------------------------------------------------------------
  /** box: { id, tape, seed, start (server ms), level 0-1 } */
  add(box) { this.remove(box.id, 0.05); const d = new Deck(this, box); this.decks.set(box.id, d); this.idle = 0; return d; }
  remove(id, fade = 0.12) { const d = this.decks.get(id); if (d) { this.decks.delete(id); d.end(fade); } }

  /** About 20 times a second while a box plays. Returns false when there is nothing left to do. */
  tick() {
    if (this.decks.size) this.idle = 0; else if (++this.idle >= KEEP * 20) { this.cache.clear(); this.rooms.clear(); this.asked.clear(); this.helper?.terminate(); this.helper = null; return false; } // counted first: a sound card that never starts must not keep this going
    const decks = [...this.decks.values()], again = this.time.step(!decks.some((d) => d.begun));
    if (!this.time.running || !this.time.known) return true;
    if (!this.helper || !this.asked.size) this.still = 0; else if (++this.still > PATIENCE * 20) this.alone();
    if (!this.helper) for (const key of this.asked) { this.asked.delete(key); const [voice, pitch] = key.split('|'); if (!this.cache.has(key)) { this.sound(voice, Number(pitch || 60)); break; } }
    for (const d of decks) { if (again && d.begun) d.enter(0.12); d.pump(); }
    return true;
  }
}

class Deck {
  constructor(room, { id, tape, seed, start, level = 1 }) {
    const c = room.ctx, t = TAPES[tape]; Object.assign(this, { room, id, tape, seed, start, live: new Set(), songs: new Map(), bus: new Map(), begun: false, at: null });
    this.mix = node(c, 'Gain', { gain: 0 }); this.pumped = node(c, 'Gain'); this.pumped.connect(this.mix);
    // the box: small loudspeakers in a plastic case
    const box = [node(c, 'BiquadFilter', { type: 'highpass', frequency: 58, Q: 0.7 }), node(c, 'BiquadFilter', { type: 'peaking', frequency: 125, Q: 0.9, gain: 1 }), node(c, 'BiquadFilter', { type: 'peaking', frequency: 320, Q: 0.8, gain: -2 }), node(c, 'BiquadFilter', { type: 'highshelf', frequency: 2600, gain: 4.5 }), node(c, 'BiquadFilter', { type: 'lowpass', frequency: 14500, Q: 0.6 })];
    this.level = node(c, 'Gain', { gain: level ** 1.6 * t.level }); this.dull = node(c, 'BiquadFilter', { type: 'lowpass', frequency: 18000, Q: 0.5 }); this.pan = node(c, 'StereoPanner'); this.near = node(c, 'Gain', { gain: 0 });
    this.chain = [this.mix, ...box, this.level, this.dull, this.pan, this.near]; this.chain.reduce((a, b) => { a.connect(b); return b; }); this.near.connect(room.master);
    this.verb = node(c, 'Convolver'); this.verb.normalize = false; this.verb.buffer = room.room(t.room); this.verb.connect(this.mix);
    this.extra = [this.verb, this.pumped];
    if (t.echo) { // [sixteenths, how much comes back]
      const d = c.createDelay(2), back = node(c, 'Gain', { gain: t.echo[1] }), f = node(c, 'BiquadFilter', { type: 'lowpass', frequency: 2300, Q: 0.5 }), h = node(c, 'BiquadFilter', { type: 'highpass', frequency: 260, Q: 0.5 });
      this.echo = d; d.connect(f); f.connect(h); h.connect(back); back.connect(d); h.connect(this.mix); this.extra.push(d, back, f, h);
    }
  }

  volume(level, at = this.room.ctx.currentTime) { this.level.gain.setTargetAtTime(level ** 1.6 * TAPES[this.tape].level, at, 0.05); }
  /** What the ear gets: gain 0 to 1, side -1 to 1, far 0 to 1 (high tones get lost on the way), wall 0 or 1 (something is between) */
  place(gain, side = 0, far = 0, wall = 0, at = this.room.ctx.currentTime) {
    this.near.gain.setTargetAtTime(gain * (1 - 0.45 * wall), at, 0.08); this.pan.pan.setTargetAtTime(side * (1 - 0.6 * wall), at, 0.08); this.dull.frequency.setTargetAtTime(18000 * 0.16 ** far * 0.05 ** wall, at, 0.12);
  }

  song(k) {
    let s = this.songs.get(k);
    if (!s) { s = compose(this.tape, this.seed, k); this.songs.set(k, s); for (const i of this.songs.keys()) if (i < k - 1) this.songs.delete(i); }
    return s;
  }
  zero(k) { return this.room.time.zero(this.start + k * TAPES[this.tape].length * 1000); }
  /** The desk of one song: each part gets its voice, its level, its side, its share of the room and of the echo */
  part(k, name) {
    const id = `${k}|${name}`; let b = this.bus.get(id); if (b) return b;
    const c = this.room.ctx, [voice, gain, side, verb = 0, echo = 0] = this.song(k).mix[name], pumped = TAPES[this.tape].duck && (name === 'p' || name === 'a');
    b = { voice, k, nodes: [node(c, 'Gain', { gain }), node(c, 'StereoPanner', { pan: side })] }; b.nodes[0].connect(b.nodes[1]); b.nodes[1].connect(pumped ? this.pumped : this.mix);
    for (const [amount, to] of [[verb * 1.35, this.verb], [echo, this.echo]]) if (amount && to) { const s = node(c, 'Gain', { gain: amount }); b.nodes[1].connect(s); s.connect(to); b.nodes.push(s); }
    this.bus.set(id, b); return b;
  }

  /** Comes in softly at the place where the tape is now. What was scheduled before is taken back. */
  enter(fade, at = this.room.ctx.currentTime) {
    this.hush(at, fade / 2); const g = this.mix.gain, from = this.begun ? at + fade / 2 : at;
    if (this.begun) { hold(g, at); g.linearRampToValueAtTime(0, from); } else g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(1, from + fade); this.begun = true;
    const { index, second } = place(this.tape, 0, (at + 0.02 - this.zero(0)) * 1000), notes = this.song(index).notes; let n = 0; while (n < notes.length && notes[n][0] < second) n++; this.at = [index, n];
  }
  hush(at, fade) { for (const src of this.live) { try { src.stop(at + fade + 0.01); } catch { /* it has ended */ } } this.live.clear(); }

  /** From a moment of the card's clock on: the notes of the next seconds, over the end of a song into the next */
  *ahead(from, seconds) {
    let { index } = place(this.tape, 0, (from - this.zero(0)) * 1000);
    for (; this.zero(index) < from + seconds; index++) { const z = this.zero(index), s = this.song(index); for (const n of s.notes) { if (z + n[0] < from) continue; if (z + n[0] > from + seconds) return; yield [s.mix[n[1]][0], n[2], z + n[0]]; } }
  }

  pump() {
    const { ctx, look } = this.room, now = ctx.currentTime; let ready = true;
    if (!this.begun || now > (this.asked || 0)) { this.asked = now + 0.5; for (const [voice, pitch, when] of this.ahead(now, Math.min(EARLY, look * EARLY))) { this.room.want(voice, pitch); if (when < now + NEED && !this.room.cache.has(this.room.key(voice, pitch))) ready = false; } }
    if (!this.begun) { if (!ready) return; this.enter(0.25); }
    for (;;) {
      const [k, n] = this.at, s = this.song(k); if (n >= s.notes.length) { this.at = [k + 1, 0]; if (this.zero(k + 1) > now + look) break; this.tidy(k); continue; }
      const note = s.notes[n], when = this.zero(k) + note[0]; if (when > now + look) break;
      this.play(k, when, note); this.at[1]++;
    }
  }
  /** The parts of songs that are over, after their echo has gone */
  tidy(k) { for (const [id, b] of this.bus) if (b.k < k) { for (const n of b.nodes) n.disconnect(); this.bus.delete(id); } }

  play(k, when, [second, name, pitch, loud, long]) {
    const { ctx } = this.room, now = ctx.currentTime; if (when < now - LATE) return; when = Math.max(when, now);
    const p = this.part(k, name), v = VOICES[p.voice], b = this.room.sound(p.voice, pitch), src = ctx.createBufferSource(), g = ctx.createGain(),
      off = (Math.round(second * 1000) % 7 - 3) * (v.drum ? 0.006 : 0.0007), speed = (v.drum ? 1 : 2 ** ((pitch - Math.round(pitch / GRID) * GRID) / 12)) * (1 + (name === 'kick' ? 0 : off)), all = b.duration / speed; // no two strokes of a hand are the same: a hair higher or lower, equal for everybody
    src.buffer = b; src.playbackRate.value = speed; g.gain.setValueAtTime(loud, when);
    if (!v.drum && long < all - v.tail) { g.gain.setValueAtTime(loud, when + long); g.gain.setTargetAtTime(0, when + long, v.tail / 4); }
    src.connect(g); g.connect(p.nodes[0]); src.start(when); src.stop(when + (v.drum ? all : Math.min(all, long + v.tail * 1.6))); this.live.add(src);
    src.onended = () => { this.live.delete(src); g.disconnect(); };
    const { duck, echo } = TAPES[this.tape]; // the beat makes room for itself
    if (duck && name === 'kick') { const d = this.pumped.gain; d.setTargetAtTime(1 - duck, when, 0.008); d.setTargetAtTime(1, when + 0.07, 0.09); }
    if (echo && this.echo && this.pace !== k) { this.pace = k; this.echo.delayTime.setValueAtTime(this.song(k).beat / 4 * echo[0], when); }
  }

  end(fade, at = this.room.ctx.currentTime) {
    const g = this.mix.gain; hold(g, at); g.linearRampToValueAtTime(0, at + fade); this.hush(at, fade);
    setTimeout(() => { for (const n of [...this.chain, ...this.extra, ...[...this.bus.values()].flatMap((b) => b.nodes)]) n.disconnect(); }, fade * 1000 + 300);
  }
}
