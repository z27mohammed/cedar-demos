// Records and settings.
import { h, t, num, post, state, date, still } from './util.js';
import { ui, band, page, toast, why, tabs, focusFirst, sure } from './ui.js';
import { sfx, levels, playTune } from './audio.js';

let seq = 0, period = 'day';                              // seq: answers for a page that is gone are dropped
export function leavePages() { seq++; }

export async function records(nav) {
  const my = ++seq; band(t('records_line'), nav.close); tabs('records', nav.go); playTune();
  const rows = h('ol.board.scroll'), foot = h('footer');
  page(h('div.page', h('section.sheet.slip', h('header', h('h2', t('tab_records')), h('div.segs', ['day', 'week', 'all'].map((p) => h('button', { type: 'button', 'data-first': p === period, 'aria-pressed': String(p === period), onclick: () => { period = p; records(nav); } }, t(`per_${p}`))))), rows, foot)));
  focusFirst();
  const r = await post('board', { period }); if (my !== seq) return;
  if (!r.ok) return rows.replaceChildren(h('li.empty', why(r.why)));
  const d = r.data, remove = (x) => sure('remove_run', async (b) => {
    b.disabled = true; const q = await post('removeRun', { id: x.id }); if (my !== seq) return;
    toast(q.ok ? t('removed') : why(q.why), q.ok ? 'good' : 'bad'); records(nav);
  });
  rows.classList.toggle('mod', d.admin);
  rows.replaceChildren(...(d.rows.length ? d.rows.map((x) => h(`li${x.me ? '.me' : ''}`, h('span.pos.num', x.place), h('bdi.who', x.name),
    h('span.when', date(x.at, period === 'day' ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' })), h('b.pts.num', num(x.score)), d.admin ? remove(x) : null)) : [h('li.empty', t('nobody_yet'))]));
  foot.textContent = d.mine ? t('my_place', num(d.mine), num(d.rank)) : t('no_best_yet');
}

let saveTimer = null; const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => post('saveSettings', state.settings), 300); };
export function settings(nav) {
  seq++; const s = state.settings; band(t('settings_line'), nav.close); tabs('settings', nav.go); playTune();
  const slide = (key) => {
    const out = h('output.num', { dir: 'ltr' }, `${s[key]}%`), el = h('input', { type: 'range', min: 0, max: 100, step: 5, value: String(s[key]), 'aria-label': t(`set_${key}`), oninput: () => { s[key] = Number(el.value); out.textContent = `${s[key]}%`; levels(); save(); }, onchange: () => sfx.pick() });
    return h('div.line', h('div', t(`set_${key}`)), el, out);
  };
  const flip = (key, label) => {
    const el = h('button.switch', { type: 'button', role: 'switch', 'aria-checked': String(!!s[key]), 'aria-label': t(label), onclick: () => { s[key] = !s[key]; el.setAttribute('aria-checked', String(s[key])); sfx.tick(); save(); ui.box.classList.toggle('calm', still()); } }, h('i'));
    return h('div.line', h('div', t(label), h('small', t(`${label}_hint`))), el);
  };
  page(h('div.page', h('section.set.slip', slide('volume'), slide('music'), flip('shake', 'set_shake'), flip('reducedMotion', 'set_calm'),
    h('div', h('button.btn.small', { type: 'button', onclick: () => { Object.assign(s, state.defaults); save(); levels(); settings(nav); } }, t('set_reset')))))); focusFirst();
}
