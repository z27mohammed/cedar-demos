// Settings come from config.lua through server/main.lua (deferrals.handover). Opened in a normal browser the page shows a preview.
(() => {
  const FALLBACK = {
    lang: 'en', serverName: 'Your Server', slogan: '', city: 'Los Santos', discord: '', tips: [], tipSeconds: 9, accent: '#f2b441', game: true, sounds: true, music: '', musicVolume: 25,
    strings: { hello: 'Hi %s', online: '%s / %s online', left: '%s km', arrived: 'Arriving', hop: 'Click or press Space to hop. Hold to go higher.', streak: 'Clean drive', best: 'Best', metres: '%s m', mute: 'Sound off', unmute: 'Sound on', progress: 'Loading' },
  };
  const given = window.nuiHandoverData || {}, d = { ...FALLBACK, ...given, strings: { ...FALLBACK.strings, ...given.strings } };
  const $ = (id) => document.getElementById(id), t = (k, ...v) => v.reduce((s, x) => s.replace('%s', () => x), d.strings[k] || k), put = (id, text) => { $(id).textContent = text || ''; };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };

  document.documentElement.lang = d.lang; document.documentElement.dir = d.lang === 'ar' ? 'rtl' : 'ltr';
  const accent = /^#[0-9a-f]{6}$/i.test(d.accent) ? d.accent : FALLBACK.accent; document.documentElement.style.setProperty('--accent', accent);
  put('server', d.serverName); put('slogan', d.slogan); put('city', d.city); put('discord', d.discord); put('hello', d.player ? t('hello', d.player) : '');
  put('lStreak', t('streak')); put('lBest', t('best')); $('route').setAttribute('aria-label', t('progress'));
  if (d.online !== undefined) { put('online', t('online', d.online, d.slots)); $('online').hidden = false; }

  // ---------- tips
  const tips = (Array.isArray(d.tips) ? d.tips : []).filter(Boolean); let tip = 0;
  if (tips.length) { put('tip', tips[0]); $('tipSign').hidden = false; }
  if (tips.length > 1) setInterval(() => { $('tipSign').classList.add('swap'); setTimeout(() => { tip = (tip + 1) % tips.length; put('tip', tips[tip]); $('tipSign').classList.remove('swap'); }, 300); }, Math.max(3, d.tipSeconds) * 1000);

  // ---------- sound: made in the page, no files. Music is the owner's own file
  let audio = null, muted = store.get('cdr_loading_muted') === '1'; const music = d.music ? new Audio(`music/${encodeURIComponent(d.music)}`) : null;
  function sound(kind) {
    if (!d.sounds || muted || !audio) return; const [from, to, len, type, vol] = { hop: [190, 420, 0.16, 'triangle', 0.16], land: [120, 70, 0.1, 'sine', 0.2], bump: [150, 48, 0.24, 'sawtooth', 0.1], star: [880, 1320, 0.12, 'triangle', 0.1] }[kind];
    const o = audio.createOscillator(), v = audio.createGain(), now = audio.currentTime; o.type = type; o.frequency.setValueAtTime(from, now); o.frequency.exponentialRampToValueAtTime(to, now + len); v.gain.setValueAtTime(vol, now); v.gain.exponentialRampToValueAtTime(0.001, now + len); o.connect(v).connect(audio.destination); o.start(now); o.stop(now + len);
  }
  const showMute = () => { put('mute', t(muted ? 'mute' : 'unmute')); $('mute').setAttribute('aria-pressed', String(!muted)); if (music) music.muted = muted; };
  if (d.game && d.sounds || music) { $('mute').hidden = false; showMute(); }
  if (music) { music.loop = true; music.volume = Math.min(1, Math.max(0, d.musicVolume / 100)); music.play().catch(() => addEventListener('pointerdown', () => music.play().catch(() => {}), { once: true })); }
  $('mute').addEventListener('click', () => { muted = !muted; store.set('cdr_loading_muted', muted ? '1' : '0'); showMute(); $('mute').blur(); });

  // ---------- game
  let best = Number(store.get('cdr_loading_best')) || 0, shown = -1; const fmt = (n) => t('metres', n.toLocaleString('en'));
  put('best', fmt(best));
  const game = Game({ playing: !!d.game, sound, fmt, onScore(m) { if (m !== shown) { shown = m; put('streak', fmt(m)); } if (m > best) { best = m; put('best', fmt(best)); store.set('cdr_loading_best', best); } } });
  if (d.game) { put('hint', t('hop')); $('hint').hidden = false; }
  const press = () => { if (!audio && d.sounds) { try { audio = new AudioContext(); } catch { /* no sound device */ } } if (d.game && !game.state.started) { $('score').hidden = false; setTimeout(() => { $('hint').hidden = true; }, 4000); } game.press(); };
  addEventListener('pointerdown', (e) => { if (e.button === 0 && e.target !== $('mute')) press(); }); addEventListener('pointerup', game.release); addEventListener('blur', game.release);
  addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target !== $('mute')) { e.preventDefault(); if (!e.repeat) press(); } }); addEventListener('keyup', (e) => { if (e.code === 'Space') game.release(); });

  // ---------- progress. The game reports it in jumps and sometimes backwards, the drive only ever goes forward
  const KM = 24; let goal = 0, at = 0, kmShown = '';
  function setKm() { const left = Math.ceil((1 - at) * KM), text = at > 0.985 ? t('arrived') : t('left', left); if (text === kmShown) return; kmShown = text; put('km', text); $('route').setAttribute('aria-valuenow', Math.round(at * 100)); }
  addEventListener('message', ({ data: m }) => { if (!m) return; if (m.eventName === 'loadProgress') goal = Math.max(goal, Math.min(1, Number(m.loadFraction) || 0)); else if (m.eventName === 'cdr_loading:done') { goal = 1; document.body.classList.add('done'); if (music) music.pause(); } });
  if (!('nuiHandoverData' in window) && !window.invokeNative) setInterval(() => { goal = Math.min(1, goal + 0.02); }, 700);     // preview in a browser

  // ---------- one loop
  const canvas = $('scene'), ctx = canvas.getContext('2d', { alpha: false }); let last = performance.now(), W = 1920;
  const fit = () => { const k = Math.min(1.5, devicePixelRatio || 1); canvas.width = Math.round(innerWidth * k); canvas.height = Math.round(innerHeight * k); }; addEventListener('resize', fit); fit();
  function frame(now) {
    const real = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, real); last = now;       // dt is capped so a stutter never throws the car forward
    at += (goal - at) * Math.min(1, real * 1.6); if (goal - at < 0.002) at = goal;
    if (!calm || game.state.started) for (let left = dt; left > 1e-6; left -= 1 / 120) game.step(Math.min(left, 1 / 120), W);
    W = Scene.draw(ctx, canvas.width, canvas.height, { progress: at, x: game.state.x, car: game.state.car, things: game.state.things, pops: game.state.pops, accent });
    $('bar').style.width = `${at * 100}%`; $('pin').style.insetInlineStart = `${at * 100}%`; setKm(); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__cdr = { game, progress: () => at };
})();
