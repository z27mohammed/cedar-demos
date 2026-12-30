// The eight tapes. Nothing in here is a recording: every song is written from one number (the seed) and its place on the tape,
// so everybody who has the same number gets the same notes. Only whole numbers decide something, the result is the same on every PC.
//
//   compose(tape, seed, index) -> { notes: [[second, part, pitch (midi), loud 0-1, seconds long], ...], beat, chords }
//
// How a tape is described:
//   length   seconds from the start of one song to the start of the next (shared/tapes.lua has the same number: a test compares them)
//   level    makes all tapes equally loud (measured in tests/sound.test.mjs)
//   beats    of a bar. Patterns have four signs per beat
//   swing    how much later every second sixteenth comes, 0.17 = as in triplets. lilt: the same for the eighths, 0.67 = triplets
//   forms    the parts of a song in order: letter, bars, and who plays. A and B are the two halves of the tune, i in, k break, e end
//   tunes    [scale, root, chords of A, chords of B], written in C or A minor and moved to one of the keys
//   parts    what each letter of a form plays: drums, bass, chords, arp, tune, riff
//   mix      for each part: voice, gain, side, room (reverb), echo

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KIND = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], sus: [0, 5, 7], '7sus': [0, 5, 7, 10], add9: [0, 4, 7, 14],
  9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], 13: [0, 4, 10, 14, 21], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9],
};
const SCALE = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], penta: [0, 3, 5, 7, 10], majorpenta: [0, 2, 4, 7, 9] };
const LOUD = { X: 1, x: 0.82, o: 0.6, '-': 0.34 };

export const TAPES = {
  porch: {
    name: 'Porch Light', length: 128, level: 2.75, beats: 4, swing: 0, keys: [-5, -3, 0, 2],
    forms: ['i4:gp A8:gbd A8:gbdl B8:gbdpl k4:gpb A8:gbdpl', 'i2:g A8:gbl A8:gbdl B8:gbdp A8:gbdpl e4:gbp'],
    tunes: [['major', 0, 'Cmaj7 Am7 Fmaj7 G6', 'Dm7 G7 Em7 Am7'], ['major', 0, 'C Em7 Fmaj7 Fm6', 'Am7 Em7 Fmaj7 G7'], ['minor', 9, 'Am7 Fmaj7 C G', 'Dm7 Am7 Fmaj7 E7'], ['major', 0, 'Fmaj7 Em7 Dm7 Cmaj7', 'Am7 D7 Fmaj7 G7sus']],
    parts: {
      g: { arp: ['0.1.2.3.4.3.2.1.', '0.2.1.3.2.4.3.2.', '0.1.3.2.4.2.3.1.'], low: 50, high: 72, count: 5, loud: 0.62, ring: 1.6 },
      b: { bass: ['1.......5.......', '1.....1.5.......', '1.......5.....n.'], low: 33 },
      d: { drums: [{ kick: 'o.........-.....', brush: '....o.......o...', swish: 'o.-.o.-.o.-.o.-.' }, { kick: 'o......-..o.....', brush: '....o.......o..-', swish: 'o...o.-.o...o.-.' }], fill: { brush: '........-.o.-.o.' } },
      p: { chords: ['x...............'], low: 55, high: 74, count: 4, loud: 0.5 },
      l: { tune: ['x.....x.x.......', 'x...x.x...x.....', '..x.x...x.....x.', 'x.......x...x...'], calm: ['x...............', 'x...x...........'], low: 64, high: 83, loud: 0.8 },
    },
    mix: { g: ['nylon', 0.48, -0.25, 0.22], b: ['upright', 0.45, 0, 0.03], kick: ['kickSoft', 0.29, 0, 0.05], brush: ['brush', 0.4, 0.15, 0.2], swish: ['swish', 0.21, 0.2, 0.1], p: ['pad', 0.16, 0.1, 0.4], l: ['reed', 0.53, 0.12, 0.34, 0.12] }, voices: { l: ['reed', 'steel', 'epiano'] }, room: 1.5,
  },
  corner: {
    name: 'Corner Store', length: 116, level: 1.04, beats: 4, swing: 0.1, keys: [-2, 0, 2, 3],
    forms: ['i4:db A8:dbg A8:dbgel B8:dbgeh k4:dg A8:dbgel B8:dbgehl', 'i4:dg A8:dbg B8:dbgeh A8:dbgel k4:db B8:dbgeh A8:dbgelh'],
    tunes: [['dorian', 2, 'Dm9 Dm9 G13 G13', 'Fmaj7 Em7 Dm9 G13'], ['dorian', 9, 'Am7 D9 Am7 D9', 'Fmaj7 G6 Am7 Am7'], ['dorian', 4, 'Em9 A13 Em9 A13', 'Cmaj7 D9 Em9 Em9'], ['minor', 9, 'Am9 Am9 Dm9 Em7', 'Fmaj7 Fmaj7 Em7 Am7']],
    parts: {
      d: { drums: [{ kick: 'X.....x...x..-..', snare: '....X..-.-..X...', hat: 'x-o-x-o-x-o-x-o-' }, { kick: 'X..x......x.-...', snare: '....X..-....X..-', hat: 'x.o-x.o-x.o-x-o.' }, { kick: 'X.x....-..x.....', snare: '....X....-..X.-.', hat: 'o-x-o-x-o-x-o-x-' }], fill: { snare: '....X...o.xoX.xX', kick: 'X.....x...x...x.' }, open: '..............x.' },
      b: { bass: ['1..x..8...1.7.8.', '1.x1..5.7...8.x7', '1...x.1.8..7..5.', '1..1..7.8.x.5.n.'], low: 29, short: 0.72 },
      g: { chords: ['..x-..x_..-x..x_', 'x_-x_.-_x_-.x_-x', '-_x_-_x_-_x-_.x_'], low: 60, high: 77, count: 3, loud: 0.6, max: 0.09 },
      e: { chords: ['x_....x...._....', '....x_....x.._..', 'x..._.......x_..'], low: 52, high: 71, count: 4, loud: 0.6 },
      h: { riff: ['x_.x_...........', '......x_.x..._..', 'x_..x_..x..._...'], every: 2, low: 62, high: 79, count: 3, loud: 0.75 },
      l: { tune: ['x.x..x..x.......', '..x.x..x.xx.....', 'x..x..x.........', '....x.x.x..x.x..'], calm: ['x...............', 'x..x............'], low: 60, high: 79, loud: 0.85, short: 0.75, scale: 'penta' },
    },
    mix: { kick: ['kickTight', 0.73, 0, 0.02], snare: ['snareTight', 0.85, 0.05, 0.12], hat: ['hat', 1.3, 0.25, 0.03], open: ['hatOpen', 0.69, 0.25, 0.05], b: ['slap', 0.96, 0, 0.02], g: ['chop', 0.45, -0.35, 0.1], e: ['epiano', 0.65, 0.3, 0.14], h: ['brass', 0.6, 0.1, 0.24], l: ['clav', 1, -0.1, 0.12, 0.1] }, voices: { l: ['clav', 'epiano', 'brass'] }, room: 0.7,
  },
  patio: {
    name: 'Patio Rumba', length: 104, level: 1.14, beats: 4, swing: 0, keys: [-5, -3, 0, 2],
    forms: ['i4:gc A8:gbc A8:gbcl B8:gbctl k4:gt A8:gbctl B8:gbctl', 'i2:g A8:gbcl B8:gbct A8:gbctl k4:cb A8:gbcl A8:gbctl'],
    tunes: [['harmonic', 9, 'Am G F E7', 'Dm Am F E7'], ['harmonic', 9, 'Am Dm F E7', 'C G F E7'], ['harmonic', 9, 'Am F Dm E7', 'Dm G C E7'], ['harmonic', 9, 'Am Am Dm E7', 'F G Am E7']],
    parts: {
      g: { strum: ['D.xuD.xuD.uxD.u.', 'D..uxuD..uxuD.xu', 'D.uxu.D.uxu.D.xu'], low: 50, high: 71, count: 5, loud: 0.6 },
      b: { bass: ['1.....1.....5...', '1.....5.....8...', '1.....1...5.n...'], low: 33, short: 0.85 },
      c: { drums: [{ cajon: 'X.....x...x.....', tap: '..-...-.x.-...-x', slapc: '....x.......x...' }, { cajon: 'X.....x.....x...', tap: '-.-x-.-.-.-x-.-.', slapc: '....x.....x.....' }], fill: { slapc: '....x...x.x.xxx.' } },
      t: { drums: [{ palmas: '..x...x...x...x.', shaker: 'x-o-x-o-x-o-x-o-' }, { palmas: '....x..x....x..x', shaker: 'o-x-o-x-o-x-o-x-' }], fill: { palmas: '..x...x...x.x.x.' } },
      l: { tune: ['x.x.x...x.......', 'xxx.x.x...x.....', '..x.x.x.x...x...', 'x..x..x...xxx...', 'x...x.xxx.......'], calm: ['x...............', 'xxx.x...........'], low: 64, high: 84, loud: 0.9 },
    },
    mix: { g: ['nylon', 0.65, -0.3, 0.14], b: ['upright', 0.73, 0, 0.03], cajon: ['cajon', 0.6, 0, 0.08], tap: ['cajonTap', 1.4, 0.1, 0.08], slapc: ['cajonSlap', 0.93, 0.05, 0.12], palmas: ['palmas', 1, 0.35, 0.22], shaker: ['shaker', 0.71, -0.35, 0.05], l: ['nylonLead', 0.76, 0.2, 0.22] }, voices: {}, room: 0.9,
  },
  rain: {
    name: 'Rain on Tin', length: 124, level: 1.27, beats: 4, swing: 0.13, keys: [-4, -2, 0, 1],
    forms: ['i4:ew A8:ewdb A8:ewdbl B8:ewdb k4:ewl A8:ewdbl', 'i2:ew A8:ewdbl B8:ewdb A8:ewdbl k4:wdb A8:ewdbl'],
    tunes: [['major', 0, 'Fmaj7 Em7 Dm9 Cmaj7', 'Am9 D9 Dm7 G13'], ['major', 0, 'Dm9 G13 Cmaj9 Am7', 'Fmaj7 Fm6 Em7 A7'], ['minor', 9, 'Am9 Fmaj7 Dm9 E7', 'Cmaj7 G6 Fmaj7 E7'], ['major', 0, 'Cmaj9 Em7 Fmaj7 Fm6', 'Dm7 Em7 Fmaj7 G7sus']],
    parts: {
      e: { chords: ['x......x..x.....', 'x.........x..x..', 'x.....x.........'], low: 52, high: 72, count: 4, loud: 0.66, roll: 0.012 },
      w: { drums: [{ crackle: 'x...............' }], raw: true },
      d: { drums: [{ kick: 'X......x..x.....', snare: '....x.......x...', hat: 'x.o.x.o-x.o.x.o.' }, { kick: 'X.....-x.....x..', snare: '....x.......x..-', hat: 'o.x.o.x.o.x.o.x-' }, { kick: 'X.........xx....', snare: '....x.......x...', hat: 'x.o-x.o.x.o-x.o.' }], fill: { snare: '....x.....-.x.-o' } },
      b: { bass: ['1.......5..1....', '1.....1.....5...', '1..........n....'], low: 31 },
      l: { tune: ['..x..x..x.......', 'x..x......x.....', '....x..x.x......', 'x.....x..x......'], calm: ['x...............', '..x.............'], low: 67, high: 86, loud: 0.7, scale: 'majorpenta' },
    },
    mix: { e: ['epiano', 0.87, -0.1, 0.18], crackle: ['crackle', 0.63, 0, 0], kick: ['kickDust', 0.38, 0, 0.03], snare: ['snareDust', 0.74, 0.05, 0.1], hat: ['hatDust', 0.8, 0.2, 0.04], b: ['sub', 0.65, 0, 0], l: ['vibes', 0.89, 0.2, 0.3, 0.22] }, voices: { l: ['vibes', 'steel', 'flute'] }, room: 1.1,
  },
  snow: {
    name: 'Snowed In', length: 100, level: 2.99, beats: 4, swing: 0, lilt: 0.5, keys: [-3, 0, 2, 5],
    forms: ['i4:sj A8:sbk A8:sbkl B8:sbkpl k4:jp A8:sbkpl e4:sbkpj', 'i4:jp A8:sbkl B8:sbkp A8:sbkpl k4:sj A8:sbkplj'],
    tunes: [['major', 0, 'C Am7 Dm7 G7', 'F Em7 Dm7 G7'], ['major', 0, 'Cmaj7 Fm6 C6 G7', 'Am7 D7 Dm7 G7'], ['major', 0, 'C E7 Am7 C7', 'F Fm6 Em7 A7'], ['major', 0, 'C6 Em7 F G7', 'Am7 Em7 F G7sus']],
    parts: {
      s: { drums: [{ sleigh: 'x...o...x...o...', brush: '....o.......o...', kick: 'o.......o.......' }, { sleigh: 'x.-.o.-.x.-.o.-.', brush: '....o.......o..-', kick: 'o.......o.....-.' }], fill: { brush: '....o...-.o.o.oo' } },
      b: { bass: ['1...5...1...5...', '1...3...5...n...', '1.......5...n...'], low: 33, short: 0.9 },
      k: { chords: ['....x_......x_..', 'x_....x_....x_..', '....x_....x_....'], low: 55, high: 74, count: 4, loud: 0.55 },
      j: { arp: ['0.1.2.3.4.3.2.1.', '4.3.2.1.4.3.2.1.', '0.2.4.2.1.3.4.3.'], low: 72, high: 91, count: 5, loud: 0.5, ring: 1.2 },
      p: { chords: ['x...............'], low: 57, high: 76, count: 4, loud: 0.5 },
      l: { tune: ['x...x.x.x...x...', 'x.....x.x...x...', 'x.x.x...x.......', '..x.x.x.x...x...'], calm: ['x...............', 'x...x...........'], low: 67, high: 86, loud: 0.8 },
    },
    mix: { sleigh: ['sleigh', 0.32, 0.3, 0.1], brush: ['brush', 0.37, 0.1, 0.15], kick: ['kickSoft', 0.28, 0, 0.05], b: ['upright', 0.38, 0, 0.04], k: ['piano', 0.38, -0.25, 0.2], j: ['musicbox', 0.13, 0.25, 0.4], p: ['pad', 0.14, 0, 0.45], l: ['celesta', 0.43, 0.05, 0.32] }, voices: { l: ['celesta', 'flute', 'celesta'] }, room: 1.8,
  },
  harbour: {
    name: 'Harbour Dub', length: 92, level: 1.11, beats: 4, swing: 0.05, lilt: 0.25, keys: [-4, -2, 0, 3],
    forms: ['i4:dg A8:dbg A8:dbgol B8:dbgo k4:db A8:dbgol B8:dbgol', 'i4:db A8:dbg B8:dbgol A8:dbgl k4:dgo B8:dbgo A8:dbgol'],
    tunes: [['minor', 9, 'Am Am Dm Em', 'F G Am Am'], ['minor', 9, 'Am G Am G', 'Dm Dm Am Em'], ['dorian', 9, 'Am D Am D', 'F G Em Am'], ['minor', 9, 'Am Dm G Am', 'F Em Dm Em']],
    parts: {
      d: { drums: [{ kick: '........X.......', rim: '........x.......', hat: 'o.x.o.x.o.x.o.x-' }, { kick: '........X.....-.', rim: '........x..-....', hat: 'o.x.o-x.o.x.o-x.' }, { kick: 'x.......X.......', rim: '........x.....-.', hat: '..x...x...x...x.' }], fill: { rim: '....x..x..x.x...', tom: '........x..x..x.' } },
      b: { bass: ['1.....1.5.7.8...', '1...5.8.....7.5.', '........1.1.3.5.', '1.1...5.....1...'], low: 28 },
      g: { chords: ['....x_......x_..'], low: 57, high: 74, count: 3, loud: 0.75, max: 0.1 },
      o: { chords: ['..x_x_x_..x_x_x_'], low: 60, high: 76, count: 3, loud: 0.42, max: 0.09 },
      l: { tune: ['x...x.x.x.......', '..x.x...x.......', 'x.....x...x.x...', '....x.x.x.......'], calm: ['x...............', '................'], low: 62, high: 81, loud: 0.75, scale: 'penta' },
    },
    mix: { kick: ['kickDeep', 0.51, 0, 0.04], rim: ['rim', 2.9, 0.1, 0.2, 0.2], hat: ['hatDust', 1.2, 0.25, 0.04], tom: ['tom', 0.21, -0.2, 0.2, 0.25], b: ['sub', 0.97, 0, 0], g: ['chop', 0.54, -0.3, 0.16, 0.3], o: ['organ', 0.8, 0.3, 0.1], l: ['melodica', 0.77, 0.1, 0.24, 0.42] }, voices: {}, room: 1.4, echo: [3, 0.5],
  },
  drive: {
    name: 'Night Drive', length: 124, level: 1.08, beats: 4, swing: 0, keys: [-3, -1, 0, 2],
    forms: ['i4:ap A8:dbap A8:dbapl B8:dbapl k4:pl B8:dbap A8:dbapl', 'i4:db A8:dba B8:dbap A8:dbapl k4:ap A8:dbapl B8:dbapl'],
    tunes: [['minor', 9, 'Fmaj7 G Am Em', 'Dm F Am G'], ['minor', 9, 'Am Em F G', 'F G Em Am'], ['minor', 9, 'Dm Am F C', 'F Em Dm G'], ['minor', 9, 'Am C G Dm', 'F Am G G']],
    parts: {
      d: { drums: [{ kick: 'X.......X.......', gate: '....X.......X...', hat: '..x...x...x...x.' }, { kick: 'X.......X.x.....', gate: '....X.......X...', hat: 'o.x.o.x.o.x.o.x.' }], fill: { gate: '....X.......X.xx', tom: '........x.x.x...' } },
      b: { bass: ['1.1.1.1.1.1.1.1.', '1.1.8.1.1.1.8.1.', '1..1..1.1..1..8.'], low: 29, short: 0.8 },
      a: { arp: ['0123432101234321', '0214021402140214', '0.12.34.0.12.34.'], low: 60, high: 81, count: 5, loud: 0.5, ring: 0.22 },
      p: { chords: ['x...............'], low: 52, high: 72, count: 4, loud: 0.6 },
      l: { tune: ['x.......x...x...', 'x.....x.....x...', '....x...x.......', 'x...x.......x...'], calm: ['x...............', 'x.......x.......'], low: 67, high: 86, loud: 0.8 },
    },
    mix: { kick: ['kickDeep', 0.44, 0, 0.03], gate: ['snareGate', 0.27, 0, 0.12], hat: ['hat', 1.6, 0.25, 0.03], tom: ['tom', 0.21, -0.2, 0.2], b: ['synbass', 0.87, 0, 0], a: ['pluck', 0.61, -0.3, 0.16, 0.24], p: ['pad', 0.53, 0.1, 0.3], l: ['saw', 0.77, 0.1, 0.26, 0.3] }, voices: {}, room: 1.3, echo: [3, 0.36], duck: 0.35,
  },
  block: {
    name: 'Block Party', length: 100, level: 0.86, beats: 4, swing: 0.06, keys: [-2, 0, 1, 3],
    forms: ['i4:dh A8:dhb A8:dhbk B8:dhbkpl k4:kp A8:dhbkpl B8:dhbkpl', 'i4:dk A8:dhbk B8:dhbkp A8:dhbkl k4:pl B8:dhbkpl A8:dhbkpl'],
    tunes: [['minor', 9, 'Am7 Dm7 G Cmaj7', 'Fmaj7 Em7 Dm7 Em7'], ['minor', 9, 'Fmaj7 G Em7 Am7', 'Dm7 Em7 Fmaj7 G'], ['minor', 9, 'Dm9 Am7 Dm9 Em7', 'Fmaj7 Fmaj7 G6 Am7'], ['major', 0, 'Cmaj7 Am7 Fmaj7 G', 'Dm7 G Em7 Am7']],
    parts: {
      d: { drums: [{ kick: 'X...X...X...X...', clap: '....x.......x...' }, { kick: 'X...X...X...X.-.', clap: '....x.......x..-' }], fill: { kick: 'X...X...X.x.X...', clap: '....x.......x.xx' } },
      h: { drums: [{ open: '..x...x...x...x.', shaker: 'o-x-o-x-o-x-o-x-' }, { open: '..x...x...x...x.', shaker: '--x---x---x---x-' }] },
      b: { bass: ['..1..1..1..1..8.', '1.....1...1..8..', '..1...8...1.5.7.'], low: 33, short: 0.75 },
      k: { chords: ['x_.x_.x_...x_...', 'x_..x_.x_..x_.x_', '..x_..x_x_..x_..'], low: 55, high: 76, count: 4, loud: 0.8, max: 0.2 },
      p: { chords: ['x...............'], low: 55, high: 74, count: 4, loud: 0.5 },
      l: { tune: ['x..x..x.........', 'x..x..x...x.....', '..x...x..x......', 'x...x..x..x.....'], calm: ['x...............', 'x..x............'], low: 64, high: 83, loud: 0.75, short: 0.8, scale: 'penta' },
    },
    mix: { kick: ['kickHouse', 0.57, 0, 0.01], clap: ['clap', 0.92, 0, 0.2], open: ['hatOpen', 0.98, 0.15, 0.04], shaker: ['shaker', 0.97, -0.3, 0.03], b: ['organBass', 1, 0, 0], k: ['piano', 0.73, -0.1, 0.16], p: ['pad', 0.46, 0.1, 0.3], l: ['organ', 1.1, 0.2, 0.2, 0.22] }, voices: { l: ['organ', 'vibes', 'pluck'] }, room: 0.9, echo: [3, 0.3], duck: 0.5,
  },
};
export const ORDER = Object.keys(TAPES);

// Helpers -----------------------------------------------------------------------------------------------------------------

/** Dice that fall the same everywhere (mulberry32): roll(n) = 0 to n - 1 */
function dice(seed) {
  let a = seed | 0;
  return (n) => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) % n; };
}

/** 'F#m7' -> { root, tones, name } */
export function chord(name, shift = 0) {
  const m = /^([A-G])(#?)(.*)$/.exec(name);
  return { root: (NOTE[m[1]] + (m[2] ? 1 : 0) + shift + 24) % 12, tones: KIND[m[3]], name };
}
const has = (c, pitch) => c.tones.some((t) => (t + c.root - pitch) % 12 === 0);

/** The notes of a chord between two limits, as close as possible to those of the chord before: that is how a hand moves */
function voicing(c, last, { low, high, count }) {
  const steps = [...new Set((c.tones.length > count ? c.tones.filter((t) => t % 12 !== 7) : c.tones).map((t) => (t + c.root) % 12))], pool = [];
  for (let p = low; p <= high; p++) if (steps.includes(p % 12)) pool.push(p);
  let best = null, cost = Infinity;
  for (let i = 0; i + count <= pool.length; i++) {
    const v = pool.slice(i, i + count), mid = (v[0] + v[count - 1]) / 2, move = last ? v.reduce((s, p, k) => s + Math.abs(p - last[k]), 0) : Math.abs(mid - (low + high) / 2) * count;
    if (move < cost) { cost = move; best = v; }
  }
  return best || pool.slice(0, count);
}

// One song ------------------------------------------------------------------------------------------------------------------

export function compose(id, seed, index) {
  const tape = TAPES[id], many = tape.tunes.length, four = dice(Math.imul(seed ^ (Math.floor(index / many) + 1), 0x5bd1e995) ^ index - index % many), own = dice(Math.imul(seed ^ (index + 1), 0x2545f491) ^ index), roll = dice(Math.imul(seed ^ (index + 1), 0x9e3779b1) ^ index), pick = (list) => list[roll(list.length)];
  // The chords come in a new order each time all of them were there. Key and form are the dice of this song, so nothing comes round after a few songs
  const order = tape.tunes.map((_, i) => i); for (let i = many - 1; i > 0; i--) { const j = four(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  const tune = tape.tunes[order[index % many]], shift = tape.keys[own(tape.keys.length)], form = tape.forms[own(tape.forms.length)];
  const [scaleName, home, ...halves] = tune, chords = halves.map((h) => h.split(' ').map((n) => chord(n, shift)));

  const bars = []; let before = -1; // the last note of the tune
  for (const part of form.split(' ')) {
    const [, letter, n, who] = /^(\w)(\d+):(\w+)$/.exec(part), half = letter === 'B' ? 1 : 0;
    for (let i = 0; i < n; i++) bars.push({ letter, half, i, n: Number(n), who, chord: chords[half][i % 4] });
  }
  const end = { letter: 'e', half: 0, i: 0, n: 1, who: '', chord: chords[0][0] };
  const beat = (tape.length - 4.5) / (bars.length * tape.beats), step = beat / 4, bar = beat * tape.beats, steps = tape.beats * 4, notes = [];

  const at = (b, s) => b * bar + (s + (s % 2 ? tape.swing * 2 : 0) + (tape.lilt || 0) * [0, 0, 1, 0.5][s % 4]) * step;
  /** A little unevenness, as with hands: at most 6 ms and a tenth of the strength */
  const put = (t, part, pitch, loud, long, exact) => notes.push([Math.max(0, t + (exact ? 0 : (roll(13) - 6) / 1000)), part, pitch, Math.min(1, loud * (exact ? 1 : 0.95 + roll(11) / 100)), long]);
  /** How many steps until the pattern says something else */
  const hold = (p, s) => { let k = 1; while (s + k < p.length && p[s + k] === '.') k++; return k; };

  for (const [letter, part] of Object.entries(tape.parts)) {
    const on = (b) => b.who.includes(letter);

    if (part.drums) {
      const sets = [pick(part.drums), pick(part.drums)];
      bars.forEach((b, n) => {
        if (!on(b)) return;
        const last = b.i === b.n - 1 && part.fill, set = { ...sets[b.half], ...(last ? part.fill : {}), ...(part.open && b.i % 4 === 3 ? { open: part.open } : {}) };
        for (const [drum, p] of Object.entries(set)) for (let s = 0; s < steps; s++) if (LOUD[p[s]]) put(at(n, s), drum, 60, LOUD[p[s]], 4, drum === 'kick' || part.raw);
      });
    }

    if (part.bass) {
      const lines = [pick(part.bass), pick(part.bass)];
      const root = (c) => part.low + (c.root - part.low % 12 + 12) % 12;
      bars.forEach((b, n) => {
        if (!on(b)) return;
        const p = lines[b.half], c = b.chord, r = root(c), next = root((bars[n + 1] || end).chord), has7 = c.tones.find((t) => t === 10 || t === 11 || t === 9);
        const pitch = { 1: r, 5: r + (c.tones.includes(6) ? 6 : 7) - (r + 7 > part.low + 14 ? 12 : 0), 8: r + 12, 3: r + (c.tones.includes(3) ? 3 : 4), 7: r + (has7 || 12), n: next + (next > r ? -1 : 1) * (roll(3) ? 2 : 1), x: r + 12 };
        for (let s = 0; s < steps; s++) if (p[s] in pitch) put(at(n, s), letter, pitch[p[s]], p[s] === 'x' ? 0.35 : s === 0 ? 1 : 0.85, p[s] === 'x' ? 0.05 : hold(p, s) * step * (part.short || 0.95));
      });
    }

    if (part.chords || part.arp || part.strum || part.riff) {
      const lines = [0, 1].map(() => pick(part.chords || part.arp || part.strum || part.riff)); let last = null;
      bars.forEach((b, n) => {
        if (!on(b) || part.riff && b.i % part.every !== part.every - 1) return;
        const p = lines[b.half], v = voicing(b.chord, last, part), whole = steps * step; last = v;
        for (let s = 0; s < steps; s++) {
          const c = p[s], t = at(n, s);
          if (part.arp) { if (c >= '0' && c <= '9') put(t, letter, v[Math.min(v.length - 1, Number(c))], part.loud * (s % 4 === 0 ? 1.1 : 0.9), part.ring); continue; }
          if (part.strum) { // down strokes from the low string, up strokes from the high one, x is the hand on the strings
            if (c === 'D') v.forEach((q, i) => put(t + i * 0.011, letter, q, part.loud * (s % 8 === 0 ? 1.1 : 0.92), hold(p, s) * step * 1.3, true));
            if (c === 'u') [...v].reverse().slice(0, 3).forEach((q, i) => put(t + i * 0.009, letter, q, part.loud * 0.62, hold(p, s) * step * 1.2, true));
            if (c === 'x') put(t, letter, v[1], part.loud * 0.5, 0.04);
            continue;
          }
          if (LOUD[c]) v.forEach((q, i) => put(t + i * (part.roll || 0.002), letter, q, part.loud * LOUD[c], Math.min(part.max || whole, hold(p, s) * step * 0.98), true));
        }
      });
    }

    if (part.tune) {
      const scale = SCALE[part.scale === 'penta' && /major/.test(scaleName) ? 'majorpenta' : part.scale === 'majorpenta' && !/major/.test(scaleName) ? 'penta' : part.scale || scaleName], tonic = (home + shift + 24) % 12;
      const pool = []; for (let p = part.low; p <= part.high; p++) if (scale.includes((p - tonic + 24) % 12)) pool.push(p);
      // A thought of two bars, the same again with another end, and a bar to breathe: once for A and once for B
      const ideas = [0, 1].map((half) => {
        const cells = [pick(part.tune), pick(part.tune)], from = Math.floor(pool.length * (half ? 0.45 : 0.28)) + roll(3), shape = (p) => [...p].map((c) => {
          if (c !== 'x') return 0; const r = roll(100); return r < 34 ? 1 : r < 64 ? -1 : r < 74 ? 2 : r < 86 ? -2 : r < 93 ? 3 : r < 97 ? -3 : 0;
        });
        const a = [cells[0], shape(cells[0])], b = [cells[1], shape(cells[1])], calm = [0, 1].map(() => { const c = pick(part.calm); return [c, shape(c)]; });
        return { from, lines: [a, b, a, calm[0], a, b, [cells[0], shape(cells[0])], calm[1]] };
      });
      let place = 0, same = 0;
      bars.forEach((b, n) => {
        if (!on(b)) return;
        const { from, lines } = ideas[b.half], [p, shape] = lines[b.i % 8]; if (b.i % 2 === 0) place = from; // the thought begins where it began before: that is what makes it one
        for (let s = 0; s < steps; s++) {
          if (p[s] !== 'x') continue;
          place += place > pool.length * 0.75 ? -Math.abs(shape[s]) : place < pool.length * 0.12 ? Math.abs(shape[s]) : shape[s]; if (place < 0) place = -place; if (place > pool.length - 1) place = 2 * (pool.length - 1) - place; place = Math.max(0, Math.min(pool.length - 1, place));
          const k = hold(p, s), strong = s % 4 === 0 || k >= 4; let q = pool[place];
          if (strong && !has(b.chord, q)) { const up = [1, -1, 2, -2, 3, -3, 4].find((d) => has(b.chord, q + d)); q += up; } // notes that carry weight belong to the chord
          else if (!has(b.chord, q)) for (const d of [1, -1]) if (has(b.chord, q + d) && !scale.includes((q + d - tonic + 24) % 12)) { q += d; break; } // no G beside the G sharp of E7
          same = q === before ? same + 1 : 0; if (same > 1) { const other = pool.find((x) => x > q && has(b.chord, x)) ?? [...pool].reverse().find((x) => x < q && has(b.chord, x)); if (other !== undefined) { q = other; same = 0; } }
          if (before > 0 && Math.abs(q - before) > 9) { const o = q + (q > before ? -12 : 12); if (o >= part.low && o <= part.high) q = o; } // no leaps nobody could sing
          before = q;
          put(at(n, s), letter, q, part.loud * (s === 0 ? 1.05 : strong ? 0.98 : 0.86), Math.min(k * step * (part.short || 1), bar * 0.75));
        }
      });
    }
  }

  // The last chord: everybody who played, once, and it rings out
  const t = bars.length * bar, c = end.chord, low = bars[bars.length - 1].who; let v = null;
  for (const [letter, part] of Object.entries(tape.parts)) {
    if (!low.includes(letter)) continue;
    if (part.bass) put(t, letter, part.low + (c.root - part.low % 12 + 12) % 12, 0.95, 2.6, true);
    else if (part.chords || part.arp || part.strum) { v = voicing(c, null, part); v.forEach((q, i) => put(t + i * 0.022, letter, q, part.loud * 0.95, 2.8, true)); }
    else if (part.tune) { let q = Math.max(part.low, before - 6); while (q % 12 !== c.root) q++; put(t + 0.02, letter, q, part.loud * 0.9, 2.2, true); }
    else if (part.drums) for (const d of ['kick', 'cajon', 'sleigh']) if (part.drums[0][d]) put(t, d, 60, 0.9, 3, true);
  }
  notes.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : a[2] - b[2]));
  const mix = { ...tape.mix }; for (const [letter, list] of Object.entries(tape.voices)) mix[letter] = [list[(dice(seed ^ 0x5bd1e995)(3) + index) % list.length], ...tape.mix[letter].slice(1)];
  return { notes, beat, bar, bars: bars.length, mix, chords: bars.map((b) => b.chord), form };
}

/** Which song of the tape is running and how far it is. at, start: server time in ms */
export function place(id, start, at) { const s = (at - start) / 1000, index = Math.max(0, Math.floor(s / TAPES[id].length)); return { index, second: s - index * TAPES[id].length }; }
