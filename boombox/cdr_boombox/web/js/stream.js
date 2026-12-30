// A web radio or an audio file from another host. The page only gets addresses the server has checked.
// Such a sound can't pass through our desk (the other host would have to allow it), so there is loudness but no left and right.

const PATIENCE = 12000;                 // ms without an answer until it counts as silent
const AGAIN = [3000, 8000, 20000, 60000]; // ms until the next try, the last one for good

export class Stream {
  /** source: { kind, url, start }. audio: () => HTMLAudioElement. server: () => server time in ms or null. state(name): wait, play, silent, lost */
  constructor({ source, level, audio, server, state = () => {}, now = () => performance.now() }) {
    Object.assign(this, { source, box: level, ear: 0, own: 1, server, tell: state, now, tries: 0, state: '', wake: null, at: 0 });
    const a = this.audio = audio(); a.preload = 'none'; a.volume = 0;
    this.on = { playing: () => { this.heard = true; this.tries = 0; this.since = null; this.set('play'); }, waiting: () => this.doubt(), stalled: () => this.doubt(), error: () => this.fail(), ended: () => this.fail(), loadedmetadata: () => this.seek() };
    for (const [k, f] of Object.entries(this.on)) a.addEventListener(k, f);
    this.open();
  }
  set(s) { if (s !== this.state) { this.state = s; this.tell(s); } }
  open() {
    this.wake = null; this.since = this.now(); if (this.state !== 'play') this.set(this.heard ? 'lost' : 'wait');
    if (!/^https:\/\//.test(this.source.url)) return this.set('silent');
    this.audio.src = this.source.url; Promise.resolve(this.audio.play()).catch((e) => { if (e?.name === 'NotSupportedError') this.fail(); });
  }
  doubt() { this.since ??= this.now(); }
  /** A file has a length: everybody hears the same place in it, and it begins again at its end. A station has none. */
  seek() {
    const a = this.audio, at = this.server(); if (this.source.kind !== 'link' || !Number.isFinite(a.duration) || a.duration < 1) return;
    a.loop = true; if (at !== null) { const t = Math.max(0, (at - this.source.start) / 1000) % a.duration; if (Math.abs(t - a.currentTime) > 0.4) a.currentTime = t; }
  }
  fail() {
    if (this.wake !== null || this.over) return; this.since = null; this.set(this.heard ? 'lost' : 'silent');
    this.wake = this.now() + AGAIN[Math.min(this.tries++, AGAIN.length - 1)];
  }
  /** Once a second */
  step() {
    const t = this.now(), at = this.audio.currentTime; if (at > this.at) this.since = null; this.at = at; // it moves on, so it plays, whatever the browser says about the line
    if (this.wake !== null) { if (t >= this.wake) this.open(); } else if (this.since !== null && this.since !== undefined && t - this.since > PATIENCE) this.fail();
  }
  loud() { this.audio.volume = Math.max(0, Math.min(1, this.own * this.ear * this.box ** 1.6 * 0.7)); }
  volume(level) { this.box = level; this.loud(); }
  place(gain, side, far, wall = 0) { this.ear = gain * (1 - 0.6 * wall); this.loud(); }
  master(v) { this.own = v; this.loud(); }
  end() { this.over = true; const a = this.audio; for (const [k, f] of Object.entries(this.on)) a.removeEventListener(k, f); a.pause(); a.removeAttribute('src'); a.load(); }
}

/** The page may load sound from these hosts only, also when one of them sends it on: a rule of the browser itself. It can only become stricter. */
export function fence(doc, hosts) {
  const good = hosts.filter((h) => /^[a-z0-9.-]+(:\d{1,5})?$/.test(h)), m = doc.createElement('meta'); m.httpEquiv = 'Content-Security-Policy'; m.content = `media-src ${good.length ? good.map((h) => `https://${h}`).join(' ') : "'none'"}`; doc.head.append(m);
  doc.addEventListener('securitypolicyviolation', (e) => { if (/^media-src/.test(e.violatedDirective)) console.warn(`cdr_boombox: the browser stopped the sound of ${e.blockedURI}. Either this host is not in Config.Links.hosts, or it is and sends the sound on to another host that is not. The Network tab of a browser (F12) names that one.`); });
}
