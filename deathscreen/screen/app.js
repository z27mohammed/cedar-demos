(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const app = $('app');
  const CIRC = 2 * Math.PI * 88;      // matches stroke-dasharray in the CSS
  const HOLD_CIRC = 2 * Math.PI * 95;

  let S = {};
  let state = { total: 300, called: false };

  const t = (k, ...args) => {
    let s = S[k] != null ? String(S[k]) : k;
    args.forEach((a) => { s = s.replace('%s', a); });
    return s;
  };

  const fmt = (sec) => {
    sec = Math.max(0, Math.ceil(sec));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  };

  function render(d) {
    const left = Math.max(0, d.bleed);
    $('time').textContent = fmt(left);
    $('ringFill').style.strokeDashoffset = String(CIRC * (1 - left / state.total));

    const called = !!d.called;
    app.classList.toggle('called', !!d.help);   // only when a medic is really coming
    if (called) app.classList.remove('calling');
    $('status').textContent = t(d.help ? 'status_called' : 'status_bleeding');
    $('callHint').textContent = called ? t('hint_called') : (app.classList.contains('calling') ? t('hint_calling') : t('hint_call', state.callKey));

    const ems = $('ems');
    ems.textContent = d.ems > 0 ? t('ems_count', d.ems) : t('ems_none');
    ems.classList.toggle('none', !(d.ems > 0));

    const unlocked = d.unlock <= 0;
    $('respawnBtn').disabled = !unlocked;
    $('respawnHint').textContent = unlocked ? t('hint_respawn', state.respawnKey) : t('hint_wait', fmt(d.unlock));
  }

  function hold(progress) {
    const ring = $('ringHold');
    ring.style.opacity = progress > 0 ? '1' : '0';
    ring.style.strokeDashoffset = String(HOLD_CIRC * (1 - progress));
  }

  window.addEventListener('message', (e) => {
    const d = e.data || {};
    switch (d.action) {
      case 'show': {
        S = d.strings || {};
        state = { total: d.bleedTotal || 300, called: false, callKey: d.callKey, respawnKey: d.respawnKey };
        document.documentElement.setAttribute('dir', d.rtl ? 'rtl' : 'ltr');
        document.documentElement.setAttribute('lang', d.lang || 'en');
        if (d.accent) document.documentElement.style.setProperty('--accent', d.accent);
        app.classList.remove('called', 'calling');
        hold(0);
        $('title').textContent = t('title');
        $('bleedLabel').textContent = t('label_bleed');
        $('respawnBtn').textContent = t('btn_respawn');
        const fee = $('fee');
        if (d.fee > 0) { fee.textContent = t('fee_note', d.fee); fee.classList.remove('hidden'); }
        else { fee.classList.add('hidden'); }
        render({ bleed: d.bleedTotal, unlock: d.delay, ems: 0, called: false });
        app.classList.remove('hidden');
        break;
      }
      case 'tick':
        render(d);
        break;
      case 'hold':
        hold(d.progress);
        break;
      case 'calling':
        app.classList.add('calling');
        $('callHint').textContent = t('hint_calling');
        break;
      case 'callFailed':
        app.classList.remove('calling');
        $('callHint').textContent = t('hint_call', state.callKey);
        break;
      case 'called':
        app.classList.remove('calling');
        app.classList.toggle('called', !!d.help);
        break;
      case 'hide':
        app.classList.add('hidden');
        break;
    }
  });

  $('respawnBtn').addEventListener('click', () => {
    if ($('respawnBtn').disabled) return;
    fetch('https://cdr_deathscreen/respawn', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: '{}',
    }).catch(() => {});
  });
})();
