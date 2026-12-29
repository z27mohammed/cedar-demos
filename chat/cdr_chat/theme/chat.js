// Runs inside the page of FiveM's own chat (chat_theme in fxmanifest.lua). The chat loads this file again whenever any resource
// starts or stops, so every run replaces the one before without a visible change.
// It only adds attributes and changes text that is already text. No HTML is ever built here.
(() => {
  const src = document.currentScript.src, root = document.documentElement, list = document.querySelector('.chat-messages'), input = document.querySelector('.chat-input > .input');
  document.currentScript.remove();
  const res = 'cdr_chat';
  if (!res || !list || !input) return;
  const base = src.slice(0, src.lastIndexOf('/') + 1), app = list.closest('#app'), area = input.querySelector('textarea'), prefix = input.querySelector('.prefix');
  let before = window.cdrChat;
  const again = !!before;
  if (before) before.pause();

  /* ---------- direction ---------- */
  const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/, LTR = /[A-Za-z\u00c0-\u024f\u0370-\u052f]/;
  // "/me hello" and addresses keep their order inside a right-to-left line (invisible isolate characters)
  const COMMAND = /(^|\s)(\/[A-Za-z][\w-]*(?: +[A-Za-z0-9][\w-]*)*|https?:\/\/[^\s\u0590-\u08ff]+)/g;
  // The language with more words wins. Commands with what follows them, addresses and @names say nothing about the language.
  const direction = (text) => {
    let r = 0, l = 0;
    for (const w of text.replace(COMMAND, ' ').split(/\s+/)) if (w[0] !== '@') { if (RTL.test(w)) r++; else if (LTR.test(w)) l++; }
    return r && r >= l ? 'rtl' : 'ltr';
  };
  // Lines of a script (settings, errors) often list English words: there the first letter says it
  const begins = (text) => { const r = text.search(RTL), l = text.search(LTR); return r >= 0 && (l < 0 || r < l) ? 'rtl' : 'ltr'; };
  const isolate = (el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.data.includes('\u2066')) { const t = n.data.replace(COMMAND, '$1\u2066$2\u2069'); if (t !== n.data) n.data = t; }
  };

  /* ---------- colours other scripts send ---------- */
  const rgb = (el) => (getComputedStyle(el).color.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const light = (c) => { const [r, g, b] = c.map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  // Dark blue on a dark look or yellow on paper: moved towards white or black until it can be read
  const readable = (el, dark) => {
    let c = rgb(el);
    if (c.length < 3) return;
    for (let i = 0; i < 12 && (dark ? light(c) < 0.36 : light(c) > 0.12); i++) c = c.map((v) => Math.round(v + ((dark ? 255 : 0) - v) * 0.15));
    el.style.color = `rgb(${c.join(', ')})`;
  };

  /* ---------- every message, before the chat draws it ---------- */
  const clock = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const div = (kind, two) => `<div class="cdr cdr-${kind}">${two ? '<div class="cdr-who">{0}</div><div class="cdr-txt">{1}</div>' : '<div class="cdr-txt">{0}</div>'}</div>`;
  // Lines of the chat, qb-core, qbx_core and ox_lib that have no template of their own. Only their exact words count.
  const known = (m) => {
    const c = Array.isArray(m.color) ? m.color.join() : '', a = m.args[0];
    if (m.args.length === 1) {
      if (/^\^2\* [^]+ (joined\.|left \([^]*\))$/.test(a)) { m.args = [a.slice(4)]; return div('join'); } // sv_chat.lua
      // red to its end (ox_lib). With another colour behind it, red is only the colour of a label
      if (/^\^[18]/.test(a) && !/\^[\d#]|~[a-z]~/.test(a.slice(2).replace(/\^[07]\s*$/, ''))) { m.args = [a.slice(2)]; return div('error'); }
    } else if (m.args.length === 2 && c && !m.mode) { // lines of the chat itself have a mode. A script that passes on names in this very colour could still be fooled
      if (a === 'System' && c === '255,0,0') { delete m.color; return div('error', true); } // qb-core
      const ooc = /^(Proximity )?OOC \| ([^]*)$/.exec(a); // qb-core, qbx_core
      if (ooc) { delete m.color; m.args = [(ooc[1] ? 'Proximity | ' : '') + ooc[2], m.args[1]]; return div('ooc', true); }
    }
    return '';
  };
  // The time goes into the template, so it belongs to this message for good, whatever is drawn again later
  const arrive = (m) => {
    if (Array.isArray(m.color) && m.color.every((v) => v === 255)) delete m.color; // white is only the default of the chat: the look decides
    let body = m.template;
    if (!body) {
      const plain = !m.templateId || m.templateId === 'default', args = Array.isArray(m.args);
      body = (plain && args && typeof m.args[0] === 'string' && known(m)) || '@default';
      if (plain && args && m.args.length === 1) m.templateId = 'defaultAlt'; // the chat itself does this only for messages without a template
    }
    m.template = `<i class="cdr-time" data-t="${clock()}"></i>${body}`;
  };

  let dark = true, fresh = 0;
  const dress = (msg) => {
    const box = msg.querySelector('.cdr'), txt = (box && box.querySelector('.cdr-txt')) || msg;
    const kind = box ? (box.className.match(/cdr-(\w+)/) || [])[1] : 'other'; // other = a script brought its own template
    msg.dataset.kind = kind;
    msg.dir = (kind === 'system' || kind === 'error' ? begins : direction)(txt.textContent);
    if (msg.dir === 'rtl') isolate(txt);
    if (fresh > 0) { fresh--; if (!root.hasAttribute('data-cdr-calm')) msg.classList.add('cdr-in'); }
    if (box) for (const el of box.querySelectorAll('span[style]')) readable(el, dark);
  };
  const dressAll = () => { for (const m of list.querySelectorAll('.msg')) dress(m); };
  const more = () => root.toggleAttribute('data-cdr-more', list.scrollTop > 3);
  const toEnd = () => { list.scrollTop = list.scrollHeight; more(); };
  let due = 0;
  const soon = () => { if (!due) due = requestAnimationFrame(() => { due = 0; toEnd(); }); }; // once per picture, also when 50 lines arrive together

  const seen = new MutationObserver((records) => {
    const todo = new Set(); let added = false;
    for (const r of records) {
      const inside = r.target.closest('.msg');
      if (inside) todo.add(inside);
      else for (const n of r.addedNodes) if (n.classList && n.classList.contains('msg')) { todo.add(n); added = true; }
    }
    if (!todo.size) return;
    for (const m of todo) if (m.isConnected) dress(m);
    fresh = 0;
    if (added) soon();
  });

  /* ---------- the input line ---------- */
  const typing = () => { area.dir = /^\s*\//.test(area.value) ? 'ltr' : direction(area.value); };
  const typed = () => setTimeout(typing, 0); // the arrow keys change the text after this event
  const open = () => { prefix.toggleAttribute('data-cdr-plain', prefix.textContent === '\u27a4'); root.toggleAttribute('data-cdr-open', input.style.display !== 'none'); typing(); };
  const opened = new MutationObserver(open);

  /* ---------- settings ---------- */
  const sheet = (file) => new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.onload = l.onerror = () => ok(l); l.href = base + file; document.head.append(l); });
  const PLACE = /^(top|bottom)-(left|right)$/, SIZE = { small: 0.86, normal: 1, big: 1.24 };
  const ask = async () => {
    for (let i = 0; i < 20 && alive; i++) {
      try { const r = await Promise.race([fetch(`https://${res}/look`, { method: 'POST', body: '{}' }), new Promise((_, no) => setTimeout(no, 1000))]), v = await r.json(); if (v && v.look) return v; } catch { /* the client side is not there yet */ }
      await new Promise((ok) => setTimeout(ok, 250));
    }
    return {};
  };
  const apply = async (first) => {
    const v = await ask();
    if (!alive) return;
    if (first) {
      sheets = await Promise.all([sheet('base.css'), sheet(`looks/${/^[\w-]+$/.test(v.look || '') ? v.look : 'hud'}.css`)]);
      if (!alive) { for (const l of sheets) l.remove(); return; }
      if (before) { before.leave(); before = null; }
    }
    const end = first && !again || list.scrollHeight - list.scrollTop - list.clientHeight < 4; // somebody who reads further up stays there
    root.dataset.cdrPlace = PLACE.test(v.place || '') ? v.place : 'top-left';
    root.toggleAttribute('data-cdr-time', !!v.time);
    root.toggleAttribute('data-cdr-calm', v.motion === false);
    root.style.setProperty('--cdr-size', SIZE[v.size] || 1);
    root.style.setProperty('--cdr-back', Math.min(100, Math.max(0, Number.isFinite(v.background) ? v.background : 80)) / 100);
    app.dataset.cdr = '';
    dark = getComputedStyle(root).getPropertyValue('--cdr-tone').trim() !== 'light';
    dressAll(); open(); if (end) toEnd(); else more();
  };

  let alive = true, sheets = [];
  const heard = (e) => {
    const m = e.data || e.detail;
    if (!m) return;
    if (m.type === 'ON_MESSAGE' && m.message) { fresh++; arrive(m.message); if (m.message.cdr === 'look') apply(false); }
    else if (m.type === 'ON_UPDATE_THEMES' && !(m.themes && m.themes.cdr_chat)) stop();
  };
  const pause = () => { alive = false; cancelAnimationFrame(due); seen.disconnect(); opened.disconnect(); window.removeEventListener('message', heard, true); area.removeEventListener('input', typing); area.removeEventListener('keydown', typed); list.removeEventListener('scroll', more); };
  const leave = () => { for (const l of sheets) l.remove(); if (before) { before.leave(); before = null; } };
  // The script was stopped: the page is as before us. Only lines of a known kind that are already there keep their (now plain) markup
  const stop = () => {
    pause(); leave(); delete window.cdrChat;
    for (const a of ['data-cdr-place', 'data-cdr-time', 'data-cdr-calm', 'data-cdr-open', 'data-cdr-more']) root.removeAttribute(a);
    root.style.removeProperty('--cdr-size'); root.style.removeProperty('--cdr-back');
    app.removeAttribute('data-cdr'); area.removeAttribute('dir'); prefix.removeAttribute('data-cdr-plain');
    for (const m of list.querySelectorAll('.msg')) { m.removeAttribute('dir'); m.removeAttribute('data-kind'); m.classList.remove('cdr-in'); }
  };

  window.cdrChat = { pause, leave };
  window.addEventListener('message', heard, true); // before the listener of the chat
  area.addEventListener('input', typing); area.addEventListener('keydown', typed); list.addEventListener('scroll', more);
  seen.observe(list, { childList: true, subtree: true });
  opened.observe(input, { attributes: true, attributeFilter: ['style'] });
  opened.observe(prefix, { childList: true, characterData: true, subtree: true }); // another mode, also while the line is open
  apply(true);
})();
