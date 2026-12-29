// Records and settings.
import { h, t, num, post, state, date } from './util.js';
import { band, page, why, tabs, calm } from './ui.js';
import { sfx, levels, playTune } from './audio.js';

let seq = 0, period = 'day';                              // seq: answers for a page that is gone are dropped
export function leavePages() { seq++; }

export async function records(go) {
  const my = ++seq; band(t('records_line')); tabs('records', go); playTune();
  const rows = h('ol.board.scroll'), foot = h('footer');
  page(h('div.page', h('section.sheet.slip', h('div.segs', ['day', 'week', 'all'].map((p) => h('button', { type: 'button', 'aria-pressed': String(p === period), onclick: () => { sfx.tick(); period = p; records(go); } }, t(`per_${p}`)))), rows, foot)));
  const r = await post('board', { period }); if (my !== seq) return;
  if (!r.ok) return rows.replaceChildren(h('li.empty', why(r.why)));
  const d = r.data; state.best = d.mine;
  rows.replaceChildren(...(d.rows.length ? d.rows.map((x) => h(`li${x.me ? '.me' : ''}`, h('span.pos.num', x.place), h('span.who', h('bdi', x.name),
    h('small.when', date(x.at, period === 'day' ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' }))), h('b.pts.num', num(x.score)))) : [h('li.empty', t('nobody_yet'))]));
  foot.textContent = d.mine ? t('my_place', num(d.mine), num(d.rank)) : t('no_best_yet');
}

let saveTimer = null; const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => post('saveSettings', state.settings), 300); };
export function settings(go) {
  seq++; const s = state.settings; band(t('settings_line')); tabs('settings', go); playTune();
  const slide = (key) => {
    const out = h('output.num', { dir: 'ltr' }, `${s[key]}%`), el = h('input', { type: 'range', min: 0, max: 100, step: 5, value: String(s[key]), 'aria-label': t(`set_${key}`), oninput: () => { s[key] = Number(el.value); out.textContent = `${s[key]}%`; levels(); save(); }, onchange: () => sfx.pick() });
    return h('div.slide', h('span', t(`set_${key}`)), out, el);
  };
  const flip = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(!!s.reducedMotion), 'aria-label': t('set_calm'), onclick: () => { s.reducedMotion = !s.reducedMotion; flip.setAttribute('aria-checked', String(s.reducedMotion)); sfx.tick(); save(); calm(); } }, h('i'));
  page(h('div.page.scroll', h('section.set.slip', slide('volume'), slide('music'), h('div.flip', h('span', t('set_calm'), h('small', t('set_calm_hint'))), flip),
    h('button.btn.small', { type: 'button', onclick: () => { Object.assign(s, state.defaults); save(); levels(); settings(go); } }, t('set_reset')))));
}
