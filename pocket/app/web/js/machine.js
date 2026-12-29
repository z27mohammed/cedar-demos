// Runs the game on one canvas: fixed 60 ticks per second for the core, drawing as often as the screen allows.
// The button of a tick comes from the player, or from a recorded log (the demo).
import { W, view, Fx } from './ink.js';
import { sample, clearInput } from './input.js';
import { scene } from './scene.js';

const A = globalThis.CdrSkyline, TICK = 1000 / A.TPS, PAUSE_MS = 240000, PAUSES = 18;     // the server counts 5 minutes and 20 pauses per run, we stop a little earlier

export function logSource(log) {
  const d = A.decode(log); let i = 0, left = d.runs[1];
  return () => { if (i >= d.runs.length) return -1; const b = d.runs[i]; if (--left === 0) { i += 2; left = d.runs[i + 1]; } return b; };
}

export class Machine {
  constructor(canvas) { this.canvas = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.frame = this.frame.bind(this); this.raf = 0; }

  /** next() gives the button of the next tick, -1 = the recording is over. Without it the player plays.
   *  on = { hud(hud, score), end(log, state), pause(bool), pauseTime(ms), pauseOver() } */
  load({ seed, next, on }) {
    this.stop();
    this.s = A.create(seed); this.next = next || sample; this.live = !next; this.on = on;
    this.rec = A.Recorder(); this.fx = new Fx(); this.v = scene.view();
    this.cur = this.prev = scene.snap(this.s); this.acc = 0; this.time = 0; this.after = 0; this.paused = false; this.running = false; this.ended = false; this.pauseLeft = PAUSE_MS; this.pauses = 0; this.shown = '';
    this.fit(); this.draw(0); this.sendHud();
  }
  /** Backing store follows the size on screen, so vectors stay sharp however big the phone is drawn. */
  fit() {
    const w = this.canvas.offsetWidth || W, k = Math.min(3, Math.max(0.5, (w * (devicePixelRatio || 1)) / W));
    view.H = Math.round(W * Math.min(2.4, Math.max(0.6, (this.canvas.offsetHeight || w) / w)));
    this.canvas.width = Math.round(W * k); this.canvas.height = Math.round(view.H * k); this.k = k;
  }
  start() { this.running = true; clearInput(); this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); clearInterval(this.pauseTimer); }
  pause(on) {
    if (this.ended || !this.live || on === this.paused) return;
    this.paused = on; clearInterval(this.pauseTimer);
    if (on) { this.pauses++; cancelAnimationFrame(this.raf); this.pausedAt = performance.now(); this.pauseTimer = setInterval(() => { this.on.pauseTime(this.pauseRest()); if (this.pauseRest() <= 0) this.on.pauseOver(); }, 500); }
    else { this.pauseLeft -= performance.now() - this.pausedAt; clearInput(); this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
    this.on.pause(on);
  }
  canPause() { return this.pauseLeft > 3000 && this.pauses < PAUSES; }
  pauseRest() { return this.paused ? this.pauseLeft - (performance.now() - this.pausedAt) : this.pauseLeft; }

  tick(b) {
    this.rec.push(b); this.prev = this.cur;
    A.step(this.s, b);
    for (const e of this.s.events) scene.event(e, this.s, this.v, this.fx, this.live);
    this.cur = scene.snap(this.s); this.button = b;
  }
  frame(now) {
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.max(0, Math.min(100, now - this.last)); this.last = now;
    if (this.paused || !this.running) return;
    if (!this.s.over) {
      this.acc += dt;
      while (this.acc >= TICK && !this.s.over) { const b = this.next(); if (b < 0) return this.finish(); this.acc -= TICK; this.tick(b); }
      this.sendHud();
    } else if ((this.after += dt) > scene.outro) return this.finish();
    this.time += dt / 1000; this.fx.update(dt / 1000);
    this.draw(this.s.over ? 1 : this.acc / TICK);
  }
  finish() { this.stop(); this.ended = true; this.on.end(this.rec.finish(), this.s); }
  draw(a) {
    const g = this.g; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.globalAlpha = 1;
    const [ox, oy] = this.fx.offset(); if (ox || oy) { g.fillStyle = scene.ground; g.fillRect(0, 0, W, view.H); g.translate(ox, oy); }
    scene.draw(g, this.s, this.prev, this.cur, a, this.v, this.fx, this.time);
  }
  sendHud() {
    const hud = scene.hud(this.s), key = `${this.s.score} ${hud.floors} ${hud.clean}`;
    if (key !== this.shown) { this.shown = key; this.on.hud(hud, this.s.score); }
  }
}
