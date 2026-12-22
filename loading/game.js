// One button: hop. A pothole or cones end the clean streak, nothing else. Nobody can lose while loading.
const Game = (() => {
  const GRAVITY = 2500, HOP = 820, HOLD = 1500, HOLD_TIME = 0.26;
  const START = 620, FASTEST = 1000;
  const WHEELS = 104, BODY = 105;                 // the painted car is longer than BODY on purpose: a near miss counts as a miss

  return function create({ playing, sound, onScore, fmt = String }) {
    const s = { x: 0, speed: START, things: [], pops: [], streak: 0, started: false, car: { x: 430, y: 0, vy: 0, tilt: 0, squat: 0, dist: 0, hurt: 0 } };
    let held = false, holdLeft = 0, next = 1500, spring = 0, n = 0;
    const metres = () => Math.floor(s.streak / 40);

    function spawn(width) {
      while (next < s.x + width + 400) {
        n++;
        const hole = Math.random() < 0.55;
        s.things.push({ kind: hole ? 'hole' : 'cone', x: next, w: hole ? 110 + Math.random() * 60 : 92 });
        const stars = Math.random() < 0.6 ? 3 : 1;                              // an arc above the obstacle shows the way over it
        for (let i = 0; i < stars; i++) s.things.push({ kind: 'star', x: next + (i - (stars - 1) / 2) * 120, up: stars === 1 || i === 1 ? 190 : 150 });
        next += s.speed * (1.35 + Math.random() * 1.1) + 120;                    // always enough time to land and hop again
      }
    }
    function hit(o) {
      const c = s.car; o.done = true; c.hurt = 1.1; spring = o.kind === 'hole' ? 260 : -140; s.speed = Math.max(START, s.speed * 0.72);
      if (metres() > 0) s.pops.push({ text: fmt(metres()), x: c.x, y: Scene.ROAD - 150, t: 0, bad: true });
      s.streak = 0; sound('bump'); onScore(0, true);
    }
    return {
      state: s,
      press() { if (!playing) return; s.started = true; held = true; if (s.car.y === 0) { s.car.vy = -HOP; holdLeft = HOLD_TIME; spring = 200; sound('hop'); } },
      release() { held = false; holdLeft = 0; },
      step(dt, width) {
        const c = s.car; c.x = Math.min(430, width * 0.26);
        s.x += s.speed * dt; c.dist = s.x; s.speed = Math.min(FASTEST, s.speed + dt * 9);
        if (c.y < 0 || c.vy < 0) {
          if (held && holdLeft > 0) { c.vy -= HOLD * dt; holdLeft -= dt; }
          c.vy += GRAVITY * dt; c.y += c.vy * dt;
          if (c.y >= 0) { c.y = 0; c.vy = 0; spring = 240; sound('land'); }
        }
        spring += (-c.squat * 420 - spring * 11) * dt; c.squat = Math.max(-12, Math.min(13, c.squat + spring * dt));      // hydraulics
        c.tilt += ((c.y < 0 ? c.vy / 9000 : 0) + Math.sin(s.x / 130) * 0.004 - c.tilt) * Math.min(1, dt * 12);
        c.hurt = Math.max(0, c.hurt - dt);
        for (const q of s.pops) q.t += dt * 1.1;
        s.pops = s.pops.filter((q) => q.t < 1);
        if (!playing) return;
        if (!s.started) { next = Math.max(next, s.x + width + 300); return; }        // the road stays empty until somebody plays
        spawn(width);
        const at = s.x + c.x;
        for (const o of s.things) {
          if (o.kind === 'star') { if (!o.got && Math.abs(o.x - at) < 150 && Math.abs(c.y - 45 + o.up - 34) < 85) { o.got = true; s.streak += 1000; s.pops.push({ text: '+25', x: o.x - s.x, y: Scene.ROAD - o.up - 30, t: 0 }); sound('star'); } }
          else if (!o.done && !c.hurt && c.y > (o.kind === 'hole' ? -14 : -52)) {      // only wheels can fall into a hole, cones touch the whole car
            const reach = o.kind === 'hole' ? o.w / 2 - 18 : o.w / 2 - 12;
            if (o.kind === 'hole' ? Math.min(Math.abs(o.x - at + WHEELS), Math.abs(o.x - at - WHEELS)) < reach : Math.abs(o.x - at) < reach + BODY) hit(o);
          }
        }
        s.things = s.things.filter((o) => o.x > s.x - 300);
        s.streak += s.speed * dt; onScore(metres(), false);
      },
    };
  };
})();
