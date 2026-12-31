// Word maker: turns typed words into rows of lettered tiles. Units are arbitrary, y points up; the caller scales the result.
import { textContours, bounds } from './geo.js?v=20';
export const SHAPES = { tile: 'Game tile', square: 'Square', hex: 'Hexagon', round: 'Circle', none: 'Letters only' };
export const LAYS = { bounce: 'Bouncy', straight: 'Straight', arch: 'Arch', wave: 'Wave' };
export const TW0 = { text: 'RUMMY', font: 'college', shape: 'tile', lay: 'bounce', color: 'white', cols: ['orange', 'burg'], edge: false, edgeColor: 'black', dots: true, gap: 6, ov: {} };
const DIM = { tile: [44, 64], square: [52, 52], hex: [55.4, 64], round: [58, 58], none: [0, 46] };
const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
function outline(shape, g) {
  const [w, h] = DIM[shape], x = w / 2 + g, y = h / 2 + g;
  if (shape === 'round') return arc(0, 0, x, 0, 354, 59);
  if (shape === 'hex') { const R = 32 + g * 1.155, r = 5 + g; return Array.from({ length: 6 }, (_, i) => { const a = (30 + i * 60) * Math.PI / 180, d = R - r / Math.cos(Math.PI / 6); return arc(d * Math.cos(a), d * Math.sin(a), r, i * 60, 60 + i * 60, 6); }).flat(); }
  const r = 7 + g; return [...arc(x - r, y - r, r, 0, 90, 8), ...arc(r - x, y - r, r, 90, 180, 8), ...arc(r - x, r - y, r, 180, 270, 8), ...arc(x - r, r - y, r, 270, 360, 8)];
}
// one entry per printable character, with its place in the text (used for single-tile changes)
export function chars(text) { const out = []; let line = 0; [...text].forEach((ch, i) => { if (ch === '\n') line++; else out.push({ ch, i, line, blank: /\s/.test(ch) }); }); return out; }
// keep single-tile changes on their own letters while the words are edited
export function shiftOv(ov, was, now) {
  const a = [...was], b = [...now]; let p = 0, s = 0; while (p < a.length && p < b.length && a[p] === b[p]) p++;
  while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
  const out = {}, same = a.length === b.length; Object.entries(ov).forEach(([k, v]) => { k = +k; if (k < p || same) out[k] = v; else if (k >= a.length - s) out[k + b.length - a.length] = v; }); return out;
}
// art(key) returns [{contours, rule, clips, fil}] for a symbol; cut = engraved, so letters stay raised inside the tile
export function tileLayers(tw, art, cut) {
  const solid = tw.shape === 'none', [W, H] = DIM[tw.shape], dots = tw.dots && !solid && tw.shape !== 'round', out = [], items = []; let n = 0;
  const box = solid ? 1e9 : tw.shape === 'hex' ? 42 : tw.shape === 'round' ? 40 : W - 8, cap = solid ? 46 : dots ? (tw.shape === 'tile' ? 34 : 29) : tw.shape === 'tile' ? 40 : 34, up = dots ? 6 : 0;
  for (const c of chars(tw.text)) {
    if (c.blank) { items.push({ ...c, w: solid ? 20 : W * .55 }); continue; }
    const o = tw.ov[c.i] || {}, ink = o.l || tw.cols[n++ % tw.cols.length], sym = o.sym && art(o.sym); let parts;
    if (sym && sym.length) { const b = bounds(sym.flatMap(l => l.contours)), k = Math.min(solid ? 1e9 : box, cap * 1.12) / Math.max(b.w, b.h), f = ([x, y]) => [(x - (b.x0 + b.x1) / 2) * k, (y - (b.y0 + b.y1) / 2) * k + up]; parts = sym.map(l => ({ ...l, contours: l.contours.map(r => r.map(f)), clips: (l.clips || []).map(q => q.map(r => r.map(f))) })); }
    else { const t = textContours(c.ch, tw.font); if (!t.length) continue; const b = bounds(t), low = b.y0 < -.12 || b.y1 > 1.15 || b.y1 < .9, my = solid ? .5 : low ? (b.y0 + b.y1) / 2 : .5, ky = cap / Math.max(1, solid ? 1 : b.h), kx = Math.min(ky, box / b.w); parts = [{ rule: 'NonZero', fil: ink, contours: t.map(r => r.map(([x, y]) => [(x - (b.x0 + b.x1) / 2) * kx, (y - my) * ky + up])) }]; }
    const bb = bounds(parts.flatMap(l => l.contours)); items.push({ ...c, parts, ink, body: o.c || tw.color, w: solid ? bb.w : W });
  }
  const lines = []; items.forEach(q => { (lines[q.line] = lines[q.line] || []).push(q); });
  const wide = lines.map(l => l.reduce((a, q) => a + q.w + tw.gap, -tw.gap)), max = Math.max(1, ...wide.filter(Number.isFinite)), R = Math.max(max / 1.05, H * 1.6), pitch = H + Math.max(tw.gap, 4) + (tw.lay === 'bounce' ? 8 : 0); let j = 0;
  lines.forEach((l, li) => { let x = -wide[li] / 2; l.forEach(q => {
    const cx = x + q.w / 2, y0 = -li * pitch; x += q.w + tw.gap; if (q.blank) return; let px = cx, py = y0, a = 0;
    if (tw.lay === 'bounce') { a = [-7, 4, -3, 6, -5, 3][j % 6]; py += [0, 5, 0, 4, -1, 3][j % 6]; } else if (tw.lay === 'arch') { const r = R + y0, t = cx / R; px = r * Math.sin(t); py = r * Math.cos(t) - R; a = -t * 180 / Math.PI; } else if (tw.lay === 'wave') { const t = cx / (max || 1) * Math.PI * 2; py += Math.sin(t) * H * .16; a = Math.cos(t) * 8; } j++;
    const C = Math.cos(a * Math.PI / 180), S = Math.sin(a * Math.PI / 180), mv = r => r.map(([u, v]) => [px + u * C - v * S, py + u * S + v * C]);
    if (!solid) { if (tw.edge && !cut) out.push({ rule: 'NonZero', fil: tw.edgeColor, contours: [mv(outline(tw.shape, 2.6))] }); out.push({ rule: 'NonZero', fil: q.body, contours: [mv(outline(tw.shape, 0))] }); }
    const ink = f => cut && !solid ? 'none' : f;
    q.parts.forEach(p => out.push({ ...p, fil: ink(p.fil), contours: p.contours.map(mv), clips: (p.clips || []).map(k => k.map(mv)) }));
    if (dots) out.push({ rule: 'NonZero', fil: ink(q.ink), contours: [mv(arc(0, -H / 2 + (tw.shape === 'hex' ? 11 : 9), 3.4, 0, 345, 23))] });
  }); });
  return out;
}
