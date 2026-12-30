// The browser demo: the real page of the script (cdr_chess/web, unchanged). This file plays the game and the server.
import { page } from './cdr_chess/web/js/main.js'; import { GAME } from './game.js';
const $ = (s) => document.querySelector(s), LANGS = ['en', 'it', 'ar', 'de', 'fr', 'es', 'pt-br', 'tr', 'pl', 'nl'], T = Object.fromEntries(await Promise.all(LANGS.map(async (l) => [l, await (await fetch(`cdr_chess/locales/${l}.json`)).json()]))); // all at the start: later nothing has to be loaded
const CLOCKS = [[3, 2], [5, 3], [10, 5], [0, 0]].map(([minutes, seconds]) => ({ minutes, seconds })), NAMES = ['Nadia Farrow', 'Tomás Beckett', 'Yusuf Demir', 'Ilse Brandt', 'Marek Nowak', 'Chiara Vitale', 'Omar Haddad', 'Joana Prado', 'Pieter Vos', 'Léa Fontaine'];
const LIST = { rows: NAMES.map((name, i) => ({ name, rating: 1486 - i * 31 - i * i, wins: 41 - i * 4, draws: 6 - (i >> 1), losses: 9 + i, me: false })), own: false };
let lang = LANGS.includes(new URLSearchParams(location.search).get('lang')) ? new URLSearchParams(location.search).get('lang') : 'en', watching = null, prefs = { board: 'brick', dots: true, sound: true };
const setup = () => ({ texts: T[lang], lang, rtl: lang === 'ar', clocks: CLOCKS, prefs }), tell = (action, data) => window.dispatchEvent(new MessageEvent('message', { data: { action, data } }));
const hint = () => tell('hint', `${T[lang].show_board}: ${$('#play').textContent}`);
async function post(name, data) { if (name === 'ready') return setup(); if (name === 'prefs') prefs = data; if (name === 'list') setTimeout(() => tell('list', LIST)); if (name === 'hide' || name === 'stand') { stop(); if (name === 'stand') tell('leave'); hint(); } return 1; }
const P = page({ post, root: $('.stage'), worker: () => new Worker('cdr_chess/web/js/worker.js', { type: 'module' }) }), table = (you, game = false) => ({ table: 1, you, offer: false, seats: you ? [{ name: T[lang].you, rating: 1200, away: false }, false] : [{ name: NAMES[0], rating: 1486, away: false }, { name: NAMES[1], rating: 1454, away: false }], game });

function stop() { if (watching) { clearInterval(watching.timer); watching = null; } }
function play() { const was = watching; stop(); if (was || !P.desk.server) { tell('leave'); tell('state', table(1)); } tell('hint', false); tell('show'); }
/** Two of our own computer players, a game from the shelf: what somebody sees who stands at the table */
function watch(from = 0) {
  stop(); tell('leave'); const all = GAME.split(' '), left = [300000, 300000], w = watching = { n: from }; tell('state', table(false, { id: 1, white: 1, moves: all.slice(0, from).join(' '), left: [...left], clock: 2, draw: false, rated: true, over: false })); tell('hint', false); tell('show');
  w.step = () => { const s = w.n % 2, used = 1100 + (w.n * 7919) % 5200; left[s] -= used - 3000 * (w.n > 1); w.n++; tell('move', { game: 1, n: w.n, move: all[w.n - 1], left: [...left], draw: false }); if (w.n >= all.length) { clearInterval(w.timer); tell('state', table(false, { id: 1, white: 1, moves: GAME, left, clock: 2, draw: false, rated: true, over: { winner: s + 1, why: 'mate', ratings: s ? [[1469, -17], [1471, 17]] : [[1501, 15], [1439, -15]] } })); } };
  if (!window.demoStill) w.timer = setInterval(w.step, 1700);
}
$('#play').addEventListener('click', play); $('#watch').addEventListener('click', () => watch());
$('#lang').value = lang; $('#lang').addEventListener('change', (e) => { lang = e.target.value; const open = P.panel.open, s = P.desk.server; P.panel.setup(setup()); document.documentElement.lang = 'en'; if (s?.you) tell('state', table(1)); if (open) tell('show'); else hint(); e.target.focus(); });
document.documentElement.lang = 'en'; await Promise.resolve(); play(); window.demo = { P, play, watch, tell, get watching() { return watching; } };
