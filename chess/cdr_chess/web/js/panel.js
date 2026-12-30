// The travel set: the board on the left, in the lid the two clocks, the score sheet and the buttons. Draws what the desk says.
import { Board, el } from './board.js';
import { Desk } from './desk.js';
import { piece, sheet } from './pieces.js';
import { Position, moveOf } from './rules.js';

const SVG = 'http://www.w3.org/2000/svg', fill = (text, ...v) => { let i = 0; return text.replace(/%s/g, () => String(v[i++])); };
const ICON = { board: 'M4 4H20V20H4Z M4 12H20 M12 4V20 M4.5 4.5H11.5V11.5H4.5Z M12.5 12.5H19.5V19.5H12.5Z', dots: 'M6 6h.01 M12 6h.01 M18 6h.01 M6 12h.01 M12 12h.01 M18 12h.01 M6 18h.01 M12 18h.01 M18 18h.01', sound: 'M4 9.5V14.5H8L13 19V5L8 9.5Z M16.5 9Q18.5 12 16.5 15 M19 6.5Q22.5 12 19 17.5', mute: 'M4 9.5V14.5H8L13 19V5L8 9.5Z M17 9.5L22 14.5 M22 9.5L17 14.5', list: 'M4 20V13H9V20 M9 20V6H15V20 M15 20V10H20V20 M3 20H21', hide: 'M6 6L18 18 M18 6L6 18' };
const svg = (tag, a = {}) => { const e = document.createElementNS(SVG, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
const icon = (name) => { const s = svg('svg', { viewBox: '0 0 24 24', class: 'icon', 'aria-hidden': 'true' }); s.append(svg('path', { d: ICON[name] })); return s; };
const bdi = (name) => { const b = el('bdi', 'who', name); return b; };

/** The face of a mechanical clock. The big hand comes closer to twelve, in the last three minutes it lifts the red flag, at zero the flag falls */
class Dial {
  constructor() {
    const s = this.el = svg('svg', { viewBox: '0 0 100 100', class: 'dial', 'aria-hidden': 'true' }); s.append(svg('circle', { cx: 50, cy: 50, r: 47, class: 'ring' }), svg('circle', { cx: 50, cy: 50, r: 41, class: 'face' }));
    for (let i = 0; i < 60; i += 5) s.append(svg('path', { d: i % 15 ? 'M50 13V18' : 'M50 12V21', class: 'tick', transform: `rotate(${i * 6} 50 50)` }));
    this.flag = svg('path', { d: 'M43.5 11V25L36 18Z', class: 'flag' }); this.hour = svg('path', { d: 'M50 56V30', class: 'hand short' }); this.hand = svg('path', { d: 'M50 58V15', class: 'hand' }); s.append(this.flag, this.hour, this.hand, svg('circle', { cx: 50, cy: 50, r: 3.4, class: 'pin' }));
  }
  show(ms) { const m = (ms ?? 0) / 60000, lift = ms === null || ms <= 0 ? 0 : Math.max(0, 1 - m / 3); this.hand.setAttribute('transform', `rotate(${(-m * 6).toFixed(2)} 50 50)`); this.hour.setAttribute('transform', `rotate(${(-m / 2 - 30).toFixed(2)} 50 50)`); this.flag.setAttribute('transform', `rotate(${(lift * 78).toFixed(1)} 43.5 11)`); }
}

const digits = (ms) => { if (ms < 10000) return (Math.ceil(ms / 100) / 10).toFixed(1); const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), p = (n) => String(n).padStart(2, '0'); return h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };

/** One player: name, rating, what he has taken, his clock */
class Side {
  constructor(t) { this.t = t; const e = this.el = el('section', 'side'), who = el('div', 'person'); this.name = el('h2'); this.about = el('p', 'about'); this.spoils = el('div', 'spoils'); this.time = el('output', 'time'); this.dial = new Dial(); who.append(this.name, this.about, this.spoils); e.append(this.dial.el, who, this.time); this.key = ''; }
  show(desk, up) {
    const p = desk.person(up), t = this.t, s = desk.spoils(p.colour), g = desk.shown, turn = !!g && !desk.over && desk.ticking === p.colour; this.colour = p.colour;
    const key = JSON.stringify([p, s, turn, !!g, desk.practice?.level]); this.el.classList.toggle('turn', turn); if (key === this.key) return; this.key = key;
    const disc = el('span', `disc ${p.colour > 0 ? 'white' : 'black'}`); if (!g) disc.hidden = true; disc.setAttribute('role', 'img'); disc.setAttribute('aria-label', t(p.colour > 0 ? 'white' : 'black'));
    this.name.replaceChildren(disc, p.computer ? el('span', 'who', t('computer')) : p.empty ? el('span', 'who none', t('free')) : p.name ? bdi(p.name) : el('span', 'who', t('you')));
    const about = []; if (p.computer) about.push(t(`level_${p.computer}`)); else if (p.left) about.push(t('has_left')); else if (p.rating) about.push(p.change ? `${p.rating} (${p.change > 0 ? '+' : '−'}${Math.abs(p.change)})` : String(p.rating)); if (p.me && p.name) about.push(t('you'));
    this.about.replaceChildren(...about.map((x) => el('span', '', x))); if (p.me && p.name) this.about.lastChild.className = 'me';
    this.spoils.replaceChildren(...s.taken.map((k, i) => { const m = piece(k, -p.colour); if (i && s.taken[i - 1] !== k) m.classList.add('gap'); return m; })); if (s.lead) this.spoils.append(el('span', 'lead', `+${s.lead}`));
  }
  tick(desk) { const ms = desk.left(this.colour); this.el.classList.toggle('timed', ms !== null); this.dial.show(ms); const text = ms === null ? '' : digits(ms); if (this.time.textContent !== text) this.time.textContent = text; this.el.classList.toggle('hurry', ms !== null && ms < 20000 && !desk.over); }
}

export class Panel {
  /** act: { hide, stand, list, prefs(p), send(what, value) }. desk: Desk */
  constructor(root, { desk, act, sounds }) {
    this.desk = desk; this.act = act; this.sounds = sounds; this.texts = {}; this.t = (k) => this.texts[k] ?? k; this.prefs = { board: 'brick', dots: true, sound: true }; this.listing = null; this.lines = 0; this.clocks = []; this.root = root;
    this.hint = el('p', 'plate hint'); this.note = el('p', 'plate note'); this.note.setAttribute('role', 'status'); this.hint.hidden = this.note.hidden = true; root.append(sheet(), this.hint, this.note);
    document.addEventListener('keydown', (e) => this.#key(e)); // on the document: after a click on a plain part, or when a button with the focus goes away, nothing on the set has the focus
  }

  /** The texts are there: builds everything new */
  setup({ texts, lang, rtl, clocks, think, prefs }) {
    this.texts = texts; this.clocks = clocks; this.think = think; Object.assign(this.prefs, prefs || {}); this.box?.remove(); document.documentElement.lang = lang; this.rtl = rtl; for (const e of [this.hint, this.note]) e.dir = rtl ? 'rtl' : 'ltr'; const t = this.t;
    document.fonts?.load("600 1rem 'cdr chess'", rtl ? 'a\u0634' : 'a').catch(() => {}); // now, not when the board opens for the first time
    const box = this.box = el('main', 'set'); box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', t('title'));
    this.board = new Board({ t, play: (text) => { if (!this.desk.try(text)) this.draw(); } }); const tray = el('div', 'tray'); tray.append(this.board.names, this.board.el);
    const lid = this.lid = el('div', 'lid'); lid.dir = rtl ? 'rtl' : 'ltr'; this.head = el('header'); this.status = el('p', 'status'); this.status.setAttribute('aria-live', 'polite'); this.tools = el('div', 'tools'); this.head.append(this.status, this.tools);
    const tool = (name, label, fn, pressed) => { const b = el('button', 'tool'); b.type = 'button'; b.title = t(label); b.setAttribute('aria-label', t(label)); if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed)); b.append(icon(name)); b.addEventListener('click', () => fn(b)); this.tools.append(b); return b; };
    this.listButton = tool('list', 'list', () => this.list(!this.listing), false);
    tool('board', 'colours', () => { this.set('board', this.prefs.board === 'brick' ? 'slate' : 'brick'); }); tool('dots', 'dots', (b) => { this.set('dots', !this.prefs.dots); b.setAttribute('aria-pressed', String(this.prefs.dots)); }, this.prefs.dots);
    tool(this.prefs.sound ? 'sound' : 'mute', 'sound', (b) => { this.set('sound', !this.prefs.sound); b.setAttribute('aria-pressed', String(this.prefs.sound)); b.replaceChildren(icon(this.prefs.sound ? 'sound' : 'mute')); this.sounds.play('move'); }, this.prefs.sound); this.close = tool('hide', 'hide', () => this.act.hide());
    this.top = new Side(t); this.low = new Side(t); this.paper = el('div', 'paper'); this.slip = el('div', 'slip'); this.body = el('div', 'body'); this.fine = el('p', 'fine'); this.paper.append(this.slip, this.body, this.fine); this.foot = el('footer');
    lid.append(this.head, this.top.el, this.paper, this.low.el, this.foot); box.append(tray, el('div', 'hinge'), lid); this.root.append(box);
    this.sounds.on = this.prefs.sound; this.box.dataset.board = this.prefs.board; this.board.dots = this.prefs.dots; this.keys = {}; this.draw();
  }

  set(k, v) { this.prefs[k] = v; this.act.prefs({ ...this.prefs }); this.sounds.on = this.prefs.sound; this.box.dataset.board = this.prefs.board; this.board.dots = this.prefs.dots; this.draw(); }

  show() { if (!this.box || !this.box.hidden) return; this.box.hidden = false; this.draw(); this.body.scrollTop = this.body.scrollHeight; this.board.el.focus(); this.#beat(); }
  hide() { if (!this.box) return; this.box.hidden = true; this.board.release(); this.listing = null; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); }
  get open() { return !!this.box && !this.box.hidden; }

  #beat() { clearInterval(this.timer); this.timer = setInterval(() => { if (!this.open) { clearInterval(this.timer); return; } this.tick(); }, 100); }
  tick() { this.top.tick(this.desk); this.low.tick(this.desk); this.desk.low(); const a = this.away; if (a) { const s = Math.max(0, Math.ceil(a.until - this.desk.now() / 1000)), text = fill(this.t('away'), a.name, s); if (a.el.textContent !== text) a.el.textContent = text; } }

  // Everything on the lid ----------------------------------------------------------------------------------------------------
  draw() {
    if (!this.box) return; const d = this.desk, g = d.shown, me = d.mine; this.start ||= new Position(); this.board.turn(me < 0 ? -1 : 1);
    this.board.show({ pos: g ? g.pos : this.start, moves: d.myTurn ? g.pos.moves() : [], last: g?.moves.length ? moveOf(g.moves.at(-1)) : null, busy: !!d.practice?.thinking });
    this.top.show(d, true); this.low.show(d, false); const say = this.#status(); this.status.textContent = say; this.status.classList.toggle('long', say.length > 22); this.#slip(); this.#body(); this.#fine(); this.#foot(); this.tick();
  }
  name(colour) { const d = this.desk, a = d.person(true), p = a.colour === colour ? a : d.person(false); return p.computer ? this.t('computer') : p.name || this.t('you'); }

  #status() {
    const d = this.desk, t = this.t, g = d.shown, s = d.server, r = d.result; if (r) return `${t(`end_${r.why}`)}. ${r.winner ? (d.mine ? t(r.winner === d.mine ? 'won' : 'lost') : fill(t('wins'), this.name(r.winner))) : t('draw')}`;
    if (!g) return s && !s.you ? t('watching') : s && s.seats[2 - s.you] ? t('ready') : t('waiting'); const check = g.pos.inCheck() ? `${t('check')}. ` : ''; if (!d.mine) return `${check}${fill(t('turn_of'), this.name(g.pos.side))}`; return check + (g.pos.side === d.mine ? t('your_turn') : d.practice ? t('thinking') : fill(t('turn_of'), this.name(g.pos.side)));
  }

  /** The slip on top of the paper: somebody wants something */
  #slip() {
    const d = this.desk, t = this.t, s = d.server, you = s?.you, g = s?.game, other = you && s.seats[2 - you], put = (key, make) => { if (this.keys.slip === key) return; this.keys.slip = key; this.slip.replaceChildren(...make()); }; this.away = null;
    const gone = g && !g.over ? [1, 2].find((i) => s.seats[i - 1]?.away !== false && s.seats[i - 1]?.away !== undefined) : null;
    if (g && !g.over && g.draw && you && !d.practice) { if (g.draw === you) put(`mydraw`, () => [el('p', '', t('draw_sent'))]); else put('draw', () => [this.#line('draw_offered', other.name), this.#button('accept', () => this.act.send('draw'), 'main'), this.#button('no', () => this.act.send('nodraw'))]); }
    else if (gone) { put(`away${gone}`, () => [el('p')]); this.away = { el: this.slip.firstChild, name: s.seats[gone - 1].name, until: d.got / 1000 + s.seats[gone - 1].away }; }
    else if (you && s.offer && s.offer.seat !== you && other) put(`offer${s.offer.clock}`, () => [this.#line('offered', other.name, this.clock(s.offer.clock)), this.#button('accept', () => d.accept(), 'main'), this.#button('no', () => d.refuse())]);
    else if (you && s.offer) put(`mine${s.offer.clock}`, () => [this.#line('asked', other ? other.name : '', this.clock(s.offer.clock)), this.#button('back', () => d.refuse())]);
    else put('', () => []); this.slip.hidden = !this.slip.childElementCount;
  }
  #line(key, ...v) { const p = el('p'); const parts = this.t(key).split('%s'); parts.forEach((x, i) => { if (x) p.append(x); if (i < parts.length - 1) p.append(bdi(String(v[i]))); }); return p; }
  #button(key, fn, cls = '', text = this.t(key)) { const b = el('button', `key ${cls}`.trim(), text); b.type = 'button'; b.addEventListener('click', () => fn(b)); return b; }
  /** '5 + 3', or the words for no clock */
  clock(i) { const c = this.clocks[i - 1]; return !c ? '' : !c.minutes ? this.t('no_clock') : `${c.minutes} + ${c.seconds}`; }

  #body() {
    const d = this.desk, view = this.listing ? 'list' : d.shown && !d.choosing ? 'sheet' : 'choose'; this.listButton.setAttribute('aria-pressed', String(!!this.listing)); this.paper.dataset.view = view;
    if (view === 'sheet') return this.#sheet(); const s = d.server, other = s?.you && s.seats[2 - s.you], free = s?.you && (!s.game || s.game.over), key = view === 'list' ? `list${this.listing === true ? '' : JSON.stringify(this.listing)}` : `choose${other && !other.left ? other.name : ''}${s?.offer?.seat === s?.you ? s?.offer?.clock : ''}${free}`; if (this.keys.body === key) return; this.keys.body = key; this.lines = 0;
    const held = this.body.contains(document.activeElement); this.body.replaceChildren(...(view === 'list' ? this.#rows() : this.#choices(other && !other.left && free ? other : null, free))); if (held) (this.body.querySelector('button') || this.board.el).focus();
  }

  /** The small print of a game: how long a move may take without a clock, and why it does not count */
  #fine() {
    const d = this.desk, s = d.server, g = s?.game, view = this.paper.dataset.view, out = [], limit = () => out.push(fill(this.t('think'), this.think)); if (view === 'sheet' && g && !d.practice) { if (!g.left && !g.over) limit(); if (!g.rated) out.push(this.t(`unrated_${g.unrated}`)); } else if (view === 'choose' && this.body.querySelector('.clocks') && this.clocks.some((c) => !c.minutes)) limit();
    const text = out.join('. '); if (this.fine.textContent !== text) this.fine.textContent = text; this.fine.hidden = !text;
  }

  #choices(other, free) {
    const t = this.t, d = this.desk, out = []; if (!free) return [el('p', 'quiet', t('watching'))]; const mine = d.server.offer?.seat === d.server.you ? d.server.offer.clock : 0;
    if (other) { const h = el('h3'); h.append(...this.#line('play_with', other.name).childNodes); const row = el('div', 'clocks'); this.clocks.forEach((c, i) => { const b = this.#button('', () => d.offer(i + 1), mine === i + 1 ? 'on' : '', this.clock(i + 1)); b.setAttribute('aria-pressed', String(mine === i + 1)); if (c.minutes) { b.dir = 'ltr'; b.setAttribute('aria-label', fill(t('clock_long'), c.minutes, c.seconds)); } row.append(b); }); out.push(h, row, el('p', 'quiet', t('clock_help'))); }
    else out.push(el('h3', '', t('nobody')), el('p', 'quiet', t('nobody_help')));
    const row = el('div', 'levels'); for (const l of ['easy', 'medium', 'hard']) row.append(this.#button(`level_${l}`, () => { d.start(l); this.board.el.focus(); })); out.push(el('h3', 'second', t('practice')), row, el('p', 'quiet', t('practice_help'))); return out;
  }

  #sheet() {
    const g = this.desk.shown, n = g.sans.length; if (this.keys.body !== g) { this.keys.body = g; this.lines = 0; this.moves = el('ol', 'moves'); this.body.replaceChildren(this.moves); if (!n) this.moves.append(el('li', 'quiet', this.t('no_moves'))); } if (this.lines === n) return; if (!this.lines) this.moves.replaceChildren();
    this.moves.querySelector('.now')?.classList.remove('now');
    for (let i = this.lines; i < n; i++) { if (i % 2 === 0) { const li = el('li'); li.append(el('b', '', `${i / 2 + 1}`)); this.moves.append(li); } const m = g.sans[i], s = el('span', 'san'); s.dir = 'ltr'; if (m.figure) s.append(piece(m.figure, i % 2 ? -1 : 1)); s.append(m.text); if (m.promo) s.append(piece(m.promo, i % 2 ? -1 : 1)); if (m.sign) s.append(m.sign); this.moves.lastChild.append(s); }
    this.lines = n; this.moves.lastChild.lastChild.classList.add('now'); this.body.scrollTop = this.body.scrollHeight;
  }

  #rows() {
    const t = this.t, l = this.listing; if (l === true) return [el('p', 'quiet', t('loading'))]; const rows = Array.isArray(l.rows) ? l.rows : Object.values(l.rows || {}), out = [el('h3', '', t('list'))]; if (!rows.length) return [...out, el('p', 'quiet', t('list_empty'))];
    const table = el('table'), head = el('tr'); for (const k of ['', 'name', 'rating', 'win', 'tie', 'loss']) head.append(el(k ? 'th' : 'td', k, k ? t(`col_${k}`) : '')); table.append(head); const add = (place, r, cls) => { const tr = el('tr', cls); tr.append(el('td', 'place', String(place))); const n = el('td', 'name'); n.append(bdi(r.name)); tr.append(n); for (const k of ['rating', 'wins', 'draws', 'losses']) tr.append(el('td', k, String(r[k]))); table.append(tr); };
    rows.forEach((r, i) => add(i + 1, r, r.me ? 'me' : '')); if (l.own && !rows.some((r) => r.me)) add(l.own.place, l.own, 'me apart'); return [...out, table];
  }
  list(on) { this.listing = on ? true : null; if (on) this.act.list(); this.draw(); }
  rows(l) { if (!this.listing) return; this.listing = l; this.draw(); }

  /** The buttons at the bottom. What can't be taken back asks once more */
  #foot() {
    const d = this.desk, s = d.server, g = s?.game, running = g && !g.over, you = s?.you, b = []; if (d.practice) b.push('end_practice'); else if (running && you) b.push('offer_draw', 'resign'); else if (you && d.game && !d.choosing) b.push(...(s.seats[2 - you] && !s.seats[2 - you].left && !s.offer ? ['again'] : []), 'other'); b.push(you ? 'stand' : 'stop_watching'); const early = running && d.game.moves.length < 2, key = b.join() + early + (running && g.draw === you); if (this.keys.foot === key) return; this.keys.foot = key; const held = this.foot.contains(document.activeElement);
    const DO = { end_practice: () => d.stop(), offer_draw: () => this.act.send('draw'), resign: () => this.act.send('resign'), again: () => d.offer(g.clock), other: () => { d.choosing = true; this.draw(); }, stand: () => this.act.stand(), stop_watching: () => this.act.hide() };
    this.foot.replaceChildren(...b.map((k) => { const ask = running && you && !d.practice && !early && (k === 'resign' || k === 'stand'); const e = this.#button(k, ask ? () => this.#sure(e, DO[k]) : DO[k], k === 'again' ? 'main' : ''); e.dataset.key = k; if (k === 'offer_draw') e.disabled = early || g.draw === you; return e; })); if (held) this.board.el.focus();
  }
  #sure(b, fn) { if (b.dataset.sure) { clearTimeout(b.wait); delete b.dataset.sure; fn(); return; } const text = b.textContent; b.dataset.sure = '1'; b.textContent = this.t('sure'); b.wait = setTimeout(() => { delete b.dataset.sure; b.textContent = text; }, 3000); }

  // Lines at the edge of the screen ------------------------------------------------------------------------------------------
  say(text) { this.note.textContent = text; this.note.hidden = false; clearTimeout(this.gone); this.gone = setTimeout(() => { this.note.hidden = true; }, 4500 + Math.max(0, text.length - 60) * 90); }
  tip(text) { this.hint.textContent = text || ''; this.hint.hidden = !text; }

  #key(e) {
    if (!this.open) return; const f = document.activeElement, lost = !this.box.contains(f) || !f.getClientRects().length;
    if (lost) { if (e.key !== 'Escape') e.preventDefault(); this.board.el.focus(); if (e.key === 'Tab') return; if (e.key !== 'Escape') { this.board.key(e); return; } }
    if (e.key === 'Escape') { e.preventDefault(); if (this.board.escape()) return; if (this.listing) { this.list(false); this.listButton.focus(); return; } this.act.hide(); return; }
    if (e.key !== 'Tab') return; const all = [...this.box.querySelectorAll('button:not(:disabled), .board')].filter((x) => x.getClientRects().length), i = all.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === all.length - 1) { e.preventDefault(); all[e.shiftKey ? all.length - 1 : 0].focus(); }
  }
}
export { Desk };
