// The browser demo: the real page of the script (cdr_boombox/web, unchanged) and a small street around it. This file plays the game and the server.
import { page } from './cdr_boombox/web/js/main.js'; import { Room } from './cdr_boombox/web/js/sound.js'; import { Panel, SHELL } from './cdr_boombox/web/js/panel.js'; import { TAPES, ORDER } from './cdr_boombox/web/js/tapes.js'; import { street, WIDE, CAFE } from './street.js';
const $ = (s) => document.querySelector(s), LANGS = ['en', 'it', 'ar', 'de', 'fr', 'es', 'pt-br', 'tr', 'pl', 'nl'], T = Object.fromEntries(await Promise.all(LANGS.map(async (l) => [l, await (await fetch(`cdr_boombox/locales/${l}.json`)).json()]))); // all at the start: later nothing has to be loaded
let lang = 'en', x = -9, walking = 0, face = 1, stride = 0, last = 0, target = null, turn = 0; const box = { id: 1, volume: 70, access: 'owner', held: false, source: null };

// The street ----------------------------------------------------------------------------------------------------------------
const stage = $('.stage'), S = street(), layer = (html) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('viewBox', `0 ${-S.high} 100 ${S.high + 110}`); e.setAttribute('preserveAspectRatio', 'xMinYMax meet'); e.innerHTML = html; stage.append(e); return e; }; // our own drawing, nobody else's text
const far = layer(S.far), near = layer(S.near), middle = layer(S.middle), you = middle.querySelector('#you'), legs = [...you.querySelectorAll('.leg')], cones = [...middle.querySelectorAll('.cone')], where = $('.where');
const size = () => { const d = $('.dock').offsetHeight; document.documentElement.style.setProperty('--dock', `${d}px`); };

// The game: what the client Lua does (client/hearing.lua, the same formula) --------------------------------------------------
const ear = () => { const d = Math.hypot(x, 1.2), part = Math.min(1, d / 30); return [3 / (3 + Math.max(0, d - 2)) * (1 - part ** 3), -x / d * Math.min(1, d / 4) * 0.8, part, inside() ? 1 : 0]; }, inside = () => x > CAFE[0] + 0.3 && x < CAFE[1] - 0.3;
const tell = (action, data) => window.dispatchEvent(new MessageEvent('message', { data: { action, data } })), state = () => ({ ...box, source: box.source ?? undefined }), hear = () => { tell('hear', { id: 1, source: box.source, level: box.volume / 100 }); tell('place', [[1, ...ear()]]); };
function act({ what, value }) { // what the server makes of a button
  const now = performance.now();
  if (what === 'play' && value.kind === 'tape' && TAPES[value.what]) { box.source = { kind: 'tape', tape: value.what, name: TAPES[value.what].name, seed: 1 + Math.floor(Math.random() * 2147483645), start: now + 1200, turn: ++turn }; hear(); }
  else if (what === 'stop' && box.source) { box.source = null; tell('unhear', 1); } else if (what === 'next' && box.source) { const l = TAPES[box.source.tape].length * 1000, k = Math.max(0, Math.floor((now - box.source.start) / l)) + 1; box.source = { ...box.source, start: now + 1200 - k * l, turn: ++turn }; hear(); }
  else if (what === 'volume') { box.volume = value; tell('level', { id: 1, level: value / 100 }); } else if (what === 'access') box.access = value; else if (/carry|pack/.test(what)) tell('close');
  tell('state', state()); chips();
}
const setup = () => ({ texts: T[lang], lang, rtl: lang === 'ar', tapes: ORDER.map((id) => ({ id, name: TAPES[id].name })), links: false });
const post = async (name, data) => { if (name === 'ready') return setup(); if (name === 'clock') return { at: performance.now(), turn: 0 }; if (name === 'act') act(data); return 1; };
const P = page({ post, view: (game) => new Panel(document.body, { ...game, act: (what, value) => act({ what, value }) }), sound: () => { const ctx = new AudioContext({ latencyHint: 'playback' }); return { ctx, make: (time) => new Room(ctx, time, () => new Worker('cdr_boombox/web/js/maker.js', { type: 'module' })) }; } });
tell('volume', 0.85);

// The controls ----------------------------------------------------------------------------------------------------------------
const buttons = ORDER.map((id) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = TAPES[id].name; b.style.setProperty('--shell', SHELL[id][0]); b.style.setProperty('--stripe', SHELL[id][1]); b.addEventListener('click', () => act({ what: 'play', value: { kind: 'tape', what: id } })); $('.tapes').append(b); return b; });
const chips = () => { buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(box.source?.tape === ORDER[i]))); cones.forEach((c) => c.classList.toggle('beat', !!box.source)); }; chips();
$('#stop').addEventListener('click', () => act({ what: 'stop' })); $('#front').addEventListener('click', () => tell('open', { state: state(), rights: { own: true, use: true, staff: false, pack: true }, stations: [] }));
$('#lang').addEventListener('change', (e) => { lang = e.target.value; tell('close'); P.panel.setup(setup()); document.documentElement.dir = 'ltr'; P.panel.panel.dir = lang === 'ar' ? 'rtl' : 'ltr'; });
const open = () => P.panel.panel && !P.panel.panel.hidden;
window.addEventListener('keydown', (e) => { if (open() || /^(SELECT|INPUT)$/.test(document.activeElement.tagName)) return; const d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code]; if (d) { e.preventDefault(); target = null; walking = d; } }); window.addEventListener('keyup', (e) => { if (/^(ArrowLeft|ArrowRight|KeyA|KeyD)$/.test(e.code)) walking = 0; });
for (const b of document.querySelectorAll('[data-walk]')) { const go = (e) => { e.preventDefault(); target = null; walking = Number(b.dataset.walk); }, stop = () => { walking = 0; }; b.addEventListener('pointerdown', go); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, stop); b.addEventListener('click', (e) => { if (e.detail === 0) target = Math.max(-WIDE, Math.min(WIDE, x + Number(b.dataset.walk) * 3)); }); }
stage.addEventListener('pointerdown', (e) => { target = Math.max(-WIDE, Math.min(WIDE, x + (e.clientX - innerWidth / 2) / px())); }); // click = walk there
const px = () => stage.clientHeight / (S.high + 110) * S.scale;

let sent = [9]; function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; let v = walking; if (target !== null) { v = Math.sign(target - x); if (Math.abs(target - x) < 0.1) { v = 0; target = null; } }
  if (v) { x = Math.max(-WIDE, Math.min(WIDE, x + v * dt * 4.2)); face = v; stride += dt * 9; }
  const s = px(), mid = stage.clientWidth / 2, unit = s / S.scale; far.style.transform = `translateX(${mid - x * s * 0.35}px)`; near.style.transform = middle.style.transform = `translateX(${mid - x * s}px)`; void unit;
  you.setAttribute('transform', `translate(${(x * S.scale).toFixed(1)} 12) scale(${face} 1)`); legs.forEach((l, i) => l.setAttribute('transform', `rotate(${v ? (Math.sin(stride + i * Math.PI) * 26).toFixed(1) : i * 6 - 3} 0 -32)`));
  if (box.source) cones.forEach((c) => c.setAttribute('r', (10 + Math.max(0, Math.sin(t / 80)) * 0.8).toFixed(2)));
  const e = ear(); if (e.some((n, i) => Math.abs(n - (sent[i] ?? 9)) > 0.01)) { sent = e; if (box.source) tell('place', [[1, ...e]]); }
  const text = !box.source ? 'Choose a tape. Then walk: arrow keys, or click on the street' : `${Math.round(Math.abs(x))} m from the boombox${inside() ? ', inside, the wall takes the high tones' : Math.abs(x) > 30 ? ', too far to hear it' : ''}`; if (where.textContent !== text) where.textContent = text; if (!window.demoStill) requestAnimationFrame(frame);
}
size(); addEventListener('resize', size); document.fonts.ready.then(size); requestAnimationFrame(frame);
document.documentElement.dataset.ready = '1'; window.demo = { get x() { return x; }, go: (m) => { x = m; }, walk: (d) => { walking = d; }, frame, act, open: () => $('#front').click(), close: () => tell('close'), ear, box, P };
