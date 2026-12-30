// The front of the box. Texts from other people (stations, hosts) only ever become text, never markup.

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, set = {}, ...inside) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(set)) if (k === 'on') for (const [n, f] of Object.entries(v)) e.addEventListener(n, f); else if (k in e && !/^(list|form)$/.test(k)) e[k] = v; else e.setAttribute(k, v);
  e.append(...inside); return e;
};
const svg = (tag, set = {}, ...inside) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, v); e.append(...inside); return e; };
const show = (e, yes) => { if (e.hidden === yes) e.hidden = !yes; };

/** Colours of the eight tapes: shell, and the stripe on its label */
export const SHELL = { porch: ['#b8451f', '#f0a13a'], corner: ['#1d4f91', '#ff7a2f'], patio: ['#9c1f33', '#ffc23d'], rain: ['#54646e', '#9fc3cf'], snow: ['#14694c', '#e23b3b'], harbour: ['#0d6e6a', '#f2d13c'], drive: ['#2a2350', '#ff4f9a'], block: ['#c0286f', '#39c6d6'] };

/** A compact cassette as seen through a window. The two packs of tape grow and shrink as the song runs. */
function cassette(big) {
  const hub = (x) => svg('g', { class: 'reel', style: `transform-origin:${x}px 62px` }, svg('circle', { cx: x, cy: 62, r: 13, class: 'hub' }), ...[0, 60, 120, 180, 240, 300].map((a) => svg('rect', { x: x - 1.6, y: 50.5, width: 3.2, height: 5.6, class: 'tooth', transform: `rotate(${a} ${x} 62)` })));
  const packs = [62, 138].map((x) => svg('circle', { cx: x, cy: 62, r: 22, class: 'pack' }));
  const screws = [[8, 8], [192, 8], [8, 116], [192, 116]].map(([x, y]) => svg('circle', { cx: x, cy: y, r: 2.4, class: 'screw' }));
  const s = svg('svg', { viewBox: '0 0 200 124', class: 'cassette', 'aria-hidden': 'true' }, svg('rect', { x: 0.5, y: 0.5, width: 199, height: 123, rx: 7, class: 'shell' }), ...screws, svg('path', { d: 'M42 123.5l6-20h104l6 20z', class: 'foot' }), svg('rect', { x: 14, y: 9, width: 172, height: 84, rx: 4, class: 'label' }), svg('rect', { x: 14, y: 36, width: 172, height: 57, rx: 0, class: 'stripe' }), svg('rect', { x: 36, y: 44, width: 128, height: 36, rx: 18, class: 'gap' }));
  if (big) { const clip = svg('clipPath', { id: 'gap' }, svg('rect', { x: 36, y: 44, width: 128, height: 36, rx: 18 })), g = svg('g', { 'clip-path': 'url(#gap)' }, ...packs); s.append(clip, g); }
  s.append(hub(62), hub(138)); s.packs = packs; return s;
}
const paint = (e, tape) => { const [a, b] = SHELL[tape] || ['#33373d', '#c8ccd0']; e.style.setProperty('--shell', a); e.style.setProperty('--stripe', b); };
const ICON = { play: 'M8 5v14l12-7z', stop: 'M6 6h12v12H6z', next: 'M4 5v14l8.5-7zM12.5 5v14l8.5-7zM21 5h0v14' };
const icon = (n) => svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }, svg('path', { d: ICON[n] }));

export class Panel {
  /** act(what, value), close(), where(source) -> { index, second } or null, state(id) -> '' | wait | play | silent | lost */
  constructor(root, game) {
    Object.assign(this, { root, game, t: {}, tapes: [], s: null, mode: 'tape', timer: null, notes: 0 });
    this.live = el('div', { className: 'lines' }, this.hintLine = el('p', { className: 'dymo hint', hidden: true }), this.noteLine = el('p', { className: 'dymo note', hidden: true, role: 'status' }));
    root.append(this.live); document.addEventListener('keydown', (e) => { if (this.panel && !this.panel.hidden) this.keys(e); }); // the whole page: after a click on plain plastic nothing has the focus
  }

  /** Texts, tapes and what this server allows. Comes once, when the page has loaded */
  setup({ texts, lang, rtl, tapes, links, hosts, maxLength }) {
    this.t = texts; this.tapes = Array.isArray(tapes) ? tapes : []; this.links = !!links; this.hosts = Array.isArray(hosts) ? hosts : [];
    const r = document.documentElement; r.lang = lang; r.dir = rtl ? 'rtl' : 'ltr';
    this.panel?.remove(); this.build(maxLength || 300);
  }

  build(maxLength) {
    const t = this.t, act = (w, v) => { this.flush(); this.game.act(w, v); };
    const key = (name, text, press, more = '') => el('button', { className: `key ${more}`, type: 'button', title: text, 'aria-label': text, on: { click: press } }, icon(name), el('span', { textContent: text }));
    const small = (text, press, more = '') => el('button', { className: `rubber ${more}`, type: 'button', textContent: text, on: { click: press } });

    this.play = key('play', t.play, () => this.start(), 'red'); this.stop = key('stop', t.stop, () => act('stop')); this.next = key('next', t.next, () => { this.spool(); act('next'); });
    this.modes = ['tape', 'station', 'link'].map((m) => el('button', { className: 'mode', type: 'button', role: 'tab', id: `tab-${m}`, 'aria-controls': 'shelf', textContent: { tape: t.tape, station: t.radio, link: t.link }[m], on: { click: () => this.turn(m) } }));
    this.lcd = el('div', { className: 'lcd', role: 'status' }, this.what = el('b', { dir: 'auto' }), this.how = el('span'));
    this.big = cassette(true); this.title = el('div', { className: 'pen', dir: 'auto' });
    this.window = el('div', { className: 'window' }, el('div', { className: 'deck' }, this.big, this.title), this.dial = el('div', { className: 'dial', dir: 'ltr' }, el('div', { className: 'scale' }, ...[88, 92, 96, 100, 104, 108].map((n) => el('i', { textContent: n }))), this.needle = el('div', { className: 'needle' })), el('div', { className: 'glass' }));
    this.level = el('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': t.volume, on: { input: () => this.fader(), change: () => this.fader() } }); this.percent = el('output');
    this.who = [['owner', t.who_me], ['near', t.who_all]].map(([v, text]) => el('button', { type: 'button', role: 'radio', textContent: text, value: v, on: { click: () => act('access', v) } }));
    this.carry = small(t.carry, () => act('carry')); this.down = small(t.down, () => act('down')); this.pack = small(t.pack, () => act('pack'));

    const speaker = () => el('div', { className: 'speaker', 'aria-hidden': 'true' }, el('div', { className: 'cone' }), el('div', { className: 'grille' }));
    const box = el('div', { className: 'box' }, el('div', { className: 'handle', 'aria-hidden': 'true' }), el('div', { className: 'body' },
      el('div', { className: 'side' }, speaker(), el('label', { className: 'fader' }, el('span', {}, el('span', { textContent: t.volume }), this.percent), this.level)),
      el('div', { className: 'middle' }, el('div', { className: 'top' }, this.lcd, el('div', { className: 'modes', role: 'tablist', 'aria-label': t.title }, ...this.modes)), this.window, el('div', { className: 'keys', dir: 'ltr' }, this.play, this.stop, this.next)),
      el('div', { className: 'side' }, speaker(), el('div', { className: 'who' }, el('span', { id: 'who', textContent: t.who }), el('div', { role: 'radiogroup', 'aria-labelledby': 'who' }, ...this.who)))));

    this.cards = this.tapes.map(({ id, name }, i) => { const b = el('button', { className: 'card tape', type: 'button', 'aria-label': `${name}. ${t[`mood_${id}`] || ''}`, on: { click: () => this.put('tape', id) } }, cassette(false), el('span', { className: 'pen', textContent: name }), el('small', { textContent: t[`mood_${id}`] || '' }), el('kbd', { textContent: i + 1 })); b.kind = 'tape'; b.what = id; paint(b, id); return b; });
    this.field = el('input', { type: 'url', maxLength, placeholder: 'https://', dir: 'ltr', spellcheck: false, autocomplete: 'off', id: 'address' });
    this.shelves = {
      tape: el('div', { className: 'cards' }, ...this.cards), station: el('div', { className: 'cards stations' }),
      link: el('form', { className: 'link', on: { submit: (e) => { e.preventDefault(); const v = this.field.value.trim(); if (v) this.put('link', v); } } }, el('label', { htmlFor: 'address', textContent: t.link_label }), el('div', {}, this.field, el('button', { className: 'rubber', textContent: t.play })), el('p', {}, el('span', { textContent: t.link_hosts }), ' ', el('bdi', { textContent: this.hosts.join(', ') })), el('p', { textContent: t.link_ip })),
    };
    this.panel = el('section', { className: 'panel', hidden: true, role: 'dialog', 'aria-modal': 'true', 'aria-label': t.title }, box, el('div', { className: 'shelf', id: 'shelf', role: 'tabpanel' }, ...Object.values(this.shelves)), el('footer', {}, el('p', { textContent: t.keys_help }), this.carry, this.down, this.pack, small(t.close, () => this.game.close(), 'close')));
    this.root.append(this.panel);
  }

  // What the game says ------------------------------------------------------------------------------------------------------
  open({ state, rights, stations }) {
    this.may = rights || {}; const list = Array.isArray(stations) ? stations : [];
    this.stations = list.map((name, i) => { const b = el('button', { className: 'card station', type: 'button', on: { click: () => this.put('station', i + 1) } }, el('span', { textContent: name, dir: 'auto' })); b.kind = 'station'; b.what = i + 1; return b; });
    this.shelves.station.replaceChildren(...(list.length ? this.stations : [el('p', { textContent: this.t.no_stations })]));
    this.last = this.want = null; this.mode = state.source?.kind || 'tape'; this.s = null; show(this.panel, true); this.state(state);
    show(this.modes[2], this.links); this.turn(this.mode);
    this.timer ??= setInterval(() => this.status(), 500); this.focus();
  }
  close() { if (!this.panel || this.panel.hidden) return; this.flush(); show(this.panel, false); clearInterval(this.timer); this.timer = null; this.s = null; }

  state(s) {
    if (!this.panel || this.panel.hidden || this.s && s.id !== this.s.id) return;
    const before = this.s; this.s = s; const { own, use, staff, pack } = this.may;
    if (s.source) this.last = { kind: s.source.kind, what: s.source.kind === 'tape' ? s.source.tape : s.source.kind === 'station' ? s.source.station : null };
    if (s.source && before?.source?.turn !== s.source.turn && before) { this.mode = s.source.kind; this.turn(this.mode); }
    if (this.want && this.want.v === s.volume) this.want = null; if (!this.moving && !this.want) this.shows(s.volume);
    for (const b of this.who) { b.setAttribute('aria-checked', String(b.value === s.access)); b.disabled = !own; }
    for (const e of [this.play, this.next, this.level, ...this.cards, ...this.stations, this.field, this.field.nextSibling]) e.disabled = !use; const k = s.source?.kind; if (!k || k === 'link' || k === 'station' && this.stations.length < 2) this.next.disabled = true; this.stop.disabled = !(use || staff);
    show(this.carry, !!own && !s.held); show(this.down, !!own && !!s.held); show(this.pack, !!pack);
    this.panel.classList.toggle('on', !!s.source); this.stop.classList.toggle('in', !s.source); this.play.classList.toggle('in', !!s.source);
    for (const c of [...this.cards, ...this.stations]) c.setAttribute('aria-pressed', String(!!s.source && s.source.kind === c.kind && (c.kind === 'tape' ? s.source.tape : s.source.station) === c.what));
    this.status(); this.keep();
  }

  /** The display and the reels */
  status() {
    const s = this.s; if (!s || !this.panel || this.panel.hidden) return; const w = this.want;
    if (w && Date.now() - w.at > 1200) if (w.tries < 4) this.tell(w.v, w.tries + 1); else { this.want = null; this.shows(s.volume); } // the server had too much to do and did not answer
    const t = this.t, src = s.source, tell = (a, b) => { if (this.what.textContent !== a) this.what.textContent = a; if (this.how.textContent !== b) this.how.textContent = b; };
    const shown = this.mode === 'tape' ? src?.kind === 'tape' ? src.tape : this.last?.kind === 'tape' ? this.last.what : this.tapes[0]?.id : null;
    paint(this.window, shown); this.title.textContent = shown ? this.tapes.find((x) => x.id === shown)?.name || src?.name || '' : src?.kind === 'link' ? src.name : '';
    if (this.stations.length) this.needle.style.left = `${6 + 88 * ((src?.kind === 'station' ? src.station : this.last?.kind === 'station' ? this.last.what : 1) - 0.5) / this.stations.length}%`;
    let ok = !!src; if (!src) tell(t.stopped, '');
    else if (src.kind === 'tape') { const w = this.game.where(src); tell(src.name, w ? t.song.replace('%s', w.index + 1) : ''); const p = w ? Math.min(1, w.second / 110) : 0; this.big.packs[0].setAttribute('r', 34 - 15 * p); this.big.packs[1].setAttribute('r', 19 + 15 * p); }
    else { const st = this.game.state(s.id); ok = st === 'play'; tell(src.name, { wait: t.connecting, silent: t.no_answer, lost: t.lost }[st] || ''); }
    this.panel.classList.toggle('turning', ok); this.lcd.classList.toggle('alarm', !!src && /silent|lost/.test(this.game.state(s.id)));
  }

  hint(text) { this.hintLine.textContent = text; show(this.hintLine, !!text); }
  note(text) { this.noteLine.textContent = text; show(this.noteLine, true); const n = ++this.notes; setTimeout(() => { if (n === this.notes) show(this.noteLine, false); }, 4500); }

  // What the player does ----------------------------------------------------------------------------------------------------
  turn(mode) {
    this.mode = mode; for (const m of this.modes) { const on = m.id === `tab-${mode}`; m.setAttribute('aria-selected', String(on)); if (on) this.panel.querySelector('.shelf').setAttribute('aria-labelledby', m.id); }
    for (const [k, e] of Object.entries(this.shelves)) show(e, k === mode); this.window.dataset.mode = mode; this.status();
  }
  put(kind, what) { this.last = { kind, what }; this.game.act('play', { kind, what }); }
  /** The big red key: what is chosen, or what ran last, or the first on the shelf */
  start() {
    if (this.mode === 'link') { if (this.field.value.trim()) return this.put('link', this.field.value.trim()); return this.field.focus(); }
    const list = this.mode === 'tape' ? this.cards : this.stations, c = list.find((x) => x === document.activeElement) || list.find((x) => this.last?.kind === this.mode && this.last.what === x.what) || list[0]; if (c) this.put(c.kind, c.what);
  }
  spool() { this.panel.classList.add('winding'); setTimeout(() => this.panel.classList.remove('winding'), 700); }
  fader() { const v = Number(this.level.value); this.percent.textContent = v; clearTimeout(this.moving); this.moving = setTimeout(() => this.flush(), 300); } // slower than the four a second the server takes
  /** The last value goes out now, before another button or the end */
  flush() { if (!this.moving) return; clearTimeout(this.moving); this.moving = null; this.tell(Number(this.level.value)); }
  tell(v, tries = 0) { this.want = { v, tries, at: Date.now() }; this.game.act('volume', v); }
  shows(v) { this.level.value = v; this.percent.textContent = v; }
  current() { const list = this.mode === 'tape' ? this.cards : this.mode === 'station' ? this.stations : []; return list.find((c) => c.getAttribute('aria-pressed') === 'true') || list.find((c) => !c.disabled); }
  usable() { return [...this.panel.querySelectorAll('button, input')].filter((x) => !x.disabled && x.getClientRects().length); }
  focus() { const all = this.usable(); (this.current() || [this.play, this.stop].find((x) => all.includes(x)) || all[0])?.focus({ preventScroll: true }); }
  /** What had the focus was hidden or switched off: on to a place that makes sense */
  keep() { const a = document.activeElement; if (a === document.body || this.panel.contains(a) && (a.disabled || !a.getClientRects().length)) this.focus(); }

  keys(e) {
    if (e.key === 'Escape') { e.preventDefault(); this.game.close(); return; }
    if (e.key === 'Tab') { // stays inside
      const all = this.usable(), i = all.indexOf(document.activeElement);
      if (i < 0 || (e.shiftKey ? i === 0 : i === all.length - 1)) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0]?.focus(); } return;
    }
    if (e.target === this.field || e.ctrlKey || e.altKey || e.metaKey) return;
    const list = this.mode === 'tape' ? this.cards : this.stations, i = list.indexOf(document.activeElement);
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target !== this.level && list.length && this.mode !== 'link') { e.preventDefault(); const d = (e.key === 'ArrowRight') === (getComputedStyle(this.panel).direction !== 'rtl') ? 1 : -1; list[(i < 0 ? 0 : i + d + list.length) % list.length].focus(); return; }
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !this.level.disabled) { e.preventDefault(); this.level.value = Number(this.level.value) + (e.key === 'ArrowUp' ? 5 : -5); this.fader(); return; }
    if (e.repeat) return; // by their place on the keyboard, so that every layout works
    if (e.code === 'KeyN' && !this.next.disabled) this.next.click(); else if (e.code === 'KeyS') (this.s?.source ? this.stop : this.play).click();
    else if (/^(Digit|Numpad)[1-8]$/.test(e.code) && this.mode !== 'link') { const c = list[Number(e.code.slice(-1)) - 1]; c?.focus(); c?.click(); } // the choice moves along, so that S plays it again
  }
}
