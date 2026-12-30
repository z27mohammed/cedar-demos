// Ties the page together: messages from the game, the clock, the sound, the front of the box.
import { Time } from './time.js';
import { Stream, fence } from './stream.js';
import { place } from './tapes.js';

const list = (x) => (Array.isArray(x) ? x : []); // an empty Lua table may arrive as an object

/** post(name, data) -> promise of the answer, or null when there is none. view(act) -> Panel.
 *  sound() -> { ctx, make(time) -> Room } or null: asked when the first tape begins. audio() -> HTMLAudioElement */
export function page({ post, view, sound, audio = () => new Audio(), win = window, now = () => performance.now() }) {
  let time = new Time(null, now), ctx = null, room = null, tried = false, volume = 0.8, beat = null, talk = null, slow = null, quick = 0, turn = null;
  const boxes = new Map(); // id -> { turn, kind, deck or stream, state }
  const panel = view({ act: (what, value) => post('act', { what, value }), close: () => { panel.close(); post('close'); }, where: (source) => (time.known ? place(source.tape, source.start, time.server()) : null), state: (id) => boxes.get(id)?.state || '' });

  // Clock and sound ------------------------------------------------------------------------------------------------------
  async function ask() {
    const sent = now(), a = await post('clock'), got = now(); if (!a || !Number.isFinite(a.at)) return;
    if (turn !== null && a.turn !== turn) time.forget(); // the game has corrected its clock: the old limits no longer hold
    turn = a.turn; time.answer(sent, a.at, got);
  }
  function listen() { // a box begins: ask a few times quickly, then every 4 s while one is there
    quick = 12; if (talk) return; let wait = 0;
    ask(); talk = win.setInterval(() => { if (!boxes.size) { win.clearInterval(talk); talk = null; return; } if (quick > 0) { quick--; wait = 0; ask(); } else if (++wait >= 20) { wait = 0; ask(); } }, 200);
  }
  function wake() {
    if (!tried) { tried = true; try { const s = sound?.(); if (s) { ctx = s.ctx; const t = new Time(ctx, now); Object.assign(t, { low: time.low, high: time.high, seen: time.seen, answers: time.answers }); time = t; room = s.make(t); room.volume(volume); } } catch { ctx = room = null; } }
    if (ctx && ctx.state !== 'running') Promise.resolve(ctx.resume()).catch(() => {});
    if (room && !beat) beat = win.setInterval(() => { if (room.tick()) return; win.clearInterval(beat); beat = null; time.bridge = null; Promise.resolve(ctx.suspend()).catch(() => {}); }, 50);
  }
  const streams = () => [...boxes.values()].filter((b) => b.stream);
  function drop(id) { const b = boxes.get(id); if (!b) return; boxes.delete(id); if (b.stream) b.stream.end(); else room?.remove(id); }

  const on = {
    begin() { for (const id of [...boxes.keys()]) drop(id); }, // the game begins anew: nothing from before counts
    open(d) { panel.open(d); }, state(d) { panel.state(d); }, close() { panel.close(); },
    hint(t) { panel.hint(t || ''); }, note(t) { panel.note(String(t)); },
    volume(v) { volume = v; room?.volume(v); for (const b of streams()) b.stream.master(v); },
    hear({ id, source, level }) {
      drop(id); const b = { turn: source.turn, state: '' }; boxes.set(id, b); listen();
      if (source.kind === 'tape') { wake(); b.deck = room?.add({ id, tape: source.tape, seed: source.seed, start: source.start, level }); return; }
      b.stream = new Stream({ source, level, audio, now, server: () => (time.known ? time.server() : null), state: (s) => { b.state = s; panel.status(id); } }); b.stream.master(volume);
      if (!slow) slow = win.setInterval(() => { const l = streams(); if (!l.length) { win.clearInterval(slow); slow = null; } for (const x of l) x.stream.step(); }, 1000);
    },
    unhear(id) { drop(id); },
    level({ id, level }) { const b = boxes.get(id); (b?.stream || b?.deck)?.volume(level); },
    place(l) { for (const [id, ...ear] of list(l)) { const b = boxes.get(id); (b?.stream || b?.deck)?.place(...ear); } },
  };
  let queue = []; // messages wait until the texts are there and the browser knows which hosts are allowed
  win.addEventListener('message', (e) => {
    const m = e.data; if (!m || typeof m.action !== 'string' || !Object.hasOwn(on, m.action)) return;
    if (!queue) on[m.action](m.data); else if (m.action === 'begin') queue = []; else queue.push(m);
  });

  post('ready').then((d) => { if (!d) return; if (Array.isArray(d.hosts)) fence(win.document, d.hosts); panel.setup(d); const l = queue; queue = null; for (const m of l) on[m.action](m.data); });
  return { boxes, panel, get time() { return time; }, get room() { return room; } };
}
