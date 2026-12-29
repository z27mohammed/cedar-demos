// The matchbox label as a drawing (viewBox 300 x 300) and its inks, which the game uses too.
export const INK = { stock: '#f4b3a2', ink: '#27323f', a: '#d8472f', b: '#2f8f8a', c: '#fbe7b0' };
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

const art = () => {
    const fl = (x, y, w, c, win) => `<rect x="${x + 5}" y="${y + 5}" width="${w}" height="38" fill="rgba(39,50,63,.22)"/><rect x="${x}" y="${y}" width="${w}" height="38" fill="${INK.ink}"/><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="28" fill="${c}"/>${many(Math.floor((w - 16) / 24), (n) => `<rect x="${x + 13 + n * 24}" y="${y + 11}" width="13" height="15" fill="${win}"/>`)}`;
    return `<circle cx="222" cy="92" r="52" fill="${INK.c}"/><rect width="300" height="300" fill="url(#dots)"/>${many(9, (n) => `<rect x="${n * 36 - 8}" y="${232 - ((n * 37) % 50)}" width="31" height="120" fill="rgba(39,50,63,.28)"/>`)}
      <path d="M0 22H300" stroke="${INK.ink}" stroke-width="10"/>${many(12, (n) => `<path d="M${n * 27} 26 l13 15 l13 -15" stroke="${INK.ink}" stroke-width="3.5" fill="none"/>`)}<path d="M0 43H300" stroke="${INK.ink}" stroke-width="5"/>
      <path d="M166 44V74 L112 98 M166 74 L220 98" stroke="${INK.ink}" stroke-width="4" fill="none"/><rect x="149" y="10" width="34" height="25" rx="4" fill="${INK.a}" stroke="${INK.ink}" stroke-width="5"/>${fl(104, 98, 124, INK.a, INK.c)}${fl(84, 168, 124, INK.b, INK.c)}${fl(88, 205, 124, '#f1efe2', INK.ink)}${fl(80, 242, 136, INK.c, INK.b)}<rect y="279" width="300" height="30" fill="${INK.ink}"/>`;
  };
export const label = () => `<svg class="art" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="4.5" cy="4.5" r="1.7" fill="rgba(39,50,63,.10)"/></pattern></defs><rect width="300" height="300" fill="${INK.stock}"/>${art()}</svg>`;
