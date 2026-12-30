// Our own chess pieces, drawn for this board. Five of them are turned on a lathe: only the right half is written down, the left half is its mirror.
// Half = [x, y] of the top on the middle line, then curves [x1, y1, x2, y2, x, y] and lines [x, y], down to the foot. 100 x 100, the middle is x = 50.
const FOOT = [[70, 80], [70, 80, 79, 82, 80, 90], [80, 93], [50, 93]];
const HALF = {
  p: [[50, 22], [60.5, 22, 67, 29, 67, 37.5], [67, 43, 64.4, 47.6, 60.5, 50.4], [67, 51, 67, 57, 61, 57.5], [57.6, 57.5], [58.4, 67, 62, 74, 70, 80], ...FOOT.slice(1)],
  r: [[50, 19], [57, 19], [57, 26.5], [64.5, 26.5], [64.5, 19], [75, 19], [75, 37], [66.5, 44], [66.5, 44, 65, 66, 70, 74], [70, 80], ...FOOT.slice(1)],
  b: [[50, 9], [53.6, 9, 56, 11.6, 56, 14.8], [56, 17, 54.8, 18.8, 53.4, 19.8], [63, 27, 68, 36, 68, 43.5], [68, 50, 64.5, 54.5, 60.5, 57], [66.5, 58, 66.5, 63.5, 60.5, 64], [57.8, 64], [58.6, 71, 62.5, 76.5, 70, 80], ...FOOT.slice(1)],
  q: [[50, 9.5], [53.8, 9.5, 56, 12.2, 56, 15.2], [56, 18.4, 53.6, 21, 50.8, 21.2], [57.5, 36], [66, 19.5], [69.5, 38.5], [81.5, 25], [73, 58], [73, 58, 66, 59.5, 66, 59.5], [70.5, 61.5, 70, 66.5, 65.5, 67], [63.5, 67], [64, 72, 66, 77, 70, 80], ...FOOT.slice(1)],
  k: [[50, 5.5], [53.8, 5.5], [53.8, 12], [60, 12], [60, 19.2], [53.8, 19.2], [53.8, 27.5], [60, 25.5, 79, 26, 79, 41], [79, 50, 71.5, 56, 67.5, 62], [71.5, 63.5, 71.5, 68.5, 66.5, 69], [64.5, 69], [65, 73, 66.5, 77.5, 70, 80], ...FOOT.slice(1)],
};
const KNIGHT = 'M37 13.5 L45.5 20.5 C64 21.5 78.5 37 77.5 62 C77.2 69 75.5 75 74.5 80 C79 82 80 86 80 90 L80 93 L20 93 L20 90 C20 86 22 82 28.5 80 C28.5 68 36 61.5 44.5 54.5 C40.5 54.8 37 55.8 33.8 59 C31.5 61.4 29.5 63.6 25.8 62.8 L23.4 60.2 L20.4 61 C16.8 58.6 15.8 54.6 17.8 51 C21.8 43.8 27.4 37.4 30.2 28.6 C31.2 23.4 33.4 18 37 13.5 Z';
const KNIGHT_SHADE = 'M45.5 20.5 C64 21.5 78.5 37 77.5 62 C77.2 69 75.5 75 74.5 80 C79 82 80 86 80 90 L80 93 L52 93 L52 80 C66 68 68 40 45.5 20.5 Z';
// The lines inside: collars, the cut of the bishop, the eye and the jaw of the knight
const LINES = {
  p: 'M40 57.5H60 M29 80.5H71', r: 'M33.5 44H66.5 M30 74.5H70 M29 80.5H71', b: 'M39.5 64H60.5 M29 80.5H71 M50 29V46 M42.5 37H57.5', q: 'M27.5 58Q50 65.5 72.5 58 M34.5 67H65.5 M29 80.5H71',
  k: 'M50 31V61 M32.5 62H67.5 M33.5 69H66.5 M29 80.5H71', n: 'M28.5 80.5H74 M38 52C41 51 45.8 49.6 48.8 45 M58 29.5C66 37 70 47 69.5 60',
};
const NAMES = ['', 'p', 'n', 'b', 'r', 'q', 'k'];

const out = (half) => half.map((s, i) => (i ? (s.length === 2 ? `L${s.join(' ')}` : `C${s.join(' ')}`) : `M${s.join(' ')}`)).join('');
function mirror(half) { // from the foot back up on the left side
  const m = (x) => 100 - x, end = (s) => s.slice(-2); let d = '';
  for (let i = half.length - 1; i > 0; i--) { const s = half[i], [x, y] = end(half[i - 1]); d += s.length === 2 ? `L${m(x)} ${y}` : `C${m(s[2])} ${s[3]} ${m(s[0])} ${s[1]} ${m(x)} ${y}`; }
  return d;
}

/** All pieces once, hidden in the page. Every place that shows one points here */
export function sheet(doc = document) {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'pieces'); svg.setAttribute('aria-hidden', 'true');
  for (const k of NAMES.slice(1)) {
    const s = doc.createElementNS('http://www.w3.org/2000/svg', 'symbol'); s.id = `piece-${k}`; s.setAttribute('viewBox', '0 0 100 100');
    const body = k === 'n' ? KNIGHT : `${out(HALF[k])}${mirror(HALF[k])}Z`, shade = k === 'n' ? KNIGHT_SHADE : `${out(HALF[k])}Z`;
    for (const [d, c] of [[body, 'edge'], [body, 'body'], [shade, 'shade'], [LINES[k], 'line'], [body, 'rim']]) { const p = doc.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('class', `p-${c}`); s.append(p); }
    if (k === 'n') for (const [x, y, r] of [[35.4, 33.4, 2.9], [22.6, 54, 1.5]]) { const c = doc.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', r); c.setAttribute('class', 'p-dot'); s.append(c); }
    svg.append(s);
  }
  return svg;
}

/** One piece. kind: 1 to 6, colour: 1 or -1 */
export function piece(kind, colour, doc = document) {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = doc.createElementNS('http://www.w3.org/2000/svg', 'use');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', `piece ${colour > 0 ? 'white' : 'black'}`); svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#piece-${NAMES[kind]}`); svg.append(use); return svg;
}
