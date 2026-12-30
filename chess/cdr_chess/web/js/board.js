// The board: 64 squares, the pieces on them, click, drag and keyboard. It knows the rules only through the list of possible moves it is given.
import { nameOf, textOf } from './rules.js';
import { piece } from './pieces.js';

const KIND = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
export const el = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

export class Board {
  /** play(text): he wants this move. t(key): a text */
  constructor({ play, t }) {
    this.play = play; this.t = t; this.up = 1; this.pos = null; this.moves = []; this.from = null; this.at = 4; this.dots = true; this.men = new Map(); this.squares = new Map(); this.drag = null; this.asking = null;
    const g = this.el = el('div', 'board'); g.tabIndex = 0; g.setAttribute('role', 'grid'); g.dir = 'ltr'; g.id = 'board';
    this.field = el('div', 'field'); this.layer = el('div', 'men'); this.pick = el('div', 'promote'); this.pick.hidden = true; this.pick.setAttribute('role', 'dialog'); this.names = el('div', 'names'); this.names.setAttribute('aria-hidden', 'true');
    for (let r = 7; r >= 0; r--) { const row = el('div', 'row'); row.setAttribute('role', 'row'); for (let f = 0; f < 8; f++) { const sq = f + 16 * r, c = el('div', `sq ${(f + r) % 2 ? 'light' : 'dark'}`); c.id = `sq-${nameOf(sq)}`; c.setAttribute('role', 'gridcell'); this.squares.set(sq, c); row.append(c); } this.field.append(row); }
    g.append(this.field, this.layer, this.pick);
    g.addEventListener('pointerdown', (e) => this.#down(e)); g.addEventListener('pointermove', (e) => this.#move(e)); g.addEventListener('pointerup', (e) => this.#up(e)); g.addEventListener('pointercancel', () => this.#drop()); g.addEventListener('contextmenu', (e) => { e.preventDefault(); this.release(); });
    g.addEventListener('keydown', (e) => this.key(e)); g.addEventListener('focus', () => this.#mark()); g.addEventListener('blur', () => this.#mark());
    this.turn(1);
  }

  /** Which colour sits below */
  turn(colour) { if (this.up === colour && this.names.childElementCount) return; this.up = colour; this.el.classList.toggle('turned', colour < 0); this.names.replaceChildren(...'abcdefgh'.split('').map((c, i) => { const e = el('span', 'file', c); e.style.left = `${(colour > 0 ? i : 7 - i) * 12.5}%`; return e; }), ...'12345678'.split('').map((c, i) => { const e = el('span', 'rank', c); e.style.top = `${(colour > 0 ? 7 - i : i) * 12.5}%`; return e; })); for (const [sq, m] of this.men) this.#put(m, sq); for (const [sq, c] of this.squares) { const [x, y] = this.#xy(sq); c.style.gridArea = `${y + 1} / ${x + 1}`; } }
  #xy(sq) { const f = sq & 7, r = sq >> 4; return this.up > 0 ? [f, 7 - r] : [7 - f, r]; }
  #put(man, sq) { const [x, y] = this.#xy(sq); man.style.transform = `translate(${x * 100}%, ${y * 100}%)`; }

  /** pos: Position. moves: what he may play now ([] = nothing). last: the last move, a number or null */
  show({ pos, moves, last, busy }) {
    this.pos = pos; this.moves = moves; const want = new Map(); for (const sq of this.squares.keys()) if (pos.at[sq]) want.set(sq, pos.at[sq]);
    // pieces that stay, then the ones that moved (so they glide), then new ones
    const free = []; for (const [sq, m] of [...this.men]) if (want.get(sq) !== m.what) { this.men.delete(sq); free.push([sq, m]); }
    const missing = [...want].filter(([sq]) => !this.men.has(sq)); const to = last ? last >> 7 & 127 : -1;
    for (const [sq, what] of missing) {
      let i = free.findIndex(([a, m]) => m.what === what && (!last || sq !== to || a === (last & 127))); if (i < 0) i = free.findIndex(([, m]) => m.what === what);
      let man; if (i >= 0) [[, man]] = free.splice(i, 1); else { man = el('div', 'man'); man.what = what; man.append(piece(Math.abs(what), Math.sign(what))); this.layer.append(man); }
      this.#put(man, sq); this.men.set(sq, man);
    }
    for (const [, m] of free) m.remove();
    if (this.from !== null && !moves.some((m) => (m & 127) === this.from)) this.from = null; if (this.asking && !moves.includes(this.asking | 5 << 14)) this.#closePick();
    const check = pos.inCheck() ? pos.king(pos.side) : -1;
    for (const [sq, c] of this.squares) { const p = pos.at[sq]; c.classList.toggle('last', !!last && (sq === (last & 127) || sq === to)); c.classList.toggle('check', sq === check); c.setAttribute('aria-label', `${nameOf(sq)}${p ? `, ${this.t(p > 0 ? 'white' : 'black')}: ${this.t(KIND[Math.abs(p)])}` : ''}`); }
    this.el.classList.toggle('busy', !!busy); this.el.classList.toggle('mine', moves.length > 0); this.#mark();
  }

  #mark() {
    const goals = new Map(this.from === null ? [] : this.moves.filter((m) => (m & 127) === this.from).map((m) => [m >> 7 & 127, m])), focus = document.activeElement === this.el && this.keys; const ep = this.pos?.ep;
    for (const [sq, c] of this.squares) { const goal = goals.has(sq); c.classList.toggle('from', sq === this.from); c.classList.toggle('goal', goal && this.dots); c.classList.toggle('prey', goal && this.dots && (!!this.pos.at[sq] || sq === ep && Math.abs(this.pos.at[this.from]) === 1)); c.classList.toggle('cursor', !!focus && sq === this.at); c.setAttribute('aria-selected', String(sq === this.from)); if (goal) c.setAttribute('aria-description', this.t('goal')); else c.removeAttribute('aria-description'); }
    this.el.setAttribute('aria-activedescendant', `sq-${nameOf(this.at)}`);
  }

  release() { this.from = null; this.#drop(); this.#closePick(); this.#mark(); }
  /** Escape: true when there was something to let go */
  escape() { if (this.from === null && !this.asking) return false; this.release(); this.el.focus(); return true; }

  /** He has chosen a square, by click, by the end of a drag or with Enter */
  #choose(sq) {
    if (this.asking) this.#closePick(); if (this.from !== null && sq !== this.from) { const m = this.moves.filter((x) => (x & 127) === this.from && (x >> 7 & 127) === sq); if (m.length > 1) return this.#ask(m[0] & 16383); if (m.length) { this.from = null; this.play(textOf(m[0])); return this.#mark(); } }
    this.from = this.from !== sq && this.moves.some((m) => (m & 127) === sq) ? sq : null; this.#mark();
  }

  /** A pawn arrives: which piece shall it be? */
  #ask(move) {
    this.asking = move; const to = move >> 7 & 127, [x, y] = this.#xy(to), side = this.pos.side; this.pick.replaceChildren(...[5, 2, 4, 3].map((k) => { const b = el('button'); b.type = 'button'; b.append(piece(k, side)); b.setAttribute('aria-label', this.t(KIND[k])); b.title = this.t(KIND[k]); b.addEventListener('click', () => { const m = move | k << 14; this.#closePick(); this.from = null; this.el.focus(); this.play(textOf(m)); this.#mark(); }); return b; }));
    this.pick.setAttribute('aria-label', this.t('promote')); this.pick.style.left = `${x * 12.5}%`; this.pick.style.top = y < 4 ? `${y * 12.5}%` : ''; this.pick.style.bottom = y < 4 ? '' : `${(7 - y) * 12.5}%`; this.pick.hidden = false; this.el.classList.add('asking'); this.pick.firstChild.focus();
  }
  #closePick() { this.asking = null; this.pick.hidden = true; this.el.classList.remove('asking'); }

  // Mouse --------------------------------------------------------------------------------------------------------------------
  #square(e) { const b = this.field.getBoundingClientRect(), x = Math.floor((e.clientX - b.left) / b.width * 8), y = Math.floor((e.clientY - b.top) / b.height * 8); if (x < 0 || x > 7 || y < 0 || y > 7) return null; return this.up > 0 ? x + 16 * (7 - y) : 7 - x + 16 * y; }
  #down(e) {
    if (e.button || this.pick.contains(e.target)) return; e.preventDefault(); this.keys = false; this.el.focus(); const sq = this.#square(e); if (sq === null) return; if (this.asking) { this.release(); return; } this.at = sq;
    const own = this.moves.some((m) => (m & 127) === sq); if (own) { this.drag = { sq, x: e.clientX, y: e.clientY, was: this.from === sq, on: false, id: e.pointerId }; this.el.setPointerCapture?.(e.pointerId); this.from = sq; this.#mark(); } else this.#choose(sq);
  }
  #move(e) {
    const d = this.drag; if (!d) return; if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; d.on = true; d.man = this.men.get(d.sq); d.man.classList.add('held'); }
    const b = this.field.getBoundingClientRect(), s = b.width / 8; d.man.style.transform = `translate(${e.clientX - b.left - s / 2}px, ${e.clientY - b.top - s / 2}px) scale(1.14)`;
  }
  #up(e) { const d = this.drag; if (!d) return; const sq = this.#square(e); if (d.on) { this.#drop(); if (sq !== null && sq !== d.sq) { this.#choose(sq); if (this.from !== null && !this.asking) { this.from = null; this.#mark(); } } return; } this.drag = null; if (d.was) { this.from = null; this.#mark(); } }
  #drop() { const d = this.drag; this.drag = null; if (d?.on) { d.man.classList.remove('held'); this.#put(d.man, d.sq); } }

  // Keyboard -----------------------------------------------------------------------------------------------------------------
  key(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (this.asking) { const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (step) { e.preventDefault(); const l = [...this.pick.children], i = l.indexOf(document.activeElement); l[(i + step + l.length) % l.length].focus(); } return; }
    const step = { ArrowUp: 16, ArrowDown: -16, ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (step) { e.preventDefault(); this.keys = true; const t = this.at + step * this.up; if (!(t & 0x88) && t >= 0) this.at = t; this.#mark(); return; }
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); this.keys = true; this.at = (this.at & ~7) | ((e.key === 'Home') === (this.up > 0) ? 0 : 7); this.#mark(); return; }
    if ((e.key === 'Enter' || e.code === 'Space') && !e.repeat) { e.preventDefault(); this.keys = true; this.#choose(this.at); }
  }
}
