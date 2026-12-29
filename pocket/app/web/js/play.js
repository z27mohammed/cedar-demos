// The game: the start page with a recorded run, and a run with its countdown, pause and result.
import { h, svg, t, num, post, state, still, clock } from './util.js';
import { ui, band, page, toast, why, icon, tabs, full } from './ui.js';
import { label } from './label.js';
import { Machine, logSource } from './machine.js';
import { input, tapArea } from './input.js';
import { sfx, playTune, stopTune, levels, wake } from './audio.js';
import { DEMO } from './demo.js';

export const session = { machine: null, mode: 'off' };                   // mode: off, demo, count, run, result
let els = {}, go = null, turn = 0, token = null, starting = false, away = false;     // turn: bumps whenever the page changes, so late answers are dropped

function hud({ floors, clean }, score) {
  if (!els.score) return;                                                 // the recorded run has no numbers
  els.score.textContent = num(score); els.floors.textContent = num(floors);
  els.pips.setAttribute('aria-label', `${clean}/4`); [...els.pips.children].forEach((p, i) => p.classList.toggle('on', i < clean));
}
function clearOver() { els.over?.remove(); els.over = null; }
function over(cls, ...kids) { clearOver(); els.over = h(`div.over${cls}`, ...kids); els.screen.append(els.over); }
const picture = () => h('canvas', { role: 'img', 'aria-label': t('title') });

export function leave() {
  turn++; input.playing = false; input.onAway = null; away = covered = false;
  session.machine?.stop(); session.machine = null; session.mode = 'off'; stopTune(); clearOver(); full(false);
}

// ---------- start page ----------
export function open(goTo) {
  go = goTo; leave(); const my = turn, canvas = picture();
  band(t('tagline')); tabs('play', go);
  els = { sleeve: h('div.sleeve', svg(label())), top: h('ol') };
  els.play = h('button.btn.go.big', { type: 'button', onclick: begin }, t('play'));
  els.screen = h('div.screen.show', canvas, els.sleeve);
  page(h('div.start', els.screen, h('section.how.slip', h('p', t('goal')), h('p.tap', t('tap')), els.play), h('section.today', h('h2', t('today_top')), els.top)));
  playTune(); sfx.slide();
  requestAnimationFrame(() => setTimeout(() => els.sleeve?.classList.add('off'), still() ? 0 : 420));
  session.mode = 'demo'; session.machine = new Machine(canvas);
  const loop = () => { if (my !== turn) return; session.machine.load({ seed: DEMO.seed, next: logSource(DEMO.log), on: { hud, end: () => setTimeout(loop, 900) } }); session.machine.start(); };
  loop(); today(my);
}
async function today(my) {
  const r = await post('board', { period: 'day' }); if (r.ok) state.best = r.data.mine; if (my !== turn) return;
  const rows = r.ok ? r.data.rows.slice(0, 3) : [];
  els.top.replaceChildren(...(rows.length ? rows.map((x) => h('li', h('span.num', x.place), h('bdi', x.name), h('b.num', num(x.score)))) : [h('li.quiet', r.ok ? t('nobody_today') : why(r.why))]));
}

// ---------- a run ----------
async function countdown(my) {
  for (const n of ['3', '2', '1']) { over('.clear', h('div.count', n)); sfx.count(); await new Promise((r) => setTimeout(r, still() ? 350 : 480)); if (my !== turn) return false; }
  clearOver(); sfx.go(); return true;
}
async function begin() {
  if (starting) return; starting = true; covered = false; wake(); els.play.disabled = true; const before = turn, r = await post('play'); starting = false;
  if (before !== turn || hidden) { if (r.ok) post('abandon'); if (before === turn) els.play.disabled = false; return; }             // the player went somewhere else, or closed the app, while the server answered
  if (!r.ok) { els.play.disabled = false; toast(why(r.why), 'bad'); return; }
  const rung = covered; leave(); away = covered = rung; const my = turn, canvas = picture(); session.mode = 'count'; token = r.data.token; full(true);
  els = { score: h('b.num'), floors: h('dd.num'), pips: h('dd.pips', { role: 'img' }, [0, 1, 2, 3].map(() => h('i'))) };
  els.pause = h('button.icon', { type: 'button', 'aria-label': t('pause'), onclick: () => pause() }, icon('M8 5V19M16 5V19'));
  els.screen = h('div.screen', canvas); tapArea(canvas);
  page(h('div.run', h('header.hud', h('div.score', h('small', t('score')), els.score), h('dl', h('dt', t('floors')), els.floors), h('dl', h('dt', t('clean_drops')), els.pips), els.pause), els.screen));
  const m = session.machine = new Machine(canvas); m.load({ seed: r.data.seed, on: { hud, end: finish, pause: onPause, pauseTime, pauseOver } });
  input.playing = true; input.onAway = () => { if (session.mode === 'count') away = true; else pause(); }; document.activeElement?.blur(); levels();
  if (!(await countdown(my))) return;
  session.mode = 'run'; playTune(); m.start(); if (away) pause();
}
/** Pauses the run. With no pause left in it the game goes on. */
function pause() {
  const m = session.machine; if (session.mode !== 'run' || m.ended || !m.running || m.paused) return true;
  if (!m.canPause()) { toast(t('no_pause_left'), 'bad'); return false; } m.pause(true); return true;
}
function onPause(on) {
  post('pause', { on });                                 // so the server can tell a pause from slow motion
  if (on) {
    input.playing = false; levels(0.25); els.pauseLeft = h('span.num');
    over('', h('section.ask.slip', h('h2', t('paused')), h('p', t('tap')), h('p.note', t('pause_left'), ' ', els.pauseLeft),
      h('button.btn.go', { type: 'button', onclick: () => session.machine.pause(false) }, t('resume')), h('button.btn', { type: 'button', onclick: quit }, t('quit_run'))));
    pauseTime(session.machine.pauseRest());
  } else { covered = false; clearOver(); input.playing = true; levels(); document.activeElement?.blur(); }
}
const pauseTime = (ms) => { els.pauseLeft.textContent = clock(ms / 1000); };
let hidden = false, covered = false;       // covered: a call came in and nobody has touched the page since
/** A call lies over the page. The phone does not say when it is over. */
export function call() { covered = true; if (session.mode === 'count') away = true; else if (session.mode === 'run' && !pause()) quit(); }
/** Four minutes of pause are used up: the game goes on, or the run ends when nobody sees it. */
function pauseOver() { if (hidden) { post('abandon'); leave(); } else if (covered) quit(); else session.machine.pause(false); }
function quit() { post('abandon'); levels(); open(go); }

/** App or phone closed. A run waits as a pause, everything else stops. */
export function hide() {
  hidden = true;
  if (session.mode === 'count' || (session.mode === 'run' && !session.machine.ended && !pause())) { post('abandon'); leave(); }
  else if (session.mode === 'demo') leave();
}
/** App open again. true = the page has something to show, false = start it anew. */
export function show() { hidden = false; if (session.mode === 'run') levels(session.machine.paused ? 0.25 : 1); return session.mode === 'run' || session.mode === 'result'; }

async function finish(log, s) {
  const my = turn, row = (k, v) => h('div', h('dt', t(k)), h('dd.num', v)); input.playing = false; session.mode = 'result'; stopTune(); sfx.over();
  let calm = Infinity;                                   // whoever is still tapping must not start the next run with it
  els.play = h('button.btn.go', { type: 'button', disabled: true, onclick: () => performance.now() > calm && begin() }, t('play_again'));
  const body = h('div', h('div.big.num', num(s.score)), h('p.note', t('checking'), ' ', h('span.dotline', h('i'), h('i'), h('i'))));
  els.done = h('button.btn', { type: 'button', disabled: true, onclick: () => performance.now() > calm && open(go) }, t('done'));
  over('', h('section.result.slip', { 'aria-live': 'polite' }, h('h2', t('run_over')), body, els.play, els.done)); els.pause.hidden = true;
  const r = await post('submit', { token, log }), d = r.data; if (r.ok && d.best) state.best = d.score;
  if (my !== turn) return;
  els.play.disabled = els.done.disabled = false; calm = performance.now() + 600;
  if (!r.ok) { body.replaceChildren(h('div.big.bad', why(r.why)), h('p.note', t('not_counted'))); sfx.error(); return; }
  body.replaceChildren(...[d.best && h('div.flag', t(d.rank === 1 ? 'record' : 'new_best')), h('div.big.num', num(d.score)),
    h('dl', row('floors', num(d.floors)), row('best_streak', num(s.best)), d.best ? row('all_time_place', num(d.rank)) : row('your_best', num(state.best)))].filter(Boolean));
  if (d.best) sfx.fanfare();
}
