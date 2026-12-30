import { think } from './engine.js';
import { textOf } from './rules.js';

self.onmessage = ({ data: { id, moves, level } }) => { const r = think(moves, level); self.postMessage({ id, move: r ? textOf(r.m) : null }); };
