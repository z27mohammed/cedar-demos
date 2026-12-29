// Drawing kit for the game: flat inks, halftone, a slight print offset, particles. The picture is always 540 units wide, its height follows the phone.
import { still } from './util.js';
export const W = 540, view = { H: 960 };
const TAU = Math.PI * 2;

const cache = new Map();
/** Halftone fill as a repeating pattern */
export function tex(ctx, color, step, size) {
  const k = `${color}${step}${size}`; let p = cache.get(k);
  if (!p) {
    const c = document.createElement('canvas'), n = step * 2; c.width = c.height = n * 2; const g = c.getContext('2d'); g.scale(2, 2); g.fillStyle = color;
    for (const [x, y] of [[step / 2, step / 2], [step * 1.5, step * 1.5]]) { g.beginPath(); g.arc(x, y, size, 0, TAU); g.fill(); }
    p = ctx.createPattern(c, 'repeat'); p.setTransform(new DOMMatrix().scale(0.5)); cache.set(k, p);
  }
  return p;
}
export const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
export const rr = (g, x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (c) { g.fillStyle = c; g.fill(); } };
export const disc = (g, x, y, r, c) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fillStyle = c; g.fill(); };
export const line = (g, x1, y1, x2, y2, w, c, cap = 'round') => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineWidth = w; g.strokeStyle = c; g.lineCap = cap; g.stroke(); };
const ring = (g, x, y, r, w, c) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
function text(g, s, x, y, size, c) {
  g.font = `${size}px Lalezar, Tajawal, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = /[\u0600-\u06ff]/.test(s) ? 'rtl' : 'ltr'; g.fillStyle = c; g.fillText(s, x, y + size * 0.06);
}

/** Particles, floating texts, shake. Purely visual: nothing here is ever read by the core. */
export class Fx {
  constructor() { this.list = []; this.mag = 0; }
  add(o) { if (this.list.length < 260) this.list.push({ vx: 0, vy: 0, g: 0, life: 0.5, age: 0, size: 4, c: '#fff', kind: 'chip', rot: 0, spin: 0, drag: 0, ...o }); }
  burst(x, y, n, colors, { speed = 120, size = 4, life = 0.55, g = 260, dir = null, spread = TAU } = {}) {
    if (still()) n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) { const a = dir === null ? Math.random() * TAU : dir + (Math.random() - 0.5) * spread, v = speed * (0.35 + Math.random() * 0.8); this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, life: life * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.8), c: colors[(Math.random() * colors.length) | 0], rot: Math.random() * 6, spin: (Math.random() - 0.5) * 14 }); }
  }
  ring(x, y, c, to = 40, life = 0.4, size = 5) { this.add({ x, y, c, kind: 'ring', to, life, size }); }
  say(s, x, y, c, size = 26, life = 0.8) { this.add({ s, x, y, c, kind: 'text', vy: -46, drag: 2.5, life, size }); }
  shake(m) { if (!still()) this.mag = Math.max(this.mag, m); }
  update(dt) {
    this.mag = Math.max(0, this.mag - dt * 34 - this.mag * dt * 5);
    for (const p of this.list) { p.age += dt; p.vy += p.g * dt; if (p.drag) { p.vx -= p.vx * p.drag * dt; p.vy -= p.vy * p.drag * dt; } p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; }
    if (this.list.length) this.list = this.list.filter((p) => p.age < p.life);
  }
  offset() { return this.mag > 0.1 ? [(Math.random() - 0.5) * this.mag, (Math.random() - 0.5) * this.mag] : [0, 0]; }
  draw(g) {
    for (const p of this.list) {
      const k = p.age / p.life;
      if (p.kind === 'text') { g.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; const s = p.size * (k < 0.15 ? 0.6 + k * 2.7 : 1); text(g, p.s, p.x, p.y, s, p.c); g.globalAlpha = 1; continue; }
      if (p.kind === 'ring') { const e = 1 - (1 - k) ** 3; ring(g, p.x, p.y, p.to * e, p.size * (1 - k) + 0.1, p.c); continue; }
      const s = p.size * (1 - k * k);
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.c; g.fillRect(-s, -s * 0.6, s * 2, s * 1.2); g.restore();
    }
  }
}
/** A thin printed frame, like the border of a matchbox label. */
export function frame(g, c, inset = 8) { g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(inset, inset, W - inset * 2, view.H - inset * 2); }
