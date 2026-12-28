// Keyboard and gamepad become the one button of the game. Menus use the browser's own focus, plus arrow keys and gamepad.
const KEYS = new Set(['Space', 'Enter', 'NumpadEnter']), PAD = [0, 7];     // A or cross, right trigger

export const input = { playing: false, onPause: null, onMenu: null };
const held = new Set();
let padDown = false, tapped = false;             // tapped = pressed and released between two ticks: still counts for one tick

addEventListener('keydown', (e) => {
  if (!input.playing) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); e.stopPropagation(); if (!e.repeat) input.onPause?.(); return; }
  if (!KEYS.has(e.code)) return;
  e.preventDefault(); if (!e.repeat) { held.add(e.code); tapped = true; }
}, true);
addEventListener('keyup', (e) => { held.delete(e.code); });
addEventListener('blur', () => { held.clear(); if (input.playing) input.onPause?.(true); });
// a held Enter or space bar would click a button about 30 times a second: "Click again" would answer itself
addEventListener('keydown', (e) => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); }, true);

const startWas = {};
function pads() {
  let m = 0; const list = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of list) {
    if (!p || !p.connected) continue;
    const down = (i) => p.buttons[i]?.pressed, x = p.axes[0] || 0, y = p.axes[1] || 0;
    if (PAD.some(down)) m |= 16;
    if (down(1)) m |= 32;
    if (down(14) || x < -0.45) m |= 1; if (down(15) || x > 0.45) m |= 2; if (down(12) || y < -0.45) m |= 4; if (down(13) || y > 0.45) m |= 8;
    if (down(9) && !startWas[p.index] && input.playing) input.onPause?.();
    startWas[p.index] = down(9);
  }
  return m;
}
/** The button for the next tick, 0 or 1. */
export function sample() { const b = padDown || tapped || held.size > 0; tapped = false; return b ? 1 : 0; }
export function pollPad() { const d = (pads() & 16) > 0; if (d && !padDown) tapped = true; padDown = d; }
export function clearInput() { held.clear(); tapped = false; }

// Menus with a gamepad: stick or cross moves the focus to the nearest control in that direction, A presses, B goes back.
let menuTimer = null, menuWas = 0, repeat = 0;
export function padMenu(on) {
  clearInterval(menuTimer); menuTimer = null; if (!on) return;
  menuWas = 63;                                  // what is held while the page opens does not count
  menuTimer = setInterval(() => {
    if (input.playing) { menuWas = 63; return; }
    const m = pads(); let edge = m & ~menuWas; if (m && m === menuWas) { if (++repeat > 14 && repeat % 5 === 0) edge = m & 15; } else repeat = 0;
    menuWas = m; if (!edge) return;
    if (edge & 16) document.activeElement?.click?.(); else if (edge & 32) input.onMenu?.(); else moveFocus(edge & 1 ? [-1, 0] : edge & 2 ? [1, 0] : edge & 4 ? [0, -1] : [0, 1]);
  }, 33);
}
function moveFocus([dx, dy]) {
  const all = [...document.querySelectorAll('#app button, #app input')].filter((e) => !e.disabled && e.offsetParent);
  const cur = document.activeElement, r = cur && cur !== document.body && cur.getBoundingClientRect(); if (!r) { all[0]?.focus(); return; }
  if (dx && cur.type === 'range') { dx * (document.documentElement.dir === 'rtl' ? -1 : 1) > 0 ? cur.stepUp() : cur.stepDown(); cur.dispatchEvent(new Event('input')); return; }
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bd = 1e9;
  for (const e of all) {
    if (e === cur) continue;
    const q = e.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx);
    if (along < 4) continue; const d = along + off * 2.5; if (d < bd) { bd = d; best = e; }
  }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); }
}
addEventListener('keydown', (e) => {
  if (input.playing || e.defaultPrevented) return;
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (dir && !(document.activeElement?.type === 'range' && dir[0])) { e.preventDefault(); moveFocus(dir); }
});
