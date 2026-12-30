// The rules of chess for the page and its computer player. The same as shared/chess.lua: in a game between players the server decides, not this file.
// Square: file + 16 * rank (a1 = 0, h8 = 119), & 0x88 = off the board. Piece: 1 to 6 (pawn, knight, bishop, rook, queen, king), black negative.
// Move: from | to << 7 | promotion << 14
export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const LETTERS = ' pnbrqk', FIGURES = ' PNBRQK';
const DIAGONAL = [15, 17, -15, -17], STRAIGHT = [1, -1, 16, -16], AROUND = [...STRAIGHT, ...DIAGONAL], HOP = [14, 18, 31, 33, -14, -18, -31, -33];
const KEEP = new Uint8Array(128).fill(15); KEEP[0] = 13; KEEP[4] = 12; KEEP[7] = 14; KEEP[112] = 7; KEEP[116] = 3; KEEP[119] = 11;

export const square = (name) => name.charCodeAt(0) - 97 + 16 * (name.charCodeAt(1) - 49);
export const nameOf = (sq) => String.fromCharCode(97 + (sq & 7), 49 + (sq >> 4));
export const textOf = (m) => nameOf(m & 127) + nameOf(m >> 7 & 127) + (m >> 14 ? LETTERS[m >> 14] : '');
export const moveOf = (text) => square(text) | square(text.slice(2)) << 7 | (text[4] ? LETTERS.indexOf(text[4]) : 0) << 14;

export class Position {
  constructor(fen = START) {
    const [board, side, castle, ep, half = 0, full = 1] = fen.split(' ');
    this.at = new Int8Array(128); this.side = side === 'w' ? 1 : -1; this.castle = 0; this.ep = ep === '-' ? -1 : square(ep); this.half = Number(half); this.full = Number(full); this.kings = [0, 0];
    let f = 0, r = 7;
    for (const c of board) {
      if (c === '/') { f = 0; r--; } else if (c >= '1' && c <= '8') f += Number(c);
      else { const low = c.toLowerCase(), colour = c === low ? -1 : 1, sq = f + 16 * r; this.at[sq] = LETTERS.indexOf(low) * colour; if (low === 'k') this.kings[colour > 0 ? 0 : 1] = sq; f++; }
    }
    [...'KQkq'].forEach((c, i) => { if (castle.includes(c)) this.castle |= 1 << i; });
  }

  king(colour) { return this.kings[colour > 0 ? 0 : 1]; }

  #slides(sq, steps, one, two) {
    for (const step of steps) for (let t = sq + step; !(t & 0x88); t += step) { const p = this.at[t]; if (p) { if (p === one || p === two) return true; break; } }
    return false;
  }

  /** Can a piece of this colour take on this square? */
  attacked(sq, by) {
    const at = this.at, a = sq - 15 * by, b = sq - 17 * by;
    if (!(a & 0x88) && at[a] === by || !(b & 0x88) && at[b] === by) return true;
    for (let i = 0; i < 8; i++) { let t = sq + HOP[i]; if (!(t & 0x88) && at[t] === N * by) return true; t = sq + AROUND[i]; if (!(t & 0x88) && at[t] === K * by) return true; }
    return this.#slides(sq, DIAGONAL, B * by, Q * by) || this.#slides(sq, STRAIGHT, R * by, Q * by);
  }

  inCheck(colour = this.side) { return this.attacked(this.king(colour), -colour); }

  /** Makes a possible move, returns what undo() needs */
  make(m) {
    const at = this.at, from = m & 127, to = m >> 7 & 127, promo = m >> 14, side = this.side, piece = at[from], taken = at[to], kind = piece * side, old = [m, piece, taken, this.castle, this.ep, this.half];
    at[from] = 0; at[to] = promo ? promo * side : piece; let ep = -1;
    if (kind === P) { if (to === this.ep) at[to - 16 * side] = 0; if (to - from === 32 * side) ep = from + 16 * side; }
    else if (kind === K) { this.kings[side > 0 ? 0 : 1] = to; if (to - from === 2) { at[to + 1] = 0; at[to - 1] = R * side; } else if (from - to === 2) { at[to - 2] = 0; at[to + 1] = R * side; } }
    this.castle &= KEEP[from] & KEEP[to]; this.half = kind === P || taken ? 0 : this.half + 1; if (side < 0) this.full++; this.ep = ep; this.side = -side;
    return old;
  }

  undo([m, piece, taken, castle, ep, half]) {
    const at = this.at, from = m & 127, to = m >> 7 & 127, side = -this.side, kind = piece * side;
    at[from] = piece; at[to] = taken; this.castle = castle; this.ep = ep; this.half = half; this.side = side; if (side < 0) this.full--;
    if (kind === P) { if (to === ep) at[to - 16 * side] = -P * side; }
    else if (kind === K) { this.kings[side > 0 ? 0 : 1] = from; if (to - from === 2) { at[to + 1] = R * side; at[to - 1] = 0; } else if (from - to === 2) { at[to - 2] = R * side; at[to + 1] = 0; } }
  }

  /** Every way the pieces can go, also those that leave the own king in check. onlyTaking: captures and promotions, for the computer player */
  reach(onlyTaking = false) {
    const at = this.at, side = this.side, out = [], last = side > 0 ? 7 : 0;
    const pawn = (from, to) => { if (to >> 4 === last) for (let k = Q; k >= N; k--) out.push(from | to << 7 | k << 14); else out.push(from | to << 7); };
    for (let from = 0; from < 120; from++) {
      if (from & 0x88) { from += 7; continue; }
      const kind = at[from] * side; if (kind <= 0) continue;
      if (kind === P) {
        const to = from + 16 * side;
        if (!at[to] && (!onlyTaking || to >> 4 === last)) { pawn(from, to); if (!onlyTaking && from >> 4 === (side > 0 ? 1 : 6) && !at[to + 16 * side]) out.push(from | to + 16 * side << 7); }
        for (const t of [to - 1, to + 1]) if (!(t & 0x88) && (at[t] * side < 0 || t === this.ep)) pawn(from, t);
      } else if (kind === N || kind === K) {
        for (const step of kind === N ? HOP : AROUND) { const t = from + step; if (!(t & 0x88) && (at[t] * side < 0 || !onlyTaking && !at[t])) out.push(from | t << 7); }
        if (kind === K && !onlyTaking) {
          const rights = side > 0 ? this.castle : this.castle >> 2;
          if (rights & 1 && !at[from + 1] && !at[from + 2] && !this.attacked(from, -side) && !this.attacked(from + 1, -side)) out.push(from | from + 2 << 7);
          if (rights & 2 && !at[from - 1] && !at[from - 2] && !at[from - 3] && !this.attacked(from, -side) && !this.attacked(from - 1, -side)) out.push(from | from - 2 << 7);
        }
      } else for (const step of kind === B ? DIAGONAL : kind === R ? STRAIGHT : AROUND) for (let t = from + step; !(t & 0x88); t += step) { const p = at[t] * side; if (p < 0 || !p && !onlyTaking) out.push(from | t << 7); if (p) break; }
    }
    return out;
  }

  legal(m) { const side = this.side, old = this.make(m), ok = !this.attacked(this.king(side), -side); this.undo(old); return ok; }
  moves() { return this.reach().filter((m) => this.legal(m)); }

  /** Equal only when the position is the same for the rules (threefold repetition) */
  key() {
    let ep = -1;
    if (this.ep >= 0) for (const d of [-1, 1]) { const from = this.ep - 16 * this.side + d; if (!(from & 0x88) && this.at[from] === P * this.side && this.legal(from | this.ep << 7)) ep = this.ep; }
    let s = ''; for (let sq = 0; sq < 120; sq++) { if (sq & 0x88) { sq += 7; continue; } s += String.fromCharCode(77 + this.at[sq]); }
    return `${s}${this.side}${this.castle}.${ep}`;
  }

  /** Could this colour still give mate, if the other one helped? */
  canMate(colour) {
    const own = new Array(7).fill(0), other = new Array(7).fill(0); let light = false, dark = false;
    for (let sq = 0; sq < 120; sq++) { const p = sq & 0x88 ? 0 : this.at[sq]; if (!p) continue; const kind = Math.abs(p); (p * colour > 0 ? own : other)[kind]++; if (kind === B) { if (sq + (sq >> 4) & 1) light = true; else dark = true; } }
    if (own[P] + own[R] + own[Q]) return true;
    if (own[N]) return own[N] + own[B] > 1 || other[P] + other[N] + other[B] + other[R] > 0;
    if (own[B]) return light && dark || other[P] + other[N] > 0;
    return false;
  }
}

/** A whole game: moves as texts ('e2e4', 'e7e8q'), how it is written down, what was taken */
export class Game {
  constructor(fen) { this.fen = fen; this.pos = new Position(fen); this.moves = []; this.sans = []; this.taken = []; this.seen = new Map([[this.pos.key(), 1]]); this.end = null; }

  /** Plays a move the rules allow. false = refused, nothing has changed */
  play(text) {
    if (this.end || !/^[a-h][1-8][a-h][1-8][nbrq]?$/.test(text)) return false;
    const pos = this.pos, m = moveOf(text), all = pos.moves(); if (!all.includes(m)) return false;
    const from = m & 127, to = m >> 7 & 127, kind = Math.abs(pos.at[from]), taken = pos.at[to] || (kind === P && to === pos.ep ? -pos.side : 0);
    let san; // [figure, text]: the figure is drawn, so it needs no language
    if (kind === K && Math.abs(to - from) === 2) san = [0, to > from ? '0-0' : '0-0-0'];
    else { let which = ''; if (kind === P) which = taken ? nameOf(from)[0] : ''; else { const twins = all.filter((x) => x !== m && (x >> 7 & 127) === to && Math.abs(pos.at[x & 127]) === kind).map((x) => x & 127); if (twins.length) which = !twins.some((t) => (t & 7) === (from & 7)) ? nameOf(from)[0] : !twins.some((t) => t >> 4 === from >> 4) ? nameOf(from)[1] : nameOf(from); } san = [kind === P ? 0 : kind, `${which}${taken ? 'x' : ''}${nameOf(to)}${m >> 14 ? '=' : ''}`]; }
    pos.make(m); this.moves.push(text); if (taken) this.taken.push(taken);
    if (!pos.half) this.seen.clear(); const key = pos.key(), n = (this.seen.get(key) || 0) + 1; this.seen.set(key, n);
    const check = pos.inCheck(), stuck = !pos.moves().length;
    this.sans.push({ figure: san[0], text: san[1], promo: m >> 14, sign: stuck && check ? '#' : check ? '+' : '' });
    if (stuck) this.end = check ? 'mate' : 'stale'; else if (!pos.canMate(1) && !pos.canMate(-1)) this.end = 'material'; else if (n >= 3) this.end = 'three'; else if (pos.half >= 100) this.end = 'fifty';
    return true;
  }
}
