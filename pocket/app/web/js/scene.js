// Draws the game: the tower grows out of a waking city, the sky changes with the height. Only reads the core's state.
import { W, view, tex, rect, rr, disc, line, frame } from './ink.js';
import { sfx, tone, hz } from './audio.js';
import { INK as I } from './label.js';
import { lerp, t } from './util.js';

// FH = height of a floor, HANG = how far the hanging floor is above the top of the tower. The rest follows the height of the picture.
const U = 16, S = 1.62, OX = W / 2 - 160 * S, FH = 40, HANG = 3.05 * FH, 
  base = (f) => view.H - 90 - Math.min(f * FH, Math.max(0, view.H * 0.34 - 90));      // the tower grows from the ground up, then the camera climbs with it
const SKY = [['#f4b3a2', '#e9967f'], ['#f6cf8f', '#eeb068'], ['#a9d3cf', '#7fb9b4'], ['#e58f6d', '#c96a50'], ['#3f5a6b', '#2f4757'], ['#22333f', '#192731']];
const WALLS = ['#fbe7b0', '#d8472f', '#2f8f8a', '#f1efe2', '#e7a23b'], WIN = ['#27323f', '#fbe7b0', '#fbe7b0', '#2f8f8a', '#27323f'];
const mix = (a, b, k) => { const h = (c, i) => parseInt(c.slice(i, i + 2), 16); return `rgb(${[1, 3, 5].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * k)).join()})`; };
const X = (x) => OX + (x / U) * S;

function floor(g, x, y, w, n, over = false) {
  const c = n % WALLS.length, h = FH; rect(g, x + 4, y + 4, w, h, 'rgba(39,50,63,.18)'); rect(g, x, y, w, h, I.ink); if (w > 5) { rect(g, x + 2.5, y + 2.5, w - 5, h - 5, WALLS[c]); rect(g, x + 2.5, y + h - 8, w - 5, 5.5, 'rgba(39,50,63,.28)'); }
  const k = Math.floor((w - 12) / 21), pad = (w - k * 21 + 8) / 2; for (let i = 0; i < k; i++) rect(g, x + pad + i * 21, y + 9, 13, 18, (n * 7 + i * 3) % 5 === 0 && !over ? I.c : WIN[c]);
}
/* view = private state for drawing. snap = the numbers to blend between two ticks. draw(g, core state, last snap, this snap, 0..1 between them, ...) */
export const scene = {
  ground: SKY[0][0], outro: 1400,
  view: () => ({ cam: 0, cuts: [], glow: 0, clouds: Array.from({ length: 7 }, (_, i) => [i * 113, 40 + (i * 71) % 260, 0.6 + (i % 3) * 0.3]) }),
  snap: (s) => ({ x: s.x, n: s.floors }),
  event(e, s, v, fx, snd) {
    const y = base(s.floors) - FH, x = X(s.top.x) + (s.top.w / U) * S / 2, ink = s.floors > 44 ? I.c : I.ink;      // light words on the night sky
    if (e === 'clean') { v.glow = 1; fx.say(s.streak > 1 ? t('clean_streak', s.streak) : t('clean'), x, Math.max(84, y - HANG - 14), ink, 30 + Math.min(16, s.streak * 2), 0.9); fx.burst(X(s.top.x), y + FH, 5, [I.c, '#fff'], { dir: Math.PI, spread: 1.4, speed: 150 }); fx.burst(X(s.top.x + s.top.w), y + FH, 5, [I.c, '#fff'], { dir: 0, spread: 1.4, speed: 150 }); if (snd) { tone({ f: hz(67 + [0, 2, 4, 7, 9, 12, 14, 16][Math.min(7, s.streak - 1)]), d: 0.3, v: 0.32 }); sfx.land(); } }
    else if (e === 'grow') { fx.ring(x, y + 16, I.b, 130, 0.6, 9); if (snd) sfx.pick(4); }
    else if (e === 'cut') { v.cuts.push({ x: X(s.cut.x), w: (s.cut.w / U) * S, y, vy: -60, vx: s.cut.dir * 80, r: 0, d: s.cut.dir, n: s.floors, age: 0 }); fx.shake(4); fx.burst(s.cut.dir > 0 ? X(s.top.x + s.top.w) : X(s.top.x), y + FH / 2, 7, ['#cbbf9d', I.ink], { speed: 130 }); if (snd) sfx.place(); }
    else if (e === 'miss') { v.cuts.push({ x: X(s.fallen.x), w: (s.fallen.w / U) * S, y: y - FH, vy: 0, vx: 0, r: 0, d: s.fallen.x > s.top.x ? 1 : -1, n: s.floors + 1, age: 0 }); fx.shake(12); if (snd) sfx.crash(); }
    else if (e === 'gust') { fx.say(t('gust'), X(s.x + s.w / 2), y - HANG - 40, ink, 30, 0.7); if (snd) sfx.slide(); }
  },
  draw(g, s, p, c, a, v, fx, time) {
    const H = view.H;
    v.cam += (s.floors - v.cam) * 0.13; if (Math.abs(s.floors - v.cam) < 0.002) v.cam = s.floors; const f = v.cam, BASE = base(f), k = Math.min(4.999, f / 13), si = k | 0, kk = Math.max(0, (k - si) * 3 - 2);
    const top = mix(SKY[si][0], SKY[si + 1][0], kk), low = mix(SKY[si][1], SKY[si + 1][1], kk), night = Math.max(0, k - 3.2) / 1.8;
    rect(g, -20, -20, W + 40, H + 40, top); rect(g, -20, H * 0.44 + f * 3, W + 40, H, low); rect(g, -20, -20, W + 40, H + 40, tex(g, 'rgba(39,50,63,.07)', 10, 1.8));
    if (night > 0) for (let i = 0; i < 34; i++) { g.globalAlpha = Math.min(1, night) * (0.5 + 0.5 * Math.sin(time * 1.4 + i * 2)); rect(g, (i * 149) % W, (i * 83) % (H * 0.7), 3, 3, I.c); } g.globalAlpha = 1;
    disc(g, 430, H * 0.22 + f * 7, 48, k > 3.6 ? '#f1efe2' : '#fbe7b0');
    for (const q of v.clouds) { const x = ((q[0] + time * 7 * q[2]) % (W + 120)) - 80, y = 60 + ((q[1] * 1.6 + f * 10 * q[2]) % (H * 0.7)); g.globalAlpha = 0.75; rr(g, x, y, 74 * q[2], 13, 7, '#fff6e6'); rr(g, x + 18, y - 9, 40 * q[2], 13, 7, '#fff6e6'); g.globalAlpha = 1; }
    const par = f * 6; for (let i = 0; i < 15; i++) { const h = H * 0.17 + ((i * 53) % 90) * 1.4; rect(g, i * 46 - 16, H - h + par, 40, h + 20, 'rgba(39,50,63,.30)'); } const pq = f * 13; for (let i = 0; i < 12; i++) { const h = H * 0.09 + ((i * 71) % 70) * 1.3; rect(g, i * 58 - 24, H - h + pq, 50, h + 20, 'rgba(39,50,63,.55)'); }
    // tower
    const yOf = (n) => BASE - (n - f) * FH, first = s.floors - s.stack.length + 1;
    if (yOf(0) < H + 60) { rect(g, -20, yOf(0) + FH, W + 40, 300, I.ink); rect(g, -20, yOf(0) + FH, W + 40, 5, I.b); }
    s.stack.forEach((q, i) => { const n = first + i, y = yOf(n); if (y < H + 30) floor(g, X(q.x), y, (q.w / U) * S, n); });
    if (v.glow > 0) { v.glow -= 0.045; const q = s.top; g.globalAlpha = Math.max(0, v.glow); g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeRect(X(q.x) - 3, yOf(s.floors) - 3, (q.w / U) * S + 6, FH + 6); g.globalAlpha = 1; }
    // crane
    const y = BASE - HANG, cx = X(p.n === c.n ? lerp(p.x, c.x, a) : c.x), w = (s.w / U) * S, cc = s.over ? W / 2 : cx + w / 2;
    rect(g, -20, 26, W + 40, 10, I.ink); for (let i = 0; i < 24; i++) line(g, i * 28, 36, i * 28 + 14, 50, 2.5, I.ink); rect(g, -20, 50, W + 40, 4, I.ink); rr(g, cc - 17, 20, 34, 22, 4, I.a); g.lineWidth = 3; g.strokeStyle = I.ink; g.stroke();
    if (!s.over) { line(g, cc, 42, cc, y - 22, 2.5, I.ink); line(g, cc, y - 22, cx + 5, y, 2.5, I.ink); line(g, cc, y - 22, cx + w - 5, y, 2.5, I.ink); floor(g, cx, y, w, s.floors + 1); const left = 480 - s.wait; if (left < 150) rect(g, cc - 30, y - 38, (60 * left) / 150, 5, left < 60 ? I.a : I.c); }
    for (const q of v.cuts) { q.age += 1 / 60; q.vy += 13; q.y += q.vy / 60; q.x += q.vx / 60; q.r += q.d * 0.035; g.save(); g.translate(q.x + q.w / 2, q.y + FH / 2); g.rotate(q.r); floor(g, -q.w / 2, -FH / 2, q.w, q.n, true); g.restore(); } v.cuts = v.cuts.filter((q) => q.y < H + 90);
    fx.draw(g); frame(g, 'rgba(39,50,63,.45)');
  },
  hud: (s) => ({ floors: s.floors, clean: s.streak % 4 }),
};
