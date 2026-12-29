// Stands in for client/main.lua and the server, so that the app runs in a normal browser. Runs are checked by the real
// server/verifier.js. Own runs stay in this browser. ?lang=de  ?fill (example names, for tests and pictures)  ?calm
(() => {
  'use strict';
  const q = new URLSearchParams(location.search), lang = q.get('lang') || 'en', now = () => Math.floor(Date.now() / 1000), fill = q.has('fill');
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('cdr_pocket_' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('cdr_pocket_' + k, JSON.stringify(v)); } catch { /* private window */ } } };
  const NAMES = ['Mara Voss', 'Theo Brandt', 'Nora Quist', 'Al Rowan', 'Iris Vale', 'Jonas Meer', 'Rafe Dunn', 'Lena Ortiz', 'Sami Haddad', 'Tess Lindqvist'];
  const D = globalThis.Demo = { log: [], fail: {}, you: 'You', verified: null, seed: null, wait: 250, visible: true, runs: fill ? [] : store.get('runs', []), closed: () => { V.pause(1, true); } };
  if (fill) NAMES.forEach((name, i) => D.runs.push({ id: i + 1, name, score: Math.round(1580 * 0.87 ** i), at: now() - i * 2300 - 600 }));
  const V = D.V = CdrSkyline.Verifier({ now: () => performance.now(), token: () => 'demo' + Math.random(), seed: () => D.seed ?? (Math.random() * 2 ** 32) >>> 0 });
  const since = (p) => { const d = new Date(); d.setHours(0, 0, 0, 0); if (p === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7); return p === 'all' || fill ? 0 : d / 1000; };
  const top = (p) => { const best = {}; for (const r of D.runs) if (r.at >= since(p) && r.score > (best[r.name]?.score || 0)) best[r.name] = r; return Object.values(best).sort((a, b) => b.score - a.score); };
  const mine = () => Math.max(0, ...D.runs.filter((r) => r.name === D.you).map((r) => r.score)), rank = (n) => top('all').filter((r) => r.score > n).length + 1;
  const A = {
    ready: async () => { V.cancel(1); return { lang, strings: await (await realFetch(new URL(`../locales/${lang}.json`, document.baseURI))).json(), visible: D.visible, settings: { ...store.get('settings', {}), ...(q.has('calm') ? { reducedMotion: true } : {}) }, defaults: { volume: fill ? 0 : 60, music: 50, reducedMotion: false } }; },
    saveSettings: (d) => { store.set('settings', d); return 1; },
    play: () => ({ ok: true, data: V.start(1) }), pause: (d) => { V.pause(1, d.on); return 1; }, abandon: () => { V.cancel(1); return 1; },
    submit: async (d) => {
      let r = null; const no = V.submit(1, d.token, d.log, (x) => { r = x; }); if (no) return { ok: false, why: no }; while (!r) V.tick(); D.verified = r; await new Promise((f) => setTimeout(f, D.wait));
      if (!r.ok) return { ok: false, why: 'refused' }; const best = r.score > mine(), place = rank(r.score); D.runs.push({ id: Date.now(), name: D.you, score: r.score, at: now() }); if (!fill) store.set('runs', D.runs.slice(-200));
      return { ok: true, data: { score: r.score, floors: r.floors, best, rank: place } };
    },
    board: (d) => ({ ok: true, data: { rows: top(d.period).slice(0, 10).map((r, i) => ({ place: i + 1, name: r.name, score: r.score, at: r.at, me: r.name === D.you })), mine: mine(), rank: mine() ? rank(mine()) : 0 } }),
  };
  const realFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = async (url, opt) => {
    const m = /^https:\/\/cdr_pocket\/(\w+)$/.exec(String(url)); if (!m) return realFetch(url, opt);
    const name = m[1], data = JSON.parse(opt.body); D.log.push([name, data]);
    return new Response(JSON.stringify(D.fail[name] ? { ok: false, why: D.fail[name] } : await A[name](data)));
  };
})();
