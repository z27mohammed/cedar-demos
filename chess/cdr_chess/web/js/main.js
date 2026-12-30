// Ties the page together: messages from the game, the desk, the panel, the computer player.
import { Desk, Panel } from './panel.js';
import { Sounds } from './sounds.js';
import { think as here } from './engine.js';
import { textOf } from './rules.js';

/** post(name, data) -> promise of the answer or null. worker() -> a Worker of worker.js */
export function page({ post, worker, root = document.body, win = window, patience = 8000 }) {
  const sounds = new Sounds(); let brain = null, broken = false, last = 0; const waiting = new Map(); // id -> { moves, level, ok }
  /** Without a worker the page thinks itself, a shorter time: it may stutter, but nobody waits for ever */
  const alone = ({ moves, level, ok }) => setTimeout(() => { const r = here(moves, level, { ms: 250 }); ok(r ? textOf(r.m) : null); });
  function fail() { broken = true; brain?.terminate?.(); brain = null; const l = [...waiting.values()]; waiting.clear(); l.forEach(alone); }
  /** Asks the computer player. The worker is made when somebody practises for the first time */
  function think(moves, level) {
    return new Promise((ok) => {
      const job = { moves, level, ok }; if (broken) { alone(job); return; } const id = ++last; waiting.set(id, job);
      try { if (!brain) { brain = worker(); brain.onmessage = ({ data }) => { waiting.get(data.id)?.ok(data.move); waiting.delete(data.id); }; brain.onerror = fail; } brain.postMessage({ id, moves, level }); setTimeout(() => { if (waiting.has(id)) fail(); }, patience); } catch { fail(); }
    });
  }
  const send = (what, value) => post('act', { what, value });
  const desk = new Desk({ send, think, sound: (n) => sounds.play(n), changed: () => panel.draw() });
  const panel = new Panel(root, { desk, sounds, act: { send, hide: () => { panel.hide(); post('hide'); }, stand: () => { panel.hide(); post('stand'); }, list: () => post('list'), prefs: (p) => post('prefs', p) } });

  const on = {
    show() { panel.show(); }, hide() { panel.hide(); }, leave() { panel.hide(); desk.leave(); },
    state(s) { desk.state(s); }, move(m) { desk.move(m); }, list(l) { panel.rows(l); },
    hint(t) { panel.tip(t); }, note(t) { panel.say(String(t)); },
  };
  win.addEventListener('message', (e) => { const m = e.data; if (m && typeof m.action === 'string' && Object.hasOwn(on, m.action)) on[m.action](m.data); });
  post('ready').then((d) => { if (d) panel.setup(d); });
  return { desk, panel, sounds, get alone() { return broken; } };
}
