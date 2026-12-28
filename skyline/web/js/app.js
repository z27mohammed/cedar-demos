// Entry point: messages from client/main.lua, tabs, Escape.
import { post, state, words } from './util.js';
import { ui, mount, unmount } from './ui.js';
import { sleep, wake, levels } from './audio.js';
import { input, padMenu } from './input.js';
import { records, settings, leavePages } from './pages.js';
import * as play from './play.js';

let open = false;
const nav = { close: () => shut(), go };
function go(id) { play.leave(); leavePages(); ({ play: play.open, records, settings })[id](nav); }

function shut(tell = true) {
  if (!open) return; open = false; play.leave(); leavePages(); padMenu(false); sleep();
  if (tell) post('close');
  const box = ui.box; box.classList.add('leaving'); setTimeout(() => { if (ui.box === box) unmount(); }, 170);
}

function handle(m) {
  if (m?.action === 'open') { state.data = m.data; open = true; play.leave(); mount(); wake(); levels(); padMenu(true); go('play'); }
  else if (m?.action === 'shut') shut(false);
  else if (m?.action === 'words') words(m.data);
}

function escape() { if (open && !input.playing && !play.escape()) shut(); }
input.onMenu = escape;
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); if (!e.repeat) escape(); } });
document.addEventListener('pointerdown', wake, true);

const booted = post('ready').then((boot) => {
  if (!boot.strings) return; words(boot); state.defaults = boot.defaults; Object.assign(state.settings, boot.defaults, boot.settings);
  for (const f of ['Lalezar', 'Jost', 'Tajawal']) for (const s of ['Aa', 'ğł', 'ا']) document.fonts.load(`20px ${f}`, s);      // the canvas does not wait for a font
});
addEventListener('message', ({ data }) => booted.then(() => handle(data)));                     // never open without the texts
