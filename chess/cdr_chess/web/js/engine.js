// The computer player for practice: our own small one, three strengths. Runs in a worker (web/js/worker.js), so nothing on the page waits for it.
import { Game, P, N, B, R, Q, K } from './rules.js';

const WORTH = [0, 100, 320, 330, 500, 900, 0], MATE = 30000;
// How good a square is, seen from white, a8 first. Rows of eight
const T = {
  [P]: [0, 0, 0, 0, 0, 0, 0, 0, 60, 60, 60, 60, 60, 60, 60, 60, 18, 20, 26, 34, 34, 26, 20, 18, 6, 8, 14, 28, 28, 14, 8, 6, 0, 2, 10, 24, 24, 6, 2, 0, 4, 2, 2, 8, 8, -4, 2, 4, 4, 8, 6, -16, -16, 10, 10, 4, 0, 0, 0, 0, 0, 0, 0, 0],
  [N]: [-50, -34, -24, -20, -20, -24, -34, -50, -30, -14, 4, 8, 8, 4, -14, -30, -20, 8, 18, 22, 22, 18, 8, -20, -18, 8, 20, 26, 26, 20, 8, -18, -20, 4, 16, 22, 22, 16, 4, -20, -26, 4, 14, 14, 14, 14, 4, -26, -34, -18, 0, 4, 4, 0, -18, -34, -50, -34, -26, -24, -24, -26, -34, -50],
  [B]: [-16, -8, -8, -8, -8, -8, -8, -16, -10, 4, 0, 2, 2, 0, 4, -10, -6, 4, 10, 10, 10, 10, 4, -6, -4, 10, 8, 16, 16, 8, 10, -4, -4, 6, 14, 16, 16, 14, 6, -4, -2, 12, 12, 10, 10, 12, 12, -2, -6, 14, 6, 6, 6, 6, 14, -6, -16, -8, -14, -8, -8, -14, -8, -16],
  [R]: [4, 6, 8, 10, 10, 8, 6, 4, 14, 18, 20, 20, 20, 20, 18, 14, -2, 2, 4, 6, 6, 4, 2, -2, -4, 0, 2, 4, 4, 2, 0, -4, -6, 0, 0, 2, 2, 0, 0, -6, -6, 0, 2, 2, 2, 2, 0, -6, -6, 0, 2, 4, 4, 2, 0, -6, -2, 0, 6, 12, 12, 8, 0, -2],
  [Q]: [-14, -6, -4, 0, 0, -4, -6, -14, -10, -4, 2, 2, 2, 2, -4, -10, -6, 2, 6, 8, 8, 6, 2, -6, -2, 2, 6, 8, 8, 6, 2, -2, -2, 2, 6, 8, 8, 6, 2, -2, -6, 4, 6, 6, 6, 4, 2, -6, -10, -2, 4, 4, 4, 2, -2, -10, -16, -10, -8, -2, -4, -10, -12, -16],
  [K]: [-50, -40, -40, -50, -50, -40, -40, -50, -40, -40, -40, -50, -50, -40, -40, -40, -34, -40, -40, -50, -50, -40, -40, -34, -30, -36, -40, -46, -46, -40, -36, -30, -24, -28, -34, -40, -40, -34, -28, -24, -12, -18, -24, -28, -28, -24, -18, -12, 8, 6, -10, -18, -18, -12, 6, 8, 12, 30, 14, -8, 0, -4, 32, 14],
}, KING_LATE = [-46, -30, -20, -16, -16, -20, -30, -46, -26, -8, 4, 8, 8, 4, -8, -26, -16, 6, 20, 26, 26, 20, 6, -16, -14, 8, 26, 34, 34, 26, 8, -14, -16, 4, 24, 32, 32, 24, 4, -16, -18, 0, 14, 20, 20, 14, 0, -18, -26, -10, 2, 6, 6, 2, -10, -26, -46, -32, -22, -26, -26, -22, -32, -46];

/** Points for the one who has to move */
export function judge(pos) {
  let sum = 0, force = 0; const files = [new Int8Array(10), new Int8Array(10)]; let whiteB = 0, blackB = 0;
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) { sq += 7; continue; } const p = pos.at[sq]; if (!p) continue; const kind = p > 0 ? p : -p, f = sq & 7, i = p > 0 ? (7 - (sq >> 4)) * 8 + f : (sq >> 4) * 8 + f;
    if (kind === K) continue; if (kind !== P) force += WORTH[kind]; else files[p > 0 ? 0 : 1][f + 1]++; if (kind === B) { if (p > 0) whiteB++; else blackB++; }
    const v = WORTH[kind] + T[kind][i]; sum += p > 0 ? v : -v;
  }
  const late = Math.max(0, Math.min(1, (3600 - force) / 2600));
  for (const c of [1, -1]) { const sq = pos.king(c), i = c > 0 ? (7 - (sq >> 4)) * 8 + (sq & 7) : (sq >> 4) * 8 + (sq & 7); sum += c * (T[K][i] * (1 - late) + KING_LATE[i] * late); const mine = files[c > 0 ? 0 : 1]; for (let f = 1; f < 9; f++) { if (mine[f] > 1) sum -= c * 12 * (mine[f] - 1); if (mine[f] && !mine[f - 1] && !mine[f + 1]) sum -= c * 12; } }
  if (whiteB > 1) sum += 28; if (blackB > 1) sum -= 28;
  // with a clear lead and little left: drive the other king to the edge and come closer, or the game never ends
  if (late > 0.6 && Math.abs(sum) > 350) { const w = sum > 0 ? 1 : -1, a = pos.king(w), b = pos.king(-w), edge = Math.max(3 - (b & 7), (b & 7) - 4) + Math.max(3 - (b >> 4), (b >> 4) - 4), far = Math.abs((a & 7) - (b & 7)) + Math.abs((a >> 4) - (b >> 4)); sum += w * (edge * 12 + (14 - far) * 5); }
  return sum * pos.side;
}

const STOP = Symbol('time');
class Search {
  constructor(game, until, now) { this.pos = game.pos; this.seen = game.seen; this.until = until; this.now = now; this.nodes = 0; this.killers = []; this.path = []; }
  order(moves, first, ply) {
    const at = this.pos.at, k = this.killers[ply] || 0;
    return moves.map((m) => { const taken = at[m >> 7 & 127]; return [m === first ? 1e6 : taken ? 1e4 + WORTH[Math.abs(taken)] * 10 - WORTH[Math.abs(at[m & 127])] / 10 : m >> 14 ? 9e3 + (m >> 14) : m === k ? 8e3 : 0, m]; }).sort((a, b) => b[0] - a[0]).map((x) => x[1]);
  }
  tick() { if (!(++this.nodes & 1023) && this.now() > this.until) throw STOP; }

  /** Only captures, until it is quiet: so no exchange is left half done */
  quiet(low, high, depth = 0) {
    this.tick(); const pos = this.pos, side = pos.side, still = judge(pos); if (still >= high || depth > 8) return still; if (still > low) low = still;
    for (const m of this.order(pos.reach(true), 0, 99)) { if (!(m >> 14) && still + WORTH[Math.abs(pos.at[m >> 7 & 127])] + 200 < low) continue; const old = pos.make(m); if (pos.attacked(pos.king(side), -side)) { pos.undo(old); continue; } let v; try { v = -this.quiet(-high, -low, depth + 1); } finally { pos.undo(old); } if (v >= high) return v; if (v > low) low = v; }
    return low;
  }

  search(depth, low, high, ply) {
    this.tick(); const pos = this.pos, side = pos.side; if (pos.half >= 100) return 0;
    const check = pos.inCheck(); if (check && ply < 12) depth++; if (depth <= 0) return this.quiet(low, high);
    let some = false, best = -MATE;
    for (const m of this.order(pos.reach(), 0, ply)) {
      const quietMove = !pos.at[m >> 7 & 127], old = pos.make(m); let v; if (pos.attacked(pos.king(side), -side)) { pos.undo(old); continue; } some = true;
      try { v = -this.search(depth - 1, -high, -low, ply + 1); } finally { pos.undo(old); }
      if (v > best) best = v; if (v > low) low = v; if (low >= high) { if (quietMove) this.killers[ply] = m; break; }
    }
    return some ? best : check ? -MATE + ply : 0;
  }

  /** Points of every move at this depth, best first */
  root(depth, order, exact) {
    const pos = this.pos, list = []; let low = -MATE - 1;
    for (const m of order) { const old = pos.make(m); let v; try { v = (this.seen.get(pos.key()) || 0) >= 1 ? 0 : -this.search(depth - 1, -MATE - 1, exact ? MATE + 1 : -low, 1); } finally { pos.undo(old); } list.push([m, v]); if (v > low) low = v; }
    return list.sort((a, b) => b[1] - a[1]);
  }
}

// Every level has a time limit, or a position full of queens takes for ever: easy sees one move ahead and is often satisfied with something worse, medium two and seldom, hard thinks for a second
export const LEVELS = { easy: { depth: 1, slack: 170, slip: 0.22 }, medium: { depth: 2, slack: 45, slip: 0 }, hard: { depth: 9, slack: 0, slip: 0, ms: 1000 } };

/** moves: the game so far as texts. Returns the move as { m, points, depth, nodes }, null when the game is over */
export function think(moves, level, { fen, random = Math.random, now = () => performance.now(), ms } = {}) {
  const game = new Game(fen); for (const m of moves) if (!game.play(m)) return null; if (game.end) return null;
  const L = LEVELS[level] || LEVELS.medium, s = new Search(game, now() + (ms ?? L.ms ?? 3000), now); let order = game.pos.moves(), list = order.map((m) => [m, 0]), depth = 0;
  if (L.slip && random() < L.slip && order.length > 1) { const m = order[Math.floor(random() * order.length)]; return { m, points: 0, depth: 0, nodes: 0 }; }
  for (let d = 1; d <= L.depth; d++) { try { list = s.root(d, order, L.slack > 0); depth = d; } catch (e) { if (e !== STOP) throw e; break; } order = list.map((x) => x[0]); if (Math.abs(list[0][1]) > MATE - 100) break; }
  // among moves that are about as good, not always the same one
  const near = list.filter((x) => x[1] >= list[0][1] - L.slack && (L.slack || x[1] === list[0][1] && depth && x === list[0])), pick = list[0][1] > MATE - 100 || !near.length ? list[0] : near[Math.floor(random() * near.length)];
  return { m: pick[0], points: pick[1], depth, nodes: s.nodes };
}
