// The drive: flat layers like cut paper. All sizes are in units of 1/1080 of the screen height.
// p = loading progress 0..1. It moves the sky from sunset through night to dawn and brings the city closer.
const Scene = (() => {
  const SKY = [
    { bands: ['#4a3350', '#87425a', '#c75a52', '#ec8a5a', '#f8c484'], far: '#7b4358', mid: '#4d3350', near: '#2e2540', road: '#241f30', city: '#8f4a5c', window: '#ffd98a' },
    { bands: ['#1c2140', '#382c50', '#6e3a58', '#ab4f5b', '#e58a60'], far: '#54344f', mid: '#30284a', near: '#1a1b34', road: '#15172a', city: '#5c3852', window: '#ffd98a' },
    { bands: ['#0c1a22', '#102630', '#16343d', '#1e444b', '#2b5a5c'], far: '#173840', mid: '#102a32', near: '#0a1e25', road: '#0b161b', city: '#0f2b33', window: '#ffd27a' },
    { bands: ['#17303c', '#28505a', '#4b7577', '#98a088', '#e9b886'], far: '#47696b', mid: '#26474e', near: '#132c34', road: '#101f26', city: '#2f5159', window: '#ffdc94' },
    { bands: ['#4f7f88', '#86a79f', '#c3c4a8', '#eccb9b', '#fae3b8'], far: '#7f9a94', mid: '#4d6f70', near: '#2b4a50', road: '#22343a', city: '#54747a', window: '#fbe6b4' },
  ];
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join()})`; };
  const palette = (p) => {
    const last = SKY.length - 1, at = Math.min(last - 0.001, Math.max(0, p) * last), a = SKY[at | 0], b = SKY[(at | 0) + 1], t = at % 1, out = { bands: a.bands.map((c, i) => mix(c, b.bands[i], t)) };
    for (const k of ['far', 'mid', 'near', 'road', 'city', 'window']) out[k] = mix(a[k], b[k], t);
    out.night = 1 - Math.abs(p * 2 - 1);
    return out;
  };
  const noise = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };   // same number for the same i, every time

  const HORIZON = 650, ROAD = 795;
  let g, W, pal;

  function hills(color, base, height, step, x, seed) {
    g.fillStyle = color; g.beginPath(); g.moveTo(-10, 1090);
    const first = Math.floor(x / step) - 1;
    for (let i = first; i * step - x < W + step * 2; i++) {
      const x0 = i * step - x, y0 = base - noise(i + seed) * height, x1 = x0 + step, y1 = base - noise(i + 1 + seed) * height;
      if (i === first) g.lineTo(x0, y0);
      g.bezierCurveTo(x0 + step * 0.45, y0, x1 - step * 0.45, y1, x1, y1);
    }
    g.lineTo(W + 10, 1090); g.fill();
  }
  function city(p, x) {
    const s = 0.34 + p * 0.95, cx = W * (0.72 - p * 0.06) - x * 0.004, n = 17;
    g.save(); g.translate(cx, HORIZON + 70); g.scale(s, s);
    for (let i = 0; i < n; i++) {
      const w = 34 + noise(i + 5) * 30, mid = 1 - Math.abs(i - n / 2) / (n / 2), h = 60 + mid * 210 * (0.55 + noise(i + 40) * 0.6), bx = (i - n / 2) * 42;
      g.fillStyle = pal.city; g.fillRect(bx, -h, w, h);
      if (i % 5 === 2) g.fillRect(bx + w / 2 - 2, -h - 34, 4, 34);
      g.fillStyle = pal.window; g.globalAlpha = 0.25 + pal.night * 0.7;
      for (let r = 0; r < h / 17 - 1; r++) for (let c = 0; c < w / 12 - 1; c++) if (noise(i * 97 + r * 13 + c) > 0.52) g.fillRect(bx + 6 + c * 12, -h + 9 + r * 17, 5, 8);
      g.globalAlpha = 1;
    }
    g.restore();
  }
  function palm(x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = pal.near; g.lineWidth = 11; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(14, -130, 2, -250); g.stroke();
    for (let i = 0; i < 9; i++) {                                  // fronds: thin leaves that leave the crown in a fan, bend and hang
      const a = Math.PI * (1.06 - i * 0.14), len = 104 + (i % 2) * 14, dx = Math.cos(a), up = Math.sin(a), tx = 2 + dx * len, ty = -250 - up * len * 0.62 + Math.abs(dx) * 46;
      const cx = 2 + dx * len * 0.5, cy = -250 - up * len * 0.72 - 20;
      g.beginPath(); g.moveTo(2, -254); g.quadraticCurveTo(cx, cy, tx, ty); g.quadraticCurveTo(cx - dx * 6, cy + 19, 2, -243); g.fill();
    }
    g.restore();
  }
  function lamp(x) {
    g.fillStyle = pal.near; g.fillRect(x, ROAD - 330, 9, 330); g.fillRect(x, ROAD - 330, 84, 8); g.fillRect(x + 62, ROAD - 326, 30, 9);
    if (pal.night > 0.15) { g.globalAlpha = pal.night * 0.16; g.fillStyle = '#ffdf9a'; g.beginPath(); g.moveTo(x + 64, ROAD - 317); g.lineTo(x + 90, ROAD - 317); g.lineTo(x + 190, ROAD + 6); g.lineTo(x - 40, ROAD + 6); g.fill(); g.globalAlpha = 1; }
  }
  function backdrop(p, x) {
    const sky = pal.bands, h = HORIZON + 40, cut = [0, 0.3, 0.54, 0.74, 0.89, 1];
    for (let i = 0; i < 5; i++) { g.fillStyle = sky[i]; g.fillRect(0, h * cut[i], W, h * (cut[i + 1] - cut[i]) + 1); }
    if (pal.night > 0.45) { g.fillStyle = '#f4f1e4'; for (let i = 0; i < 70; i++) { g.globalAlpha = (pal.night - 0.45) * (0.35 + noise(i) * 0.75); const r = 1.4 + noise(i + 9) * 1.8; g.fillRect(noise(i + 300) * W, noise(i + 600) * 400, r, r); } g.globalAlpha = 1; }
    const setting = p < 0.5, sun = setting ? 520 + p * 700 : 960 - p * 470;      // sets on one side, rises on the other
    g.fillStyle = setting ? '#fbe0a2' : '#fdf0cd'; g.beginPath(); g.arc(W * (setting ? 0.44 : 0.83), sun, 92, 0, 7); g.fill();
    hills(pal.far, HORIZON - 40, 150, 330, x * 0.03, 11);
    city(p, x);
    hills(pal.mid, HORIZON + 48, 70, 260, x * 0.09, 77);
    const gap = 470; for (let i = Math.floor(x * 0.32 / gap) - 1; i * gap - x * 0.32 < W + 200; i++) palm(i * gap - x * 0.32 + noise(i) * 220, ROAD - 34, 0.62 + noise(i + 3) * 0.4);
    hills(pal.near, ROAD - 24, 34, 210, x * 0.32, 140);
  }
  function road(x) {
    g.fillStyle = pal.road; g.fillRect(0, ROAD, W, 300);
    g.fillStyle = pal.near; g.fillRect(0, ROAD - 6, W, 12);
    g.fillStyle = '#f4f1e4'; g.globalAlpha = 0.6; for (let i = Math.floor(x / 230); i * 230 - x < W; i++) g.fillRect(i * 230 - x, ROAD + 62, 120, 7); g.globalAlpha = 1;
    for (let i = Math.floor(x / 980) - 1; i * 980 - x < W; i++) lamp(i * 980 - x);
  }
  function wheel(x, y, turn) {
    g.save(); g.translate(x, y); g.fillStyle = '#14181a'; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); g.fillStyle = '#f4f1e4'; g.beginPath(); g.arc(0, 0, 18, 0, 7); g.fill();
    g.rotate(turn); g.strokeStyle = '#14181a'; g.lineWidth = 3; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(-17, 0); g.lineTo(17, 0); g.stroke(); } g.restore();
  }
  /** c = { x, y (0 on the road, up is negative), tilt, squat, dist, hurt } */
  function car(c, accent) {
    const y = ROAD + 34 + c.y;
    g.globalAlpha = 0.3; g.fillStyle = '#000'; const f = Math.max(0.45, 1 + c.y / 420); g.beginPath(); g.ellipse(c.x, ROAD + 62, 165 * f, 10 * f, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    if (pal.night > 0.2) { const beam = g.createLinearGradient(c.x + 160, 0, c.x + 720, 0); beam.addColorStop(0, 'rgba(255,233,176,.5)'); beam.addColorStop(1, 'rgba(255,233,176,0)'); g.globalAlpha = pal.night; g.fillStyle = beam; g.beginPath(); g.moveTo(c.x + 168, y - 52); g.lineTo(c.x + 720, y - 70); g.lineTo(c.x + 720, ROAD + 92); g.lineTo(c.x + 460, ROAD + 92); g.lineTo(c.x + 168, y - 36); g.fill(); g.globalAlpha = 1; }
    if (c.hurt && Math.floor(c.hurt * 12) % 2) g.globalAlpha = 0.45;
    const turn = c.dist / 27; wheel(c.x - 104, y, turn); wheel(c.x + 104, y, turn);
    g.save(); g.translate(c.x, y - 16 + c.squat); g.rotate(c.tilt);
    g.fillStyle = accent; g.beginPath(); g.moveTo(-176, 4); g.lineTo(-180, -30); g.quadraticCurveTo(-176, -46, -140, -48); g.lineTo(-84, -50); g.quadraticCurveTo(-52, -92, -20, -95); g.lineTo(26, -95); g.quadraticCurveTo(50, -92, 78, -52); g.lineTo(150, -44); g.quadraticCurveTo(176, -40, 178, -20); g.lineTo(176, 4);
    g.lineTo(138, 4); g.arc(104, 8, 34, -0.1, Math.PI + 0.1, true); g.lineTo(-70, 4); g.arc(-104, 8, 34, -0.1, Math.PI + 0.1, true); g.closePath(); g.fill();
    g.fillStyle = 'rgba(20,24,26,.22)'; g.fillRect(-172, -14, 344, 9);
    g.fillStyle = '#1d2a2e'; g.beginPath(); g.moveTo(-68, -52); g.quadraticCurveTo(-44, -83, -18, -85); g.lineTo(0, -85); g.lineTo(0, -52); g.fill(); g.beginPath(); g.moveTo(8, -52); g.lineTo(8, -85); g.lineTo(24, -85); g.quadraticCurveTo(42, -82, 62, -52); g.fill();
    g.fillStyle = '#f4f1e4'; g.fillRect(-182, -4, 40, 8); g.fillRect(142, -4, 40, 8);
    g.fillStyle = '#fff3cf'; g.beginPath(); g.ellipse(168, -28, 8, 9, 0, 0, 7); g.fill(); g.fillStyle = '#d8432f'; g.fillRect(-180, -34, 10, 16);
    g.restore(); g.globalAlpha = 1;
  }
  function thing(o, x, accent) {
    const sx = o.x - x;
    if (o.kind === 'hole') { g.fillStyle = '#c9b48a'; g.beginPath(); g.ellipse(sx, ROAD + 62, o.w / 2 + 7, 18, 0, 0, 7); g.fill(); g.fillStyle = '#05090b'; g.beginPath(); g.ellipse(sx, ROAD + 65, o.w / 2, 13, 0, 0, 7); g.fill(); }
    else if (o.kind === 'cone') for (let i = 0; i < 2; i++) { const cx = sx + (i - 0.5) * 46, by = ROAD + 64; g.fillStyle = '#e4572e'; g.beginPath(); g.moveTo(cx - 20, by); g.lineTo(cx - 5, by - 58); g.lineTo(cx + 5, by - 58); g.lineTo(cx + 20, by); g.fill(); g.fillRect(cx - 25, by - 4, 50, 8); g.fillStyle = '#f4f1e4'; g.beginPath(); g.moveTo(cx - 13, by - 24); g.lineTo(cx - 9, by - 40); g.lineTo(cx + 9, by - 40); g.lineTo(cx + 13, by - 24); g.fill(); }
    else if (!o.got) { const y = ROAD - o.up; g.save(); g.translate(sx, y); g.fillStyle = '#14181a'; g.beginPath(); g.arc(0, 0, 25, 0, 7); g.fill(); g.fillStyle = accent; g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fill(); g.fillStyle = '#14181a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 5.5 : 13; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore(); }
  }
  return {
    ROAD,
    /** state = { progress, x, car, things, pops, accent } */
    draw(ctx, width, height, state) {
      g = ctx; const s = height / 1080; W = width / s; pal = palette(state.progress);
      g.setTransform(s, 0, 0, s, 0, 0);
      backdrop(state.progress, state.x); road(state.x);
      for (const o of state.things) thing(o, state.x, state.accent);
      car(state.car, state.accent);
      g.textAlign = 'center'; g.font = '700 40px "Barlow Condensed", Alexandria, sans-serif';
      for (const q of state.pops) { g.globalAlpha = Math.max(0, 1 - q.t); g.fillStyle = q.bad ? '#ff9d7a' : '#fff3cf'; g.fillText(q.text, q.x, q.y - q.t * 60); } g.globalAlpha = 1;
      return W;
    },
  };
})();
