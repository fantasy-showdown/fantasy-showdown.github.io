// Monogram maker. Everything is drawn around (0,0) inside a circle of radius 50, y up; the caller scales it.
import { textContours, bounds } from './geo.js?v=29';
export const MSTYLES = { classic: 'Classic', block: 'Even', round: 'Circle', split: 'Split name', seal: 'Seal' };
export const MFRAMES = { ring: 'Ring', double: 'Double ring', diamond: 'Diamond', none: 'None' };
export const MWHO = { family: 'Family', couple: 'Couple', person: 'One person' };
export const MONO0 = { who: 'family', a: '', b: '', c: 'Weinberg', name: 'WEINBERG', est: 'EST. 2027', style: 'classic', font: 'serif', frame: 'ring', ink: 'cream', frameColor: 'cream', fill: 'none' };
const one = s => [...String(s || '').trim()].slice(0, 1).join('').toUpperCase();
// letters in reading order, and which one is the big one
export function letters(m) {
  const a = one(m.a), b = one(m.b), c = one(m.c); let l;
  if (m.who === 'family') l = [c || one(m.name)];
  else if (m.style === 'block' && m.who === 'person') l = [a, b, c]; // even letters read in name order
  else l = m.who === 'couple' ? [a, c, b] : [a, c, b]; // the last name goes in the middle
  l = l.filter(Boolean); return { l, big: l.length === 3 && !(m.style === 'block' && m.who === 'person') ? 1 : -1 };
}
const circ = (r, n = 96) => Array.from({ length: n }, (_, i) => [r * Math.cos(i / n * 2 * Math.PI), r * Math.sin(i / n * 2 * Math.PI)]);
const dia = r => [[r, 0], [0, r], [-r, 0], [0, -r]], rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
const place = (t, f) => t.map(r => r.map(f)), L = (contours, fil, grow) => ({ rule: 'NonZero', contours, fil, grow }), T = .13;
const glyph = (ch, font) => { const t = textContours(ch, font); if (!t.length) return null; const b = bounds(t); return { t: place(t, ([x, y]) => [x - (b.x0 + b.x1) / 2, y - (b.y0 + b.y1) / 2]), w: b.w, h: b.h }; };
const fine = r => r.flatMap((p, i) => { const q = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .06)); return Array.from({ length: n }, (_, j) => [p[0] + (q[0] - p[0]) * j / n, p[1] + (q[1] - p[1]) * j / n]); });
function word(text, font, w, h) { const g = glyph(text, font); if (!g) return []; const k = Math.min(w / g.w, h / g.h); return place(g.t, ([x, y]) => [x * k, y * k]); }
function arcText(text, font, r, h, max, below) { // letters along a circle, centered at the top or the bottom
  const gs = [...text].map(ch => { const t = textContours(ch, font); if (!t.length) return { w: .32 }; const b = bounds(t); return { t: place(t, ([x, y]) => [x - (b.x0 + b.x1) / 2, y - .5]), w: b.w }; }), gap = .16, tot = gs.reduce((a, g) => a + g.w + gap, -gap);
  const k = Math.min(h, max * r / tot), out = []; let s = -tot / 2; gs.forEach(g => { const a = (s + g.w / 2) * k / r; s += g.w + gap; if (!g.t) return; const q = below ? a : -a, C = Math.cos(q), S = Math.sin(q), R = below ? -r : r; out.push(...place(g.t, ([x, y]) => { const u = x * k, v = y * k + R; return [u * C - v * S, u * S + v * C]; })); });
  return { c: out, h: k };
}
export function monoLayers(m, cut) { // -> {layers, min: smallest letter height as a share of the full width}
  const out = [], ink = m.ink, fill = cut || m.fill === 'none' ? 'none' : m.fill, fr = m.frame, { l, big } = letters(m), name = String(m.name || '').trim().toUpperCase(), est = String(m.est || '').trim().toUpperCase(); let min = 1;
  const seal = m.style === 'seal', edge = seal && (fr === 'none' || fr === 'diamond') ? 'ring' : fr, shape = edge === 'diamond' ? dia : circ;
  if (edge !== 'none') { const w = edge === 'diamond' ? 5.5 : 3.6; out.push(L([shape(50)], m.frameColor), L([shape(50 - w)], fill)); if (edge === 'double') out.push(L([circ(44)], m.frameColor), L([circ(42)], fill)); }
  else if (m.fill !== 'none' && !cut) out.push(L([circ(50)], fill));
  let R = edge === 'none' ? (m.fill !== 'none' && !cut ? 45 : 50) : edge === 'ring' ? 42.5 : edge === 'double' ? 38.5 : 43, cx = 0;
  if (seal) {
    const top = arcText(name || l.join(''), m.font, R - 5, 8.4, est ? 3.6 : 4.6, false); out.push(L(top.c, ink, T)); min = Math.min(min, top.h / 100);
    if (est) { const b = arcText(est, m.font, R - 5, 8.4, 1.7, true); out.push(L(b.c, ink, T)); min = Math.min(min, b.h / 100); }
    R -= 12; out.push(L([circ(R)], m.frameColor), L([circ(R - 1.8)], fill)); R -= 4;
  }
  if (!l.length) return { layers: out, min };
  if (m.style === 'round' && l.length > 1) { // letters bent to fill the circle
    const n = l.length, g = .07, w = (1.88 - g * (n - 1)) / n; l.forEach((ch, i) => { const q = glyph(ch, m.font); if (!q) return; const x0 = -.94 + i * (w + g); out.push(L(q.t.map(r => fine(r).map(([x, y]) => { const u = x0 + (x / q.w + .5) * w, v = y / q.h * 2 * .97; return [u * R, v * Math.sqrt(Math.max(0, 1 - u * u)) * R]; })), ink, T)); });
    return { layers: out, min: Math.min(min, .4) };
  }
  if (m.style === 'split' && name) {
    const q = glyph(l.length === 1 ? l[0] : l[big < 0 ? 0 : big], m.font), W = edge === 'diamond' ? 62 : R * 1.86, H = edge === 'diamond' ? 56 : R * 1.72, k = Math.min(H / q.h, R * 1.3 / q.w), nm = word(name, m.font, W, 13), nb = bounds(nm); out.push(L(place(q.t, ([x, y]) => [x * k, y * k]), ink, T), L([rect(Math.max(nb.w, q.w * k) + 4, nb.h + 6)], fill), L(nm, ink, T)); return { layers: out, min: Math.min(min, nb.h / 100) };
  }
  const gs = l.map((ch, i) => ({ ...glyph(ch, m.font), k: big < 0 || i === big ? 1 : .62 })).filter(q => q.t), gap = .1, tot = gs.reduce((a, q) => a + q.w * q.k + gap, -gap), all = []; cx = -tot / 2;
  gs.forEach(q => { const x0 = cx + q.w * q.k / 2; cx += q.w * q.k + gap; all.push(...place(q.t, ([x, y]) => [x * q.k + x0, y * q.k])); });
  const far = Math.max(...all.flat().map(([x, y]) => edge === 'diamond' ? Math.abs(x) + Math.abs(y) : Math.hypot(x, y))), k = Math.min(R / far, 78); out.push(L(place(all, ([x, y]) => [x * k, y * k]), ink, T));
  return { layers: out, min: Math.min(min, Math.min(...gs.map(q => q.k * q.h)) * k / 100) };
}
