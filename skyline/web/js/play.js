// The game: the recorded run with the instructions, and a run with its countdown, pause and result.
import { h, svg, t, num, money, post, state, still, clock } from './util.js';
import { ui, band, page, toast, why, icon, tabs, focusFirst } from './ui.js';
import { label } from './label.js';
import { Machine, logSource } from './machine.js';
import { input } from './input.js';
import { sfx, playTune, stopTune, levels, wake } from './audio.js';
import { DEMO } from './demo.js';

export const session = { machine: null, mode: 'off' };                    // mode: off, demo, run, result
let els = {}, nav = null, turn = 0, token = null, starting = false;      // turn: bumps whenever the page changes, so late answers are dropped

const cap = (text) => h('kbd.cap', text);
const dropKey = () => h('li', h('span.caps', h('kbd.cap.drop', t('key_space'))), h('span', t('drop')));
function hud({ floors, clean }, score) {
  els.score.textContent = num(score); els.floors.textContent = num(floors);
  els.pips.setAttribute('aria-label', `${clean}/4`); [...els.pips.children].forEach((p, i) => p.classList.toggle('on', i < clean));
}
/** The key on the deck goes down with the button. */
function light() {
  const m = session.machine; if (!m || !els.key) return;
  els.key.classList.toggle('down', m.button === 1); if (m.running && !m.paused) requestAnimationFrame(light);
}
function clearOver() { els.over?.remove(); els.over = null; }
function over(cls, ...kids) { clearOver(); els.over = h(`div.over${cls}`, ...kids); els.stage.append(els.over); return els.over; }

function build(attract) {
  const canvas = h('canvas', { width: 640, height: 480, role: 'img', 'aria-label': t('title') });
  els = { sleeve: h('div.sleeve', svg(label())), score: h('dd.num'), floors: h('dd.num'), pips: h('dd.pips', { role: 'img' }, [0, 1, 2, 3].map(() => h('i'))) };
  els.pause = h('button.icon', { type: 'button', 'aria-label': t('pause'), tabindex: -1, onclick: () => togglePause() }, icon('pause'));
  els.stage = h(`div.stage${attract ? '.attract' : ''}`,
    h('div.rail', h('dl.chip.score', h('dt', t('score')), els.score), h('dl.chip', h('dt', t('your_best')), h('dd.num', num(state.data.best)))),
    h('div.screen', canvas, els.sleeve),
    h('div.rail', h('dl.chip', h('dt', t('floors')), els.floors), h('dl.chip', h('dt', t('clean_drops')), els.pips), els.pause));
  return canvas;
}
export function leave() { turn++; input.playing = false; input.onPause = null; session.machine?.stop(); session.machine = null; session.mode = 'off'; stopTune(); clearOver(); }

// ---------- the recorded run and the instructions ----------
export function open(callbacks) {
  nav = callbacks; leave(); const my = turn, canvas = build(true);
  band(state.data.label || t('tagline'), nav.close); tabs('play', nav.go);
  els.play = h('button.btn.go.big', { type: 'button', 'data-first': true, onclick: begin }, h('span', t('play')), h('span.price.num', state.data.price > 0 ? money(state.data.price) : t('free')));
  els.top = h('ol');
  els.stage.append(
    h('section.how.slip', h('h2', t('tagline')), h('p.goal', t('goal')), h('ul.keys', dropKey()), h('p.note', t('pad_note')), h('div.act', els.play)),
    h('section.under', h('h3', t('today_top')), h('div.quiet', t('demo')), els.top));
  page(els.stage); focusFirst(); playTune(); sfx.slide();
  requestAnimationFrame(() => setTimeout(() => els.sleeve.classList.add('off'), still() ? 0 : 420));
  session.mode = 'demo'; session.machine = new Machine(canvas);
  const loop = () => { if (my !== turn) return; session.machine.load({ seed: DEMO.seed, next: logSource(DEMO.log), on: { hud, end: () => setTimeout(loop, 900) } }); session.machine.start(); };
  loop(); today(my);
}
async function today(my) {
  const r = await post('board', { period: 'day' }); if (my !== turn) return;
  const rows = r.ok ? r.data.rows.slice(0, 3) : [];
  els.top.replaceChildren(...(rows.length ? rows.map((x) => h('li', h('span.num', x.place), h('bdi', x.name), h('b.num', num(x.score)))) : [h('li', h('span'), h('span.quiet', r.ok ? t('nobody_today') : why(r.why)))]));
}

// ---------- a run ----------
async function countdown(my) {
  for (const n of ['3', '2', '1']) { over('.clear', h('div.count', n)); sfx.count(); await new Promise((r) => setTimeout(r, still() ? 350 : 480)); if (my !== turn) return false; }
  clearOver(); sfx.go(); return true;
}
async function begin() {
  if (starting) return; starting = true; wake(); els.play.disabled = true; const before = turn, r = await post('play'); starting = false;
  if (before !== turn) { if (r.ok) post('abandon'); return; }
  if (!r.ok) { els.play.disabled = false; toast(why(r.why), 'bad'); return; }
  if (r.data.price > 0) sfx.coin();
  leave(); const my = turn, attract = !!ui.tray.querySelector('.attract'), canvas = build(attract); session.mode = 'run'; token = r.data.token;
  band(state.data.label || t('tagline'), () => togglePause(true)); els.sleeve.classList.add('off'); page(els.stage); void els.stage.offsetWidth; els.stage.classList.remove('attract');
  ui.deck.replaceChildren(h('ul.live', dropKey(), h('li', h('span.caps', cap('Esc')), h('span', t('pause'))))); els.key = ui.deck.querySelector('.drop');
  const m = session.machine = new Machine(canvas); m.load({ seed: r.data.seed, on: { hud, end: finish, pause: onPause, pauseTime } });
  input.playing = true; input.onPause = togglePause; document.activeElement?.blur(); levels();
  if (!(await countdown(my))) return;
  playTune(); m.start(); light();
}
function togglePause(force) {
  const m = session.machine; if (session.mode !== 'run' || m.ended || !m.running) return;
  if (m.paused) { if (force !== true) m.pause(false); return; }
  if (!m.canPause()) return toast(t('no_pause_left'), 'bad'); m.pause(true);
}
function onPause(on) {
  post('pause', { on });                                 // so the server can tell a pause from slow motion
  if (on) {
    input.playing = false; levels(0.25); els.pauseLeft = h('span.num');
    over('', h('section.ask.slip', h('h2', t('paused')), h('ul.keys', dropKey()), h('p.note', t('pause_left'), ' ', els.pauseLeft),
      h('div.row', h('button.btn.go', { type: 'button', 'data-first': true, onclick: () => session.machine.pause(false) }, t('resume')), h('button.btn', { type: 'button', onclick: quit }, t('quit_run')))));
    pauseTime(session.machine.pauseRest()); focusFirst(els.over);
  } else { clearOver(); input.playing = true; levels(); document.activeElement?.blur(); light(); }
}
const pauseTime = (ms) => { els.pauseLeft.textContent = clock(ms / 1000); };
function quit() { post('abandon'); levels(); open(nav); }

/** What Escape does while the game page is open. false = close the page. */
export function escape() {
  if (session.machine?.paused) session.machine.pause(false); else if (session.mode === 'result') open(nav); else return false;
  return true;
}

async function finish(log, s) {
  const my = turn, row = (k, v) => h('div', h('dt', t(k)), h('dd.num', v)); input.playing = false; session.mode = 'result'; stopTune(); sfx.over();
  let calm = Infinity;                                   // whoever still hammers the space bar must not start (and pay) the next run with it
  els.play = h('button.btn.go', { type: 'button', disabled: true, onclick: () => performance.now() > calm && begin() }, t('play_again'), state.data.price > 0 ? h('span.price.num', money(state.data.price)) : null);
  const body = h('div', h('div.big.num', num(s.score)), h('p.note', t('checking'), ' ', h('span.dotline', h('i'), h('i'), h('i'))));
  over('', h('section.result.slip', { 'aria-live': 'polite' }, h('h2', t('run_over')), body, h('div.row', els.play, h('button.btn', { type: 'button', onclick: () => open(nav) }, t('done')))));
  band(state.data.label || t('tagline'), nav.close); tabs('play', nav.go);
  const r = await post('submit', { token, log }), d = r.data; if (r.ok && d.best) state.data.best = d.score;
  if (my !== turn) return;
  els.play.disabled = false; els.play.focus(); calm = performance.now() + 600;
  if (!r.ok) { body.replaceChildren(h('div.big.bad', why(r.why)), h('p.note', t('not_counted'))); sfx.error(); return; }
  body.replaceChildren(...[d.best && h('div.flag', t(d.rank === 1 ? 'record' : 'new_best')), h('div.big.num', num(d.score)),
    h('dl', row('floors', num(d.floors)), row('best_streak', num(s.best)), d.best ? row('all_time_place', num(d.rank)) : row('your_best', num(state.data.best)))].filter(Boolean));
  if (d.best) sfx.fanfare();
}
