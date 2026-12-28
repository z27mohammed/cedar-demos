// Stands in for client/main.lua and the server, so that the page runs in a normal browser. Runs are checked by the real
// server/verifier.js. Own runs stay in this browser. ?lang=de  ?fill (example names, for tests and pictures)  ?calm  ?mod
(() => {
  'use strict';
  const q = new URLSearchParams(location.search), HAVE = ['en', 'it', 'ar', 'de', 'fr', 'es', 'pt-br', 'tr', 'pl', 'nl'], now = () => Math.floor(Date.now() / 1000);
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('cdr_skyline_' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('cdr_skyline_' + k, JSON.stringify(v)); } catch { /* private window */ } } };
  const asked = (q.get('lang') || navigator.language || 'en').toLowerCase(); let lang = HAVE.find((l) => l === asked) || HAVE.find((l) => l === asked.slice(0, 2)) || (asked.startsWith('pt') ? 'pt-br' : 'en');
  const NAMES = ['Mara Voss', 'Theo Brandt', 'Nora Quist', 'Al Rowan', 'Iris Vale', 'Jonas Meer', 'Rafe Dunn', 'Lena Ortiz', 'Sami Haddad', 'Tess Lindqvist'];
  const D = globalThis.Demo = { log: [], fail: {}, cabinet: { label: '', price: 0 }, you: 'You', verified: null, seed: null, wait: 250, runs: q.has('fill') ? [] : store.get('runs', []) };
  if (q.has('fill')) NAMES.forEach((name, i) => D.runs.push({ id: i + 1, name, score: Math.round(1580 * 0.87 ** i), at: now() - i * 2300 - 600 }));
  const V = CdrSkyline.Verifier({ now: () => performance.now(), token: () => 'demo' + Math.random(), seed: () => D.seed ?? (Math.random() * 2 ** 32) >>> 0 });
  const since = (p) => { const d = new Date(); d.setHours(0, 0, 0, 0); if (p === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7); return p === 'all' ? 0 : d / 1000; };
  const top = (p) => { const best = {}; for (const r of D.runs) if (r.at >= since(p) && r.score > (best[r.name]?.score || 0)) best[r.name] = r; return Object.values(best).sort((a, b) => b.score - a.score); };
  const mine = () => Math.max(0, ...D.runs.filter((r) => r.name === D.you).map((r) => r.score)), rank = (n) => top('all').filter((r) => r.score > n).length + 1;
  const strings = async () => (await realFetch(new URL(`../locales/${lang}.json`, document.baseURI))).json();
  const A = {
    ready: async () => { const texts = await strings(); setTimeout(open, 60); return { lang, strings: texts, settings: { ...store.get('settings', {}), ...(q.has('calm') ? { reducedMotion: true } : {}) }, defaults: { volume: q.has('fill') ? 0 : 70, music: 60, shake: true, reducedMotion: false } }; },
    saveSettings: (d) => { store.set('settings', d); return 1; },
    play: () => ({ ok: true, data: { ...V.start(1), price: D.cabinet.price } }),
    pause: (d) => { V.pause(1, d.on); return 1; }, abandon: () => { V.cancel(1); return 1; },
    submit: async (d) => {
      let r = null; const no = V.submit(1, d.token, d.log, (x) => { r = x; }); if (no) return { ok: false, why: no }; while (!r) V.tick(); D.verified = r; await new Promise((f) => setTimeout(f, D.wait));
      if (!r.ok) return { ok: false, why: 'refused' }; const best = r.score > mine(), place = rank(r.score); D.runs.push({ id: Date.now(), name: D.you, score: r.score, at: now() }); if (!q.has('fill')) store.set('runs', D.runs.slice(-200));
      return { ok: true, data: { score: r.score, floors: r.floors, best, rank: place } };
    },
    board: (d) => ({ ok: true, data: { rows: top(d.period).slice(0, 10).map((r, i) => ({ place: i + 1, name: r.name, score: r.score, at: r.at, me: r.name === D.you, id: r.id })), admin: q.has('mod'), mine: mine(), rank: mine() ? rank(mine()) : 0 } }),
    removeRun: (d) => { D.runs = D.runs.filter((r) => r.id !== d.id); return { ok: true, data: true }; },
    close: () => { if (!q.has('fill')) setTimeout(open, 600); return 1; },
  };
  const realFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (url, opt) => {
    const m = /^https:\/\/cdr_skyline\/(\w+)$/.exec(String(url)); if (!m) return realFetch(url, opt);
    const name = m[1], data = JSON.parse(opt.body); D.log.push([name, data]);
    return new Response(JSON.stringify(D.fail[name] ? { ok: false, why: D.fail[name] } : await A[name](data)));
  };
  D.send = (m) => postMessage(m, '*'); const open = D.open = () => D.send({ action: 'open', data: { ...D.cabinet, best: mine() } });
  // the screen can be tapped here; in the game keyboard and gamepad are enough
  const key = (type) => dispatchEvent(new KeyboardEvent(type, { code: 'Space', key: ' ', cancelable: true }));
  addEventListener('pointerdown', (e) => { if (e.target.closest?.('.screen')) key('keydown'); }); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => key('keyup'));
  addEventListener('DOMContentLoaded', () => {
    const pick = document.getElementById('lang'); if (!pick) return; pick.value = lang; pick.addEventListener('change', async () => { lang = pick.value; D.send({ action: 'words', data: { lang, strings: await strings() } }); setTimeout(open, 30); });
  });
})();
