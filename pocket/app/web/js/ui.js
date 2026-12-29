// The page around everything: strip under the phone's status bar, top band, tray, tabs, strip under the home bar.
import { h, svg, t, state, still } from './util.js';
import { label } from './label.js';
import { sfx } from './audio.js';

export const icon = (d) => svg(`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`);
export const ui = { box: null, tray: null, deck: null, app: document.getElementById('app') };

export function mount() {
  document.documentElement.lang = state.lang; document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  ui.toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' });
  ui.top = h('header.top'); ui.tray = h('main.tray'); ui.deck = h('nav.deck');
  ui.box = h('div.box', ui.top, ui.tray, ui.deck); calm();
  ui.app.replaceChildren(h('div.strip'), ui.box, h('div.strip'));
}
export const calm = () => ui.box.classList.toggle('calm', still());
/** true while a run fills the screen */
export const full = (on) => ui.box.classList.toggle('full', on);

export function band(sub) { ui.top.replaceChildren(h('div.thumb', svg(label())), h('div.names', h('h1', t('title')), h('div.sub', sub))); }
export function page(...kids) { ui.tray.replaceChildren(ui.toasts, ...kids); return kids[0]; }
export function toast(text, kind) {
  const el = h(`div.toast.${kind}`, text);
  ui.toasts.append(el); while (ui.toasts.children.length > 2) ui.toasts.firstChild.remove();
  if (kind === 'bad') sfx.error(); setTimeout(() => el.remove(), 3600);
}
export const why = (code) => t(state.strings[code] ? code : 'error');
export function tabs(current, go) {
  ui.deck.replaceChildren(...['play', 'records', 'settings'].map((id) => h('button.tab', { type: 'button', 'aria-current': id === current ? 'page' : null, onclick: () => { sfx.tick(); go(id); } }, t(`tab_${id}`))));
}
