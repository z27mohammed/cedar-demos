// What is on the table: the game the server tells about, or a practice game against the computer. No drawing in here.
// A move of the player is shown at once, but it counts only when the server has said yes. When it says no, it sends the true position.
import { Game, textOf } from './rules.js';

const list = (x) => (Array.isArray(x) ? x : Object.values(x || {})); // a Lua table may arrive as an object

/** send(what, value): to the server. think(moves, level) -> promise of a move. changed(): draw again. sound(name) */
export class Desk {
  constructor({ send, think, changed, sound, now = () => performance.now(), random = Math.random }) {
    Object.assign(this, { send, think, changed, sound, now, random }); this.clocks = []; this.leave(true);
  }

  leave(quiet) { this.server = null; this.game = null; this.practice = null; this.got = 0; this.asked = null; this.choosing = false; this.lowAt = null; if (!quiet) this.changed(); }

  // The server -------------------------------------------------------------------------------------------------------------
  state(s) {
    const old = this.server, g = s.game || null; s.seats = list(s.seats); if (g) { g.left = g.left ? list(g.left) : null; if (g.over?.ratings) g.over.ratings = list(g.over.ratings).map(list); }
    this.server = s; this.got = this.now(); this.asked = null;
    if (!g) this.game = null;
    else if (!this.game || !old?.game || old.game.id !== g.id || this.game.moves.join(' ') !== g.moves) { const before = old?.game?.id === g.id && this.game ? this.game.moves.length : -1; this.game = new Game(); for (const m of g.moves.split(' ').filter(Boolean)) this.game.play(m); if (before >= 0 && this.game.moves.length === before + 1) this.#heard(); }
    if (g && !g.over) { if (this.practice || old?.game?.id !== g.id) this.sound('start'); this.practice = null; this.choosing = false; } else if (g?.over && old?.game?.id === g.id && !old.game.over) this.sound('end');
    if (s.offer && s.you && s.offer.seat !== s.you && !(old?.offer && old.offer.seat === s.offer.seat && old.offer.clock === s.offer.clock) && !(this.now() - this.rung < 2000)) { this.rung = this.now(); this.sound('call'); } // who changes his mind all the time does not ring all the time
    if (g?.draw && s.you && g.draw !== s.you && old?.game?.draw !== g.draw) this.sound('call');
    this.changed();
  }

  move({ game, n, move, left, draw }) {
    const g = this.server?.game; if (!g || g.id !== game) return; const have = this.game.moves.length;
    if (have === n && this.game.moves[n - 1] === move) { /* our own, the server agrees */ } else if (have === n - 1 && this.game.play(move)) this.#heard(); else { this.send('sync'); return; }
    this.asked = null; g.moves = this.game.moves.join(' '); g.left = left ? list(left) : null; g.draw = draw; this.got = this.now(); this.changed();
  }

  #heard(game = this.game) { const s = game.sans.at(-1); this.sound(s.sign ? 'check' : /x/.test(s.text) ? 'take' : 'move'); }

  // The player -------------------------------------------------------------------------------------------------------------
  /** The game that is shown, null = the pieces stand at the start */
  get shown() { return this.practice ? this.practice.game : this.game; }
  /** His colour, 0 when he only watches or nothing is played */
  get mine() { if (this.practice) return this.practice.me; const s = this.server; return s?.you && s.game ? (s.game.white === s.you ? 1 : -1) : 0; }
  get over() { if (this.practice) return !!this.practice.game.end; return !!this.server?.game?.over; }
  get myTurn() { const g = this.shown; return !!g && !this.over && !g.end && this.mine === g.pos.side && !this.asked; }

  /** His move as a text. false = the rules forbid it, or it is not his turn */
  try(text) {
    if (!this.myTurn || !this.shown.play(text)) return false; this.#heard(this.shown);
    if (this.practice) { if (this.practice.game.end) this.sound('end'); else this.#answer(); } else { const n = this.game.moves.length; this.asked = { n, at: this.now() }; this.send('move', { game: this.server.game.id, n, move: text }); }
    this.changed(); return true;
  }

  offer(clock) { this.send('offer', clock); }
  refuse() { this.send('nooffer'); }
  accept() { if (this.server?.offer) this.send('offer', this.server.offer.clock); }

  // Practice ---------------------------------------------------------------------------------------------------------------
  start(level) {
    if (this.server?.game && !this.server.game.over) return; this.turn = this.turn === undefined ? 1 : -this.turn; // white first, then in turns
    this.practice = { level, me: this.turn, game: new Game(), thinking: false }; this.choosing = false; this.sound('start'); if (this.turn < 0) this.#answer(); this.changed();
  }
  stop() { this.practice = null; this.choosing = true; this.changed(); }

  async #answer() {
    const p = this.practice, from = this.now(), n = p.game.moves.length; p.thinking = true; let move = null; try { move = await this.think([...p.game.moves], p.level); } catch { /* the worker has died: the game stands still, he can end it */ }
    const rest = 450 + this.random() * 350 - (this.now() - from); if (rest > 0) await new Promise((r) => setTimeout(r, rest)); // nobody likes to be answered in 5 ms
    if (this.practice !== p || p.game.moves.length !== n) return; p.thinking = false; if (move && p.game.play(move)) { this.#heard(p.game); if (p.game.end) this.sound('end'); } this.changed();
  }

  // What is drawn ----------------------------------------------------------------------------------------------------------
  /** ms left for a colour, null without a clock */
  left(colour) {
    const g = !this.practice && this.server?.game; if (!g || !g.left) return null; const seat = colour > 0 ? g.white : 3 - g.white, runs = !g.over && this.game.moves.length >= 2 && this.ticking === colour;
    return Math.max(0, g.left[seat - 1] - (runs ? this.now() - this.got : 0));
  }
  /** The colour whose clock runs. While our move is on its way it is still ours that runs on the server, but nobody wants to see that */
  get ticking() { return this.over || !this.shown ? 0 : this.shown.pos.side; }

  /** Name, rating and colour of the player above (up = true) or below the board */
  person(up) {
    const s = this.server; if (this.practice) { const me = s?.you && s.seats[s.you - 1]; return up ? { computer: this.practice.level, colour: -this.practice.me } : { name: me ? me.name : null, rating: null, colour: this.practice.me, me: true }; }
    if (!s) return { colour: up ? -1 : 1 }; const seat = s.you ? (up ? 3 - s.you : s.you) : s.game ? (up ? 3 - s.game.white : s.game.white) : up ? 2 : 1, p = s.seats[seat - 1], g = s.game;
    return { ...(p || {}), empty: !p || !!p.left && !g, colour: g ? (g.white === seat ? 1 : -1) : up ? -1 : 1, me: !up && !!s.you, seat, change: g?.over?.ratings?.[seat - 1]?.[1] ?? null };
  }

  /** Pieces a colour has taken, big ones first, and by how many pawns it leads */
  spoils(colour) {
    const g = this.shown; if (!g) return { taken: [], lead: 0 }; const worth = [0, 1, 3, 3, 5, 9, 0]; let sum = 0; for (const p of g.pos.at) sum += p > 0 ? worth[p] : -worth[-p];
    return { taken: g.taken.filter((p) => p * colour < 0).map(Math.abs).sort((a, b) => b - a), lead: Math.max(0, sum * colour) };
  }

  /** { winner: colour or 0, why } */
  get result() { if (this.practice) { const g = this.practice.game; return g.end ? { winner: g.end === 'mate' ? -g.pos.side : 0, why: g.end } : null; } const o = this.server?.game?.over; return o ? { winner: o.winner ? (o.winner === this.server.game.white ? 1 : -1) : 0, why: o.why, rated: !!o.ratings } : null; }

  /** Once per game: less than 20 seconds left for us */
  low() { const g = this.server?.game, me = this.mine; if (this.practice || !g || !me || !g.left || g.over || this.ticking !== me || this.lowAt === g.id) return; if (this.left(me) < 20000) { this.lowAt = g.id; this.sound('low'); } }
  static text = textOf;
}
