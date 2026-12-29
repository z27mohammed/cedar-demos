/* Score verification. The client never sends a score that counts: it sends the input log of a session the server
 * opened, and the server plays that log again with the same game core. Pure module (clock and token injected),
 * so it can be tested in node; server/glue.js connects it to FiveM. */
(function (root) {
  'use strict';
  const A = root.CdrSkyline || (typeof require === 'function' ? require('../core/engine.js') : null);
  /* Hints for admins, never an automatic ban: a replay proves the score, not that a human pressed the buttons.
   * 'taps'    = most presses last one or two ticks (under 34 ms), which fingers do not do.
   * 'regular' = nearly every press has exactly the same length.
   * 'slow'    = the run took clearly longer than its game time, pauses not counted (slow motion, or a PC that stalls).
   * 'far'     = far above everybody else (server/plays.lua). */
  A.inspect = function (log) {
    const d = A.decode(log), out = []; if (!d) return out;
    const holds = {}; let n = 0, short = 0, top = 0;
    for (let i = 0; i < d.runs.length; i += 2) if (d.runs[i]) { const h = d.runs[i + 1]; n++; if (h <= 2) short++; holds[h] = (holds[h] || 0) + 1; }
    if (n < 20) return out;
    for (const k in holds) if (holds[k] > top) top = holds[k];
    if (short * 10 >= n * 6) out.push('taps');
    if (top * 10 >= n * 8) out.push('regular');
    return out;
  };
  A.Verifier = function (opt) {
    const now = opt.now, token = opt.token;                       // now() in ms, monotonic. token() unguessable string
    // slice = most game ticks per call, budgetMs = most real time per call (only with a fine clock())
    const O = Object.assign({ slice: 1500, step: 50, budgetMs: 1.5, clock: null, maxQueue: 64, earlyMs: 1500, graceMs: 30000, slowMs: 10000, pauseMs: 300000, maxPauses: 20 }, opt);
    const open = new Map(), byPlayer = new Map(), queue = [];
    const drop = (s) => { open.delete(s.token); if (byPlayer.get(s.player) === s.token) byPlayer.delete(s.player); };
    const v = {
      /* one running session per player: a new one cancels the old one */
      start(player) {
        v.cancel(player);
        const s = { token: token(), seed: O.seed() >>> 0, player, at: now(), paused: 0, since: 0, pauses: 0 };
        open.set(s.token, s); byPlayer.set(player, s.token);
        return { token: s.token, seed: s.seed };
      },
      /* the client says when it pauses, so waiting time and slow motion can be told apart */
      pause(player, on) {
        const s = open.get(byPlayer.get(player)); if (!s) return;
        if (on && !s.since && s.pauses < O.maxPauses) { s.since = now(); s.pauses++; } else if (!on && s.since) { s.paused += now() - s.since; s.since = 0; }
      },
      /* done(result) is called once, later, from tick(). Returns a reason string when refused at once. */
      submit(player, tok, log, done) {
        const s = typeof tok === 'string' ? open.get(tok) : undefined;
        if (!s || s.player !== player) return 'no_session';
        drop(s);                                                  // one use, whatever the outcome
        const real = now() - s.at, d = A.decode(log);
        if (!d) return 'bad_log';
        const need = d.ticks * 1000 / A.TPS, paused = Math.min(O.pauseMs, s.paused + (s.since ? now() - s.since : 0)), active = real - paused;
        if (real + O.earlyMs < need) return 'too_fast';           // more game time than real time has passed
        if (active > need * 1.5 + O.graceMs) return 'too_slow';    // 1.5 and 30 s: weak PCs drop frames, and nobody should lose a run to that
        if (queue.length >= O.maxQueue) return 'busy';
        queue.push({ r: A.replay(s.seed, log), log, done, active: Math.max(active, need), slow: active > need * 1.15 + O.slowMs });
        return null;
      },
      /* call every frame: does at most `slice` game ticks, shared fairly between waiting replays */
      tick() {
        if (!queue.length) return 0;
        const j = queue.shift(), t0 = O.clock ? O.clock() : 0;
        let end = true, used = 0;
        try {
          do { const n = Math.min(O.step, O.slice - used); end = j.r.advance(n); used += n; } while (!end && used < O.slice && !(O.clock && O.clock() - t0 >= O.budgetMs));
        } catch (e) { end = true; j.r.ok = false; j.r.reason = 'core_error'; }
        if (!end) { queue.push(j); return queue.length; }
        const res = j.r.ok ? { ok: true, score: j.r.score, floors: j.r.floors, active: Math.round(j.active / 1000), flags: A.inspect(j.log).concat(j.slow ? ['slow'] : []) } : { ok: false, reason: j.r.reason };
        j.done(res);
        return queue.length;
      },
      cancel(player) { const t = byPlayer.get(player); if (t) drop(open.get(t)); },
      /* also ends a run whose player closed the phone in the middle of it and never came back: paused for longer than any pause may last */
      sweep() { const lim = A.MAX_TICKS * 1500 / A.TPS + O.graceMs + O.pauseMs; for (const s of [...open.values()]) if (now() - s.at > lim || (s.since && now() - s.since > O.pauseMs)) drop(s); },
      size: () => ({ open: open.size, queue: queue.length }),
    };
    return v;
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = A.Verifier;
})(typeof globalThis !== 'undefined' ? globalThis : this);
