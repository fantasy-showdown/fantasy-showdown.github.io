// Ready-made two-color symbols, all original drawings.
const s = (n, b) => ({ name: n, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${b}</svg>` });
const Y = '#f6d02c', K = '#1b1b1d', R = '#d02b2b', G = '#8a8d91', B = '#7a5233', U = '#2358c7';
const pts = (n, r1, r2, a0 = -90) => Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? r2 : r1, a = (a0 + i * 180 / n) * Math.PI / 180; return `${(50 + r * Math.cos(a)).toFixed(1)},${(52 + r * Math.sin(a)).toFixed(1)}`; }).join(' ');
export const SYMBOLS = {
  star: s('Smiling star', `<polygon points="${pts(5, 46, 27)}" fill="${Y}" stroke="${Y}" stroke-width="7" stroke-linejoin="round"/><circle cx="40" cy="46" r="5" fill="${K}"/><circle cx="60" cy="46" r="5" fill="${K}"/><path d="M34 58A17 17 0 0 0 66 58L59 58A10 10 0 0 1 41 58Z" fill="${K}"/>`),
  hammer: s('Workshop hammer', `<g transform="rotate(38 50 50)"><rect x="44" y="30" width="12" height="64" rx="5" fill="${B}"/><path d="M22 10H64Q80 12 84 28Q72 22 64 32H22Z" fill="${G}"/></g>`),
  gear: s('Gear', `<path fill-rule="evenodd" fill="${G}" d="M43 6h14l3 12 8 4 11-6 9 9-6 11 4 8 12 3v14l-12 3-4 8 6 11-9 9-11-6-8 4-3 12H43l-3-12-8-4-11 6-9-9 6-11-4-8-12-3V47l12-3 4-8-6-11 9-9 11 6 8-4ZM50 38a16 16 0 1 0 .01 0Z"/>`),
  crown: s('Crown', `<path d="M8 28L30 50L50 16L70 50L92 28V70H8Z" fill="${Y}"/><rect x="8" y="74" width="84" height="12" fill="${Y}"/><circle cx="50" cy="60" r="6" fill="${R}"/><circle cx="26" cy="62" r="4.5" fill="${R}"/><circle cx="74" cy="62" r="4.5" fill="${R}"/>`),
  jester: s('Jester', `<path d="M22 62C20 38 12 30 6 32C14 12 36 14 44 34L50 12L56 34C64 14 86 12 94 32C88 30 80 38 78 62Z" fill="${R}"/><circle cx="7" cy="35" r="6" fill="${Y}"/><circle cx="50" cy="10" r="6" fill="${Y}"/><circle cx="93" cy="35" r="6" fill="${Y}"/><rect x="20" y="65" width="60" height="11" rx="4" fill="${Y}"/>`),
  bolt: s('Bolt', `<path d="M60 4L20 56H46L38 96L80 40H54Z" fill="${Y}"/>`),
  heart: s('Heart', `<path d="M50 90C10 62 4 44 8 30C14 8 42 8 50 30C58 8 86 8 92 30C96 44 90 62 50 90Z" fill="${R}"/>`),
  paw: s('Paw', `<ellipse cx="50" cy="68" rx="25" ry="21" fill="${K}"/><ellipse cx="17" cy="45" rx="10" ry="13" fill="${K}"/><ellipse cx="38" cy="24" rx="10" ry="14" fill="${K}"/><ellipse cx="62" cy="24" rx="10" ry="14" fill="${K}"/><ellipse cx="83" cy="45" rx="10" ry="13" fill="${K}"/>`),
  moon: s('Moon and star', `<path d="M62 8A44 44 0 1 0 92 66A36 36 0 1 1 62 8Z" fill="${U}"/><polygon points="72,22 76,34 89,34 79,42 83,54 72,46 61,54 65,42 55,34 68,34" fill="${Y}"/>`),
  pine: s('Pine tree', `<path d="M50 4L74 34H62L82 60H66L90 84H10L34 60H18L38 34H26Z" fill="#2e9d4e"/><rect x="43" y="84" width="14" height="13" fill="${B}"/>`),
  dice: s('Die', `<rect x="12" y="12" width="76" height="76" rx="14" fill="${R}"/>${[[31, 31], [69, 31], [50, 50], [31, 69], [69, 69]].map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="8" fill="#f1f1ee"/>`).join('')}`),
  tiles: s('Lucky tiles', `<rect x="10" y="22" width="34" height="56" rx="6" fill="${U}"/><rect x="56" y="22" width="34" height="56" rx="6" fill="${R}"/><circle cx="27" cy="42" r="8" fill="#f1f1ee"/><rect x="66" y="35" width="14" height="14" fill="#f1f1ee"/>`),
};
