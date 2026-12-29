// A tap on the picture or the space bar becomes the one button of the game. The mouse and the keys belong to the phone:
// nothing here takes the focus or swallows a key the phone needs, Escape least of all.
const KEYS = new Set(['Space', 'Enter', 'NumpadEnter']);

export const input = { playing: false, onAway: null };
const held = new Set();
let tapped = false;                              // pressed and released between two ticks: still counts for one tick

/** el = the picture. A press counts from the first touch, not from the release. */
export function tapArea(el) {
  el.addEventListener('pointerdown', (e) => { if (!input.playing || e.button) return; held.add('tap'); tapped = true; });
}
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => held.delete('tap'));
addEventListener('keydown', (e) => {
  if (!KEYS.has(e.code)) return;
  if (input.playing) { e.preventDefault(); if (!e.repeat) { held.add(e.code); tapped = true; } }
  else if (e.repeat) e.preventDefault();         // a held key would click a button about 30 times a second
}, true);
addEventListener('keyup', (e) => { held.delete(e.code); });
addEventListener('blur', () => { held.clear(); if (input.playing) input.onAway?.(); });      // the phone shows something else, a call for example

/** The button for the next tick, 0 or 1. */
export function sample() { const b = tapped || held.size > 0; tapped = false; return b ? 1 : 0; }
export function clearInput() { held.clear(); tapped = false; }
