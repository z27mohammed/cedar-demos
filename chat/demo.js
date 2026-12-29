// Our own small stand-in for FiveM's chat page and for the server, only for this demo. The look itself is the real theme/ folder of the script.
(() => {
  const $ = (s) => document.querySelector(s), list = $('.chat-messages'), input = $('.chat-input > .input'), area = $('textarea'), wrap = $('.suggestions-wrap'), ul = $('.suggestions');
  const DEFAULTS = { size: 'normal', place: 'top-left', background: 80, time: false, motion: true }, state = { look: 'hud', ...DEFAULTS }, LANGS = { it: 1, ar: 1, de: 1, fr: 1, es: 1, 'pt-br': 1, tr: 1, pl: 1, nl: 1 };
  let T = {}, commands = [], history = [], at = -1, me = 'You', last = 0;

  /* ---------- the page: messages, input line, suggestions ---------- */
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  // Colour codes become spans. Text is only ever set as text.
  const colours = (box, text) => { let cls = ''; for (const part of String(text).split(/(\^[0-9])/)) if (/^\^[0-9]$/.test(part)) cls = `color-${part[1]}`; else if (part) box.append(cls ? el('span', cls, part) : document.createTextNode(part)); };
  const show = (kind, who, text, time) => { const m = el('div', 'msg'), box = el('div', `cdr cdr-${kind}`), w = el('div', 'cdr-who'), t = el('div', 'cdr-txt'); colours(w, who); colours(t, text); if (kind === 'do') box.append(t, w); else if (/^(me|ooc|chat)$/.test(kind)) box.append(w, t); else box.append(t); const outer = el('span'), t0 = el('i', 'cdr-time'); if (time) t0.dataset.t = time; outer.append(t0, box); m.append(outer); list.append(m); while (list.children.length > 200) list.firstChild.remove(); };
  const send = (message) => window.postMessage(message, '*');
  const say = (kind, who, text, extra) => send({ type: 'ON_MESSAGE', message: { template: ' ', kind, who, text, ...extra } });
  window.addEventListener('message', (e) => { if (e.source === window && e.data && e.data.type === 'ON_MESSAGE') show(e.data.message.kind, e.data.message.who, e.data.message.text, (/data-t="([\d:]+)"/.exec(e.data.message.template) || [])[1]); });
  const suggest = () => {
    const words = area.value.split(' '), hits = area.value ? commands.filter((c) => (words.length > 1 ? c.name === words[0] : c.name.startsWith(area.value))).slice(0, 5) : [];
    ul.replaceChildren(...hits.map((c) => { const li = el('li', 'suggestion'), p = el('p'), on = Math.min(words.length - 1, c.params.length) - 1; p.append(el('span', on >= 0 ? 'disabled' : '', c.name)); c.params.forEach((x, i) => p.append(el('span', `param${i === on ? '' : ' disabled'}`, `[${x.name}]`))); li.append(p, el('small', 'help', on >= 0 ? c.params[on].help : c.help)); return li; })); wrap.style.display = hits.length ? '' : 'none';
  };
  const grow = () => { area.style.height = '5px'; area.style.height = `${area.scrollHeight}px`; };
  const open = (text = '') => { input.style.display = ''; area.value = text; area.focus(); area.dispatchEvent(new Event('input')); };
  const close = () => { input.style.display = 'none'; area.value = ''; area.blur(); suggest(); };
  area.addEventListener('input', () => { suggest(); grow(); });
  area.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== area && !area.value) close(); }, 150));
  area.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); const t = area.value; close(); if (t.trim()) { history.unshift(t); at = -1; run(t); } }
    else if (e.key === 'Escape') close();
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); at = Math.max(-1, Math.min(history.length - 1, at + (e.key === 'ArrowUp' ? 1 : -1))); area.value = history[at] || ''; suggest(); grow(); }
    else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); list.scrollTop += e.key === 'PageUp' ? -100 : 100; }
  });
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyT' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) { e.preventDefault(); open(); } });
  $('#write').addEventListener('click', () => open());

  /* ---------- the server: the rules of server/main.lua and client/main.lua, shortened ---------- */
  const clean = (s) => s.replace(/[\u0000-\u001f\u007f-\u009f\u2800]/g, ' ').replace(/[\u00ad\u034f\u061c\u115f\u1160\u180b-\u180f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u3164\ufeff\uffa0]/g, '').replace(/\^+#[0-9a-f]{0,6}/gi, '').replace(/\^+[\d*_~=/r]/g, '').replace(/~[a-z]~/g, '').replace(/\s+/g, ' ').trim();
  const f = (s, x) => s.replace('%s', x), ORDER = ['size', 'place', 'background', 'time', 'motion'], word = (v) => (v === true ? 'on' : v === false ? 'off' : String(v)), POSSIBLE = { size: 'small, normal, big', place: 'top, bottom, left, right', background: '0-100', time: 'on, off', motion: 'on, off' };
  const chatlook = (args) => {
    const [key, ...rest] = args, v = rest.join(' '); let good;
    if (!key) { say('system', '', f(T.look_now, ORDER.map((k) => `${k} ${word(state[k])}`).join(', '))); return say('system', '', f(T.look_example, '/chatlook size big')); }
    if (key === 'reset') { Object.assign(state, DEFAULTS); return say('system', '', T.look_reset, { cdr: 'look' }); }
    if (!POSSIBLE[key]) return say('error', '', f(T.look_wrong, 'size, place, background, time, motion, reset'));
    if (key === 'size' && /^(small|normal|big)$/.test(v)) good = v;
    if (key === 'background' && /^\d+%?$/.test(v) && parseInt(v, 10) <= 100) good = parseInt(v, 10);
    if (/^(time|motion)$/.test(key) && /^(on|off)$/.test(v)) good = v === 'on';
    if (key === 'place' && v && v.split(/[\s-]+/).every((w) => /^(top|bottom|left|right)$/.test(w))) { let [a, b] = state.place.split('-'); for (const w of v.split(/[\s-]+/)) if (/top|bottom/.test(w)) a = w; else b = w; good = `${a}-${b}`; }
    if (good === undefined) return say('error', '', f(T.look_wrong, POSSIBLE[key]));
    state[key] = good; say('system', '', f(T.look_saved, `${key} ${word(good)}`), { cdr: 'look' });
  };
  const run = (line) => {
    const m = /^\/(\S+)\s*([^]*)$/.exec(line); if (!m) return say('chat', me, line);
    const kind = m[1].toLowerCase(); if (kind === 'chatlook') return chatlook(m[2].toLowerCase().split(/\s+/).filter(Boolean)); if (!/^(me|do|ooc|announce)$/.test(kind)) return;
    const text = clean(m[2]); if (!text) return say('error', '', T.err_empty); if ([...text].length > 200) return say('error', '', f(T.err_long, 200)); if (Date.now() - last < 1000) return say('error', '', T.err_slow); last = Date.now(); say(kind, me, text);
  };

  /* ---------- the theme, loaded the way the chat does it ---------- */
  const real = window.fetch.bind(window); window.fetch = (u, o) => (u === 'https://cdr_chat/look' ? Promise.resolve(new Response(JSON.stringify(state))) : real(u, o));
  const theme = () => { const s = document.createElement('script'); s.src = 'cdr_chat/theme/chat.js'; document.head.append(s); };
  const texts = Object.fromEntries(['en', ...Object.keys(LANGS)].map((l) => [l, real(`cdr_chat/locales/${l}.json`).then((r) => r.json())])); // all at the start: 9 KB, and switching is instant
  const language = async (l) => { T = await texts[LANGS[l] ? l : 'en']; commands = [...['me', 'do', 'ooc', 'announce'].map((k) => ({ name: `/${k}`, help: T[`${k}_help`], params: [{ name: T.text, help: f(T.text_help, 200) }] })), { name: '/chatlook', help: T.look_help, params: [{ name: T.setting, help: 'size, place, background, time, motion, reset' }, { name: T.value, help: 'small normal big / top bottom left right / 0-100 / on off' }] }]; suggest(); };
  $('#looks').addEventListener('change', (e) => { state.look = e.target.value; theme(); });
  $('#scenes').addEventListener('change', (e) => { $('.scene').src = `${e.target.value}.svg`; });
  $('#lang').addEventListener('change', async (e) => { await language(e.target.value); if (e.target.value === 'ar') say('chat', 'يوسف', 'أهلًا بك. اكتب /me wave وسأراك من الرصيف.'); });

  /* ---------- a short scene ---------- */
  const SCENE = [['join', '', 'Mara Voss joined.'], ['chat', 'Dario Conti', 'anyone near the pier? my truck is stuck in the sand again'], ['me', 'Mara Voss', 'puts the crate down and wipes her hands'], ['do', 'Mara Voss', 'The crate smells of fish and engine oil.'], ['chat', 'Yusuf', 'قادم إليك، خمس دقائق فقط'], ['ooc', 'Dario', 'back in 5, phone'], ['announce', '', 'Storm at 21:00. Bring your boats into the harbour.'], ['system', '', 'Press T or the button below and write something. Try /me waves.']];
  const q = new URLSearchParams(location.search), pick = (id, v) => { const i = $(`#${id} input[value="${CSS.escape(v || '')}"]`); if (i) { i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); } };
  if (/^(hud|captions|notepad)$/.test(q.get('look') || '')) { state.look = q.get('look'); $(`#looks input[value="${state.look}"]`).checked = true; }
  language('en').then(() => { theme(); pick('scenes', q.get('scene')); if (LANGS[q.get('lang')]) { $('#lang').value = q.get('lang'); $('#lang').dispatchEvent(new Event('change')); } let i = 0; const step = () => { say(...SCENE[i++]); if (i < SCENE.length) setTimeout(step, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 900); }; setTimeout(step, 300); });
})();
