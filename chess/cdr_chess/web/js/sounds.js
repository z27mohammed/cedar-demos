// Short sounds, made here: a wooden piece on a wooden board, and a small bell of the clock. No sound files.
// [kind, delay in s, pitch in Hz, length in s, loudness]
const PLAN = {
  move: [['wood', 0, 330, 0.09, 0.5]],
  take: [['wood', 0, 420, 0.06, 0.45], ['wood', 0.07, 270, 0.11, 0.6]],
  check: [['wood', 0, 330, 0.09, 0.5], ['bell', 0.05, 880, 0.5, 0.16]],
  start: [['wood', 0, 260, 0.1, 0.4], ['wood', 0.13, 330, 0.1, 0.45]],
  call: [['bell', 0, 660, 0.45, 0.15], ['bell', 0.14, 990, 0.6, 0.13]],
  low: [['tick', 0, 1900, 0.03, 0.3], ['tick', 0.18, 1900, 0.03, 0.3], ['tick', 0.36, 1900, 0.03, 0.3]],
  end: [['bell', 0, 523, 0.9, 0.17], ['bell', 0.16, 659, 0.9, 0.14], ['bell', 0.32, 784, 1.2, 0.14]],
};

export class Sounds {
  constructor(make = () => new AudioContext({ latencyHint: 'interactive' })) { this.make = make; this.on = true; this.ctx = null; this.noise = null; }

  play(name) {
    if (!this.on || !PLAN[name]) return;
    try {
      const c = this.ctx ||= this.make(); if (c.state === 'suspended') c.resume().catch(() => {});
      if (!this.noise) { this.noise = c.createBuffer(1, c.sampleRate / 10, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      for (const [kind, wait, pitch, length, loud] of PLAN[name]) {
        const t = c.currentTime + 0.01 + wait, out = c.createGain(); out.connect(c.destination); out.gain.setValueAtTime(loud, t); out.gain.exponentialRampToValueAtTime(0.0008, t + length);
        const o = c.createOscillator(); o.type = kind === 'bell' ? 'sine' : 'triangle'; o.frequency.setValueAtTime(pitch * (kind === 'wood' ? 1.5 : 1), t); if (kind === 'wood') o.frequency.exponentialRampToValueAtTime(pitch * 0.6, t + length); o.connect(out); o.start(t); o.stop(t + length + 0.02);
        if (kind === 'wood') { const n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = pitch * 5; f.Q.value = 0.8; g.gain.setValueAtTime(loud * 0.7, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.035); n.connect(f); f.connect(g); g.connect(c.destination); n.start(t); n.stop(t + 0.05); }
        else if (kind === 'bell') { const p = c.createOscillator(), g = c.createGain(); p.frequency.value = pitch * 2.76; g.gain.setValueAtTime(loud * 0.3, t); g.gain.exponentialRampToValueAtTime(0.0005, t + length * 0.4); p.connect(g); g.connect(c.destination); p.start(t); p.stop(t + length * 0.4 + 0.02); }
      }
    } catch { /* no sound card, no sound */ }
  }
}
