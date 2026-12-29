// Small helpers. Player data only ever reaches the page through textContent (h) or canvas text, never as HTML.
export const state = { lang: 'en', strings: {}, defaults: {}, settings: { volume: 60, music: 50, reducedMotion: false }, best: 0 };

export async function post(name, data = {}) {
  try {                                    // both phones write the name of our script into the page; its address is https://cfx-nui-<name>/
    const r = await fetch(`https://${globalThis.resourceName || location.hostname.replace(/^cfx-nui-/, '')}/${name}`, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(data) });
    return await r.json();
  } catch { return { ok: false, why: 'error' }; }
}

export function words({ lang, strings }) { state.lang = lang; state.strings = strings || {}; }
export function t(key, ...args) {
  let i = 0;
  return String(state.strings[key] ?? key).replace(/%[sd%]/g, (m) => (m === '%%' ? '%' : args[i++] ?? ''));
}
// Arabic keeps Western digits: scores and times read the same for everybody
const locale = () => (state.lang === 'ar' ? 'ar-u-nu-latn' : state.lang);
export const num = (n) => new Intl.NumberFormat(locale()).format(n);
export const date = (unix, opt) => new Intl.DateTimeFormat(locale(), opt).format(unix * 1000);
export const clock = (sec) => { sec = Math.max(0, Math.floor(sec)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };

/** h('button.primary', { onclick }, 'text', child, ...) */
export function h(sel, props, ...kids) {
  const [tag, ...cls] = sel.split('.');
  const el = document.createElement(tag || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) {
    const v = props[k];
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
/** Static drawings that ship with the resource. Never call this with anything a player typed. */
export function svg(markup) {
  const tpl = document.createElement('template'); tpl.innerHTML = markup.trim();
  return tpl.content.firstElementChild;
}
export const lerp = (a, b, k) => a + (b - a) * k;
export const still = () => state.settings.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches;
