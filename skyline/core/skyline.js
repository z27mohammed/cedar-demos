/* Skyline Crew - precision stacking. A crane swings a floor over the tower: drop it with the button.
 * Whatever hangs over is cut off. Clean drops build a streak; every 4th clean drop widens the floor again.
 * Units: 1/16 px. Field 320 px wide. */
(function (A) {
  'use strict';
  const U = 16, W = 320 * U, TOL = 3 * U, LIMIT = 60 * 8;
  function swing(s) {
    s.w = s.top.w;
    s.dir = s.rng.chance(50) ? 1 : -1;
    s.x = s.dir > 0 ? 0 : W - s.w;
    s.wait = 0;
    const f = s.floors;
    s.v = A.clamp(26 + f + s.rng.int(9), 26, 92);
    s.gust = f >= 12 && s.rng.chance(A.clamp(f, 12, 45)) ? s.rng.range(35, 80) : 0;   // crane reverses once, mid-swing
  }
  A.game = {
    create(seed) {
      const s = { rng: A.rng(seed), floors: 0, streak: 0, best: 0, score: 0 };
      s.top = { x: 100 * U, w: 120 * U };
      s.stack = [{ x: s.top.x, w: s.top.w }];
      swing(s); return s;
    },
    step(s) {
      s.wait++;
      if (s.gust && s.wait === s.gust) { s.dir = -s.dir; s.events.push('gust'); }
      s.x += s.v * s.dir;
      if (s.x <= 0) { s.x = 0; s.dir = 1; } else if (s.x + s.w >= W) { s.x = W - s.w; s.dir = -1; }
      if (!s.pressed && s.wait < LIMIT) return;
      const off = s.x - s.top.x, a = off < 0 ? -off : off;
      if (a >= s.w) { s.over = true; s.fallen = { x: s.x, w: s.w }; s.events.push('miss'); return; }
      let nx, nw;
      if (a <= TOL) {
        nx = s.top.x; nw = s.w; s.streak++;
        if (s.streak > s.best) s.best = s.streak;
        if (s.streak % 4 === 0) { const grow = A.clamp(120 * U - nw, 0, 12 * U); nw += grow; nx = A.clamp(nx - (grow >> 1), 0, W - nw); s.events.push('grow'); }
        s.score += 25 + 5 * A.clamp(s.streak, 1, 15); s.events.push('clean');
      } else {
        nw = s.w - a; nx = off > 0 ? s.x : s.top.x; s.streak = 0; s.score += 10;
        s.cut = { x: off > 0 ? s.top.x + s.w : s.x, w: a, dir: off > 0 ? 1 : -1 };
        s.events.push('cut');
      }
      s.floors++; s.top = { x: nx, w: nw };
      s.stack.push({ x: nx, w: nw }); if (s.stack.length > 24) s.stack.shift();
      swing(s);
    },
  };
})((typeof globalThis !== 'undefined' ? globalThis : this).CdrSkyline);
