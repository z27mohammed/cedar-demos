// Entry point: waits for the phone, then listens to client/phone.lua (show, hide, call, shut, words).
import { post, state, words } from './util.js';
import { ui, mount } from './ui.js';
import { sleep, hush, wake, levels } from './audio.js';
import { records, settings, leavePages } from './pages.js';
import * as play from './play.js';

let visible = false, page = 'play';
function go(id) { page = id; play.leave(); leavePages(); ({ play: play.open, records, settings })[id](go); }

function show() { if (visible) return; visible = true; wake(); levels(); const kept = play.show(); if (page !== 'play' || !kept) go(page); }
function hide() { if (!visible) return; visible = false; play.hide(); leavePages(); sleep(); }

function handle(m) {
  if (m?.action === 'show') show();
  else if (m?.action === 'hide') hide();
  else if (m?.action === 'call') { play.call(); hush(); }                                                  // the call lies over the page: pause, and silent until the player is back (pointerdown)
  else if (m?.action === 'shut') { play.leave(); page = 'play'; if (visible) go('play'); }                // the player went down: the server has ended the run already
  else if (m?.action === 'words') { words(m.data); if (['off', 'demo'].includes(play.session.mode)) { mount(); if (visible) go(page); } }   // never in the middle of a run
}

/** The strips under the status bar and the home bar take the light or dark setting of the phone. */
function theme() {
  const dark = (document.body.dataset.theme || document.documentElement.dataset.theme || globalThis.settings?.display?.theme) === 'dark';
  ui.app.classList.toggle('dark', dark);
}

// Both phones put their functions into the page and then post "componentsLoaded". Until then the body stays invisible.
const phone = new Promise((ok) => {
  if (globalThis.componentsLoaded) ok();
  addEventListener('message', (e) => { if (e.data === 'componentsLoaded') ok(); });
  if (parent !== window) setTimeout(ok, 5000);
});
const booted = phone.then(() => post('ready')).then((boot) => {
  if (!boot.strings) throw new Error('the script does not answer');
  words(boot); state.defaults = boot.defaults; Object.assign(state.settings, boot.defaults, boot.settings);
  for (const f of ['Lalezar', 'Jost', 'Tajawal']) for (const s of ['Aa', 'ğł', 'ا']) document.fonts.load(`20px ${f}`, s);      // the canvas does not wait for a font
  mount(); theme();
  const watch = new MutationObserver(theme); for (const el of [document.body, document.documentElement]) watch.observe(el, { attributes: true, attributeFilter: ['data-theme'] });
  globalThis.onSettingsChange?.((s) => { globalThis.settings = s; theme(); });
  document.body.style.visibility = 'visible'; if (boot.visible) show();
});
addEventListener('message', ({ data }) => { if (data?.action) booted.then(() => handle(data)); });         // nothing before the texts are there
document.addEventListener('pointerdown', () => { if (visible) wake(); }, true);
