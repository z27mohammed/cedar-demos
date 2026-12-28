// The box around everything: top band, tray, deck. Pages fill the tray through page().
import { h, svg, t, state, still } from './util.js';
import { label } from './label.js';
import { sfx } from './audio.js';

const ICON = { close: 'M5 5L19 19M19 5L5 19', pause: 'M8 5V19M16 5V19' };
export const icon = (name) => svg(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[name]}"/></svg>`);
export const ui = { box: null, tray: null, deck: null, app: document.getElementById('app') };

export function mount() {
  ui.app.replaceChildren(); ui.app.hidden = false;
  document.documentElement.lang = state.lang; document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  ui.toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' });
  ui.top = h('header.top'); ui.tray = h('main.tray'); ui.deck = h('nav.deck');
  ui.box = h('div.box', ui.top, ui.tray, ui.deck); ui.box.classList.toggle('calm', still());
  ui.app.append(ui.box);
}
export function unmount() { ui.app.hidden = true; ui.app.replaceChildren(); ui.box = null; }

export function band(sub, onclose) {
  ui.top.replaceChildren(h('div.thumb', svg(label())), h('div.names', h('h1', t('title')), h('div.sub', sub)),
    h('button.icon', { type: 'button', 'aria-label': t('close'), onclick: onclose }, icon('close')));
}
export function page(...kids) { ui.tray.replaceChildren(ui.toasts, ...kids); return kids[0]; }
export function toast(text, kind) {
  if (!ui.box) return; const el = h(`div.toast.${kind}`, text);
  ui.toasts.append(el); while (ui.toasts.children.length > 3) ui.toasts.firstChild.remove();
  if (kind === 'bad') sfx.error(); setTimeout(() => el.remove(), 3600);
}
/** Two clicks for anything that cannot be undone. */
export function sure(label, run) {
  let armed = 0; const b = h('button.btn.stop.small', { type: 'button', onclick: () => {
    if (Date.now() - armed < 3500) return run(b);
    armed = Date.now(); b.textContent = t('sure'); setTimeout(() => { if (b.isConnected) b.textContent = t(label); }, 3500);
  } }, t(label)); return b;
}
export const why = (code) => t(state.strings[code] ? code : 'error');
export function tabs(current, go) {
  ui.deck.replaceChildren(...['play', 'records', 'settings'].map((id) => h('button.tab', { type: 'button', 'aria-current': id === current ? 'page' : null, onclick: () => { sfx.tick(); go(id); } }, t(`tab_${id}`))));
}
export function focusFirst(root = ui.tray) { (root.querySelector('[data-first]') || root.querySelector('button, input'))?.focus({ preventScroll: true }); }
