import Module from './manifold.js?v=31';
import wasmB64 from './manifold-wasm.js?v=31';
import { makeGeo, playM, textContours, FONT_LIST, fitOf, dims, L } from './geo.js?v=31';
import { parseSVG } from './svg.js?v=31';
import { SYMBOLS } from './symbols.js?v=31';
import { SHAPES, LAYS, TW0, chars, shiftOv, tileLayers } from './tiles.js?v=31';
import { MSTYLES, MFRAMES, MWHO, MONO0, monoLayers, letters } from './mono.js?v=31';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'rack-box-designer-v1', BED = 256;
const clone = o => JSON.parse(JSON.stringify(o));

/* ================= state ================= */
const PALETTE = [['black', 'Black', '#1b1b1d'], ['white', 'White', '#f1f1ee'], ['gray', 'Gray', '#8a8d91'], ['silver', 'Silver', '#b9bcc2'], ['red', 'Red', '#d02b2b'], ['rasp', 'Raspberry Red', '#b3123f'], ['burg', 'Burgundy', '#7a1f3a'], ['orange', 'Orange', '#f2711c'], ['yellow', 'Yellow', '#f6d02c'], ['gold', 'Gold', '#d6a935'], ['lime', 'Lime Green', '#8fd13f'], ['green', 'Green', '#2e9d4e'], ['teal', 'Teal', '#1b9aa0'], ['sky', 'Sky Blue', '#5bb6e8'], ['blue', 'Blue', '#2358c7'], ['navy', 'Navy', '#1c2a5e'], ['purple', 'Purple', '#6f3fb0'], ['pink', 'Pink', '#ee7fb0'], ['brown', 'Brown', '#7a5233'], ['beige', 'Beige', '#d9c7a4']].map(([id, name, hex]) => ({ id, name, hex }));
// Inland two-color spools: both colors run side by side through the strand. Names are Inland's, screen colors are estimates.
const DUALS = [
  ...[['Black-Silver', '#232326', '#c3c6cb'], ['Blue-Green', '#2166c9', '#2fb36a'], ['Blue-Silver', '#2b63c6', '#c3c8d0'], ['Blue-Yellow', '#2763cc', '#eccb3c'], ['Gold-Gray', '#d2a441', '#83868c'], ['Gold-Magenta', '#d6a63e', '#bf2b78'], ['Gold-Purple', '#d6a63e', '#7340b4'], ['Gold-Silver', '#d6a63e', '#c3c6cb'], ['Gray-Green', '#85898f', '#35a35c'], ['Lime-Magenta', '#9bd23f', '#c62f82']].map(a => [...a, 'silk']),
  ...[['Black-Orange', '#242426', '#e56f27'], ['Black-Red', '#242426', '#c02f30'], ['Black-White', '#2a2a2c', '#e6e5e0'], ['Blue-Light Blue', '#2a5cb8', '#86bfe4'], ['Blue-Red', '#2a5cb8', '#c33638'], ['Gray-Orange', '#85888c', '#e0762f'], ['Gray-Purple', '#85888c', '#7a4fae'], ['Green-Brown', '#3c8a4c', '#7c5637']].map(a => [...a, 'matte']),
].map(([n, hex, hex2, fin]) => ({ id: `d-${fin}-${n.toLowerCase().replace(/\W+/g, '-')}`, name: n, hex, hex2, fin }));
PALETTE.push({ id: 'cream', name: 'Cream', hex: '#ece2cd' }, ...DUALS);
const solids = () => { const q = st.palette.filter(p => !p.hex2); return q.length ? q : st.palette; };
const paint = q => q.hex2 ? `linear-gradient(120deg,${q.hex} 46%,${q.hex2} 54%)` : q.hex;
const PATS = { none: 'None', chevron: 'Chevrons', checker: 'Checkerboard', diag: 'Diagonal', hex: 'Hexagons' };
const TOPS = { none: 'Border only', chevron: 'Chevrons', herring: 'Herringbone', points: 'Game board', diamond: 'Diamonds', sun: 'Sunburst', deco: 'Deco fans', checker: 'Checkers', hex: 'Hexagons', stripes: 'Club stripes', frames: 'Frames', diag: 'Diagonal' };
const BORDERS = { line: 'Line', double: 'Double line', notch: 'Notched corners', round: 'Round corners' }, EDGEN = { crisp: 'Crisp', soft: 'Soft', round: 'Round' };
const thumbs = {}, thumb = (t, bg0, c0, bd0) => { if (!G) return ''; if (thumbs[t] === undefined) { G.begin(); try { thumbs[t] = G.patThumb(t); } catch (e) { thumbs[t] = ''; } G.end(); } const bg = fil(bg0 || (st.face.on ? st.face.color : st.racks[1])).hex, c = fil(c0 || st.pat.color).hex; return `<svg viewBox="0 0 200 116" aria-hidden="true"><rect width="200" height="116" rx="5" fill="${bg}"/><rect x="3" y="3" width="194" height="110" fill="none" stroke="${c0 ? (bd0 ? c : bg) : st.trim.on ? fil(st.trim.color).hex : bg}" stroke-width="2"/><path fill="${c}" fill-rule="evenodd" d="${thumbs[t]}"/></svg>`; };
const UPS = { insert: 'Slide-in strip', color: 'Printed in color', press: 'Pressed in' };
const ENDS = { same: 'Match the sides', edge: 'Frame', pin: 'Pinstripes', both: 'Frame + pinstripes', rim: 'Tray border', chevron: 'Chevrons', herring: 'Herringbone', diamond: 'Diamonds', checker: 'Checkerboard', diag: 'Diagonal', hex: 'Hexagons', none: 'No lines' };
const SPLITS = { tb: 'Top and bottom', diag: 'Checkered trays' };
const LAYT = { classic: 'Classic', frame: 'Framed', card: 'Playing card', badge: 'Cut-out', band: 'Color band' }, TEDGE = { soft: 'Soft', round: 'Round', clip: 'Clipped' }, SUIT0 = ['circle', 'diamond', 'triangle', 'square'];
const SUITS = { circle: 'Circle', diamond: 'Diamond', triangle: 'Triangle', square: 'Square', star: 'Star', heart: 'Heart', spade: 'Spade', club: 'Club', hex: 'Hexagon', moon: 'Moon', drop: 'Drop', leaf: 'Leaf', flower: 'Flower', plus: 'Plus', crown: 'Crown', bolt: 'Bolt' };
const RINGS = { none: 'No ring', double: 'Double ring', flow: 'Single ring', deep: 'Single ring, deep lip' };
const slot = o => ({ kind: 'none', svg: '', name: '', text: '', font: 'college', color: 'orange', size: 40, dx: 0, dy: 0, rot: 0, flip: false, map: {}, ...o });
const star = (a, b) => ({ kind: 'svg', svg: SYMBOLS.star.svg, name: 'Smiling star', size: 16, dy: 5, map: { '#f6d02c': a, '#1b1b1d': b } });
const DEFAULT = {
  v: 5, name: 'Weinberg Workshop 2027', style: 'slim', hidden: { on: true, style: 'hex', color: 'orange', flutes: false, side: 'burg' }, insert: { type: 'bucket', color: 'orange' }, caps: { on: true, color: 'orange', joint: false }, band: { on: false, color: 'orange', w: 65, gap: 0.35 }, palette: PALETTE, racks: ['burg', 'burg', 'burg', 'burg'], tile: 'white', suits: ['black', 'red', 'blue', 'orange'],
  trim: { on: true, color: 'orange', w: 4, mid: false, midW: 14 }, pat: { type: 'none', color: 'white', size: 14 }, sidePat: { type: 'none', color: 'black', size: 12 }, seam: { on: false, w: 2, up: 'insert' }, duo: { on: false, color: 'cream', split: 'tb' }, endPat: { type: 'same' }, tileBack: { on: false, color: 'purple', mm: 2 }, backPat: { type: 'none', color: 'white', size: 5, border: true }, paint: 'none', face: { on: false, color: 'burg' }, num: { font: 'bold', size: 10, pips: true }, fit: { tileT: 5, magD: 6, magH: 3, gap: 0.25 }, perPlate: 2,
  art: {
    top: slot({ kind: 'text', text: 'W', size: 58 }), bottom: slot({ size: 58 }), front: slot({ kind: 'text', text: 'WEINBERG WORKSHOP 2027', size: 9, dy: -14 }), back: slot({ size: 40, dy: 0 }), band: slot({ kind: 'text', text: 'WEINBERG', size: 14 }), cap: slot({ kind: 'text', text: 'W', size: 38, color: 'white' }),
    j1: slot(star('black', 'none')), j2: slot(star('red', 'none')), tback: slot({ kind: 'text', text: 'W', size: 11, color: 'burg' }),
  },
};
const SLOTS = {
  top: { label: 'Top', max: 200, r: 100 }, bottom: { label: 'Bottom', max: 200, r: 100 }, front: { label: 'Front', max: 200, r: 100, cut: 1 }, back: { label: 'Back', max: 200, r: 100, cut: 1 },
  band: { label: 'The band', max: 120, r: 60, cut: 1 },
  cap: { label: 'the end caps', max: 140, r: 50 },
  j1: { label: 'Joker 1', max: 30, r: 14 }, j2: { label: 'Joker 2', max: 30, r: 14 }, tback: { label: 'Tile backs', max: 30, r: 14 },
};
function normMono(t, ok) {
  t = t && typeof t === 'object' ? t : {}; const str = (k, n) => typeof t[k] === 'string' ? t[k].slice(0, n) : MONO0[k], pick = (k, o) => o[t[k]] ? t[k] : MONO0[k];
  return { who: pick('who', MWHO), a: str('a', 20), b: str('b', 20), c: str('c', 20), name: str('name', 22), est: str('est', 16), style: pick('style', MSTYLES), frame: pick('frame', MFRAMES), font: FONT_LIST.some(f => f.id === t.font) ? t.font : MONO0.font, ink: ok(t.ink, MONO0.ink), frameColor: ok(t.frameColor, MONO0.frameColor), fill: t.fill && t.fill !== 'none' ? ok(t.fill, 'white') : 'none' };
}
function normTw(t, ok) {
  t = t && typeof t === 'object' ? t : {}; const text = typeof t.text === 'string' ? t.text.slice(0, 40) : TW0.text, ov = {}, g = Number(t.gap);
  Object.entries(t.ov && typeof t.ov === 'object' ? t.ov : {}).forEach(([i, v]) => { if (!/^\d{1,2}$/.test(i) || !v || typeof v !== 'object') return; const o = {}; if (v.c) o.c = ok(v.c, 'white'); if (v.l) o.l = ok(v.l, 'orange'); if (typeof v.sym === 'string' && v.sym) o.sym = v.sym; if (Object.keys(o).length) ov[i] = o; });
  return { text, font: FONT_LIST.some(f => f.id === t.font) ? t.font : TW0.font, shape: SHAPES[t.shape] ? t.shape : TW0.shape, lay: LAYS[t.lay] ? t.lay : TW0.lay, color: ok(t.color, TW0.color), cols: (Array.isArray(t.cols) && t.cols.length ? t.cols : TW0.cols).slice(0, 4).map(c => ok(c, 'orange')), edge: !!t.edge, edgeColor: ok(t.edgeColor, TW0.edgeColor), dots: t.dots === undefined ? TW0.dots : !!t.dots, gap: Number.isFinite(g) ? Math.min(30, Math.max(2, g)) : TW0.gap, ov };
}
function normalize(s) { // fill gaps, drop unknown shapes, so older or hand-edited files still open
  const d = clone(DEFAULT); if (!s || typeof s !== 'object') s = DEFAULT;
  const num = (v, a, b, f) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : f; }, o = d;
  if (Array.isArray(s.palette) && s.palette.length) o.palette = s.palette.filter(p => p && /^[\w-]+$/.test(p.id) && /^#[0-9a-f]{6}$/i.test(p.hex)).map(p => ({ id: p.id, name: String(p.name || p.id).slice(0, 30), hex: p.hex.toLowerCase(), ...(/^#[0-9a-f]{6}$/i.test(p.hex2) ? { hex2: p.hex2.toLowerCase(), fin: p.fin === 'matte' ? 'matte' : 'silk' } : {}) }));
  if (s !== DEFAULT && !((+s.v || 0) >= 5)) [PALETTE.find(q => q.id === 'cream'), ...DUALS].forEach(q => { if (!o.palette.some(x => x.id === q.id)) o.palette.push({ ...q }); }); // designs saved before two-color spools existed
  if (!o.palette.length) o.palette = clone(PALETTE);
  const ok = (id, f) => o.palette.some(p => p.id === id) ? id : (o.palette.some(p => p.id === f) ? f : o.palette[0].id);
  o.name = String(s.name || o.name).slice(0, 60); o.style = s.style === 'slim' ? 'slim' : 'classic'; // designs saved before styles existed were the square box
  o.insert = { type: s.insert && ['tray', 'bucket'].includes(s.insert.type) ? s.insert.type : 'bag', color: ok(s.insert && s.insert.color, 'orange') };
  o.racks = o.racks.map((f, i) => ok(s.racks && s.racks[i], f)); o.suits = o.suits.map((f, i) => ok(s.suits && s.suits[i], f)); o.tile = ok(s.tile, o.tile);
  const hd = s.hidden || {}; o.hidden = { on: !!hd.on, style: ['hex', 'bars', 'stripe', 'panel', 'inside'].includes(hd.style) ? hd.style : 'hex', color: ok(hd.color, 'orange'), flutes: !!hd.flutes, side: ok(hd.side, o.racks[0]), ring: RINGS[hd.ring] ? hd.ring : 'double', lip: hd.lip !== false };
  o.face = { on: !!(s.face && s.face.on), color: ok(s.face && s.face.color, 'burg') };
  o.caps = { on: !!(s.caps && s.caps.on), color: ok(s.caps && s.caps.color, 'orange'), joint: !!(s.caps && s.caps.joint) };
  if (s.band) o.band = { on: !!s.band.on, color: ok(s.band.color, 'orange'), w: num(s.band.w, 40, 80, 65), gap: num(s.band.gap, .15, .8, .35) }; else o.band.color = ok('orange');
  if (s.trim) o.trim = { on: !!s.trim.on, color: ok(s.trim.color, 'orange'), w: num(s.trim.w, 1.5, 12, 4), mid: !!s.trim.mid, midW: num(s.trim.midW, 4, 40, 14), style: BORDERS[s.trim.style] ? s.trim.style : 'line' }; else o.trim.color = ok('orange');
  if (s.pat) o.pat = { type: TOPS[s.pat.type] ? s.pat.type : 'none', color: ok(s.pat.color, 'white'), size: num(s.pat.size, 6, 40, 14) }; else o.pat.color = ok('white');
  o.paint = s.paint && s.paint !== 'none' ? ok(s.paint, 'none') : 'none';
  o.endPat = { type: s.endPat && (ENDS[s.endPat.type]) ? s.endPat.type : 'same' };
  if (s.sidePat) o.sidePat = { type: PATS[s.sidePat.type] || /^(pin|edge|both|eye|rim|loop)$/.test(s.sidePat.type) ? s.sidePat.type : 'none', color: ok(s.sidePat.color, 'black'), size: num(s.sidePat.size, 6, 30, 12) }; else o.sidePat.color = ok('black');
  if (s.num) o.num = { font: FONT_LIST.some(f => f.id === s.num.font) ? s.num.font : 'bold', size: num(s.num.size, 7, 13, 10), pips: s.num.pips !== false, lay: LAYT[s.num.lay] ? s.num.lay : 'classic', pipSize: num(s.num.pipSize, 3.5, 8, 4.6), shapes: [0, 1, 2, 3].map(i => { const v = (s.num.shapes || [])[i]; return typeof v === 'string' && (SUITS[v] || v[0] === '<') ? v : SUIT0[i]; }) };
  if (s.seam) o.seam = { on: !!s.seam.on && o.style === 'slim' && o.hidden.on && /panel|inside/.test(o.hidden.style), w: num(s.seam.w, 1, 4, 2), up: UPS[s.seam.up] ? s.seam.up : 'insert' };
  if (s.duo) o.duo = { on: !!s.duo.on, color: ok(s.duo.color, 'cream'), split: SPLITS[s.duo.split] ? s.duo.split : 'tb' };
  if (s.tileBack) o.tileBack = { on: !!s.tileBack.on, color: ok(s.tileBack.color, 'purple'), mm: num(s.tileBack.mm, 1, 3.6, 2) };
  if (s.backPat) o.backPat = { type: TOPS[s.backPat.type] ? s.backPat.type : 'none', color: ok(s.backPat.color, 'white'), size: num(s.backPat.size, 3, 12, 5), border: s.backPat.border !== false };
  if (s.fit) o.fit = { tileT: num(s.fit.tileT, 4, 6, 5), magD: num(s.fit.magD, 4, 6, 6), magH: num(s.fit.magH, 1, 4, 3), gap: num(s.fit.gap, .1, .5, .25), round: EDGEN[s.fit.round] ? s.fit.round : 'round', tileEdge: TEDGE[s.fit.tileEdge] ? s.fit.tileEdge : 'soft' };
  o.perPlate = Math.min(3, Math.max(1, Math.round(+s.perPlate) || 2));
  for (const k in SLOTS) {
    const a = (s.art && s.art[k]) || o.art[k], m = SLOTS[k], q = o.art[k];
    const map = {}; Object.entries(a.map || {}).forEach(([h, f]) => { if (/^#[0-9a-f]{6}$/i.test(h)) map[h] = f === 'none' ? 'none' : ok(f); });
    o.art[k] = { kind: ['none', 'svg', 'text', 'tiles', 'mono'].includes(a.kind) ? a.kind : 'none', svg: String(a.svg || ''), name: String(a.name || '').slice(0, 60), text: String(a.text || '').slice(0, 120), font: FONT_LIST.some(f => f.id === a.font) ? a.font : 'college', color: ok(a.color, q.color), size: num(a.size, 3, m.max, q.size), dx: num(a.dx, -m.r, m.r, 0), dy: num(a.dy, -m.r, m.r, 0), rot: num(a.rot, -180, 180, 0), flip: !!a.flip, map, tw: normTw(a.tw, ok), mono: normMono(a.mono, ok) };
  }
  return o;
}
let st = normalize((() => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } })());
const ui = { close: 'caps', tab: 'box', side: 'top', joker: 'j1', chip: -1, view: 'box', plate: 0 };
let undo = [], redo = [], last = JSON.stringify(st);
function commit() { // call after every finished change
  const now = JSON.stringify(st); if (now === last) return;
  undo.push(last); if (undo.length > 80) undo.shift(); redo = []; last = now; persist(); syncUndo();
}
function persist() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode or full */ } }
function syncUndo() { $('#undo').disabled = !undo.length; $('#redo').disabled = !redo.length; }
function step(from, to) { if (!from.length) return; to.push(last); last = from.pop(); st = normalize(JSON.parse(last)); persist(); syncUndo(); panel(); draw(); }
const fil = id => st.palette.find(p => p.id === id) || st.palette[0];
const at = (path, v) => { const k = path.split('.'); let o = st; while (k.length > 1) o = o[k.shift()]; if (v !== undefined) o[k[0]] = v; return o[k[0]]; };
let mt = 0;
function msg(t, c = '') { const m = $('#msg'); m.textContent = t; m.className = c; clearTimeout(mt); if (c === 'ok') mt = setTimeout(() => { if (m.className === 'ok') hint(); }, 7000); }

/* ================= art ================= */
const parsed = new Map();
function parse(svg) { if (!parsed.has(svg)) { let r; try { r = parseSVG(svg); } catch (e) { r = { layers: [], warn: [], err: e.message }; } parsed.set(svg, r); if (parsed.size > 60) parsed.delete(parsed.keys().next().value); } return parsed.get(svg); }
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function nearest(hex) { const a = rgb(hex); let b = 1e9, id = solids()[0].id; solids().forEach(p => { const c = rgb(p.hex), m = (a[0] + c[0]) / 2, d = (2 + m / 256) * (a[0] - c[0]) ** 2 + 4 * (a[1] - c[1]) ** 2 + (2 + (255 - m) / 256) * (a[2] - c[2]) ** 2; if (d < b) { b = d; id = p.id; } }); return id; }
const mapped = (s, hex) => s.map[hex] || nearest(hex);
const slotColors = s => s.kind === 'svg' ? [...new Set(parse(s.svg).layers.map(l => l.hex))] : [];
const capMax = () => !isHid() ? 1e9 : st.hidden.style === 'stripe' ? 13 : st.hidden.style === 'panel' ? 64 : 1e9, isBand = () => /stripe|panel/.test(st.hidden.style); // the racing stripe is only 19 mm tall
function slotArt(k) {
  const raw = st.art[k], s = k === 'cap' && raw.size > capMax() && raw.kind !== 'tiles' ? { ...raw, size: capMax() } : raw;
  if (s.kind === 'text' && s.text.trim()) return G.art(s, [{ contours: textContours(s.text, s.font), rule: 'NonZero', fil: s.color }], 'cap');
  if (s.kind === 'tiles') return tilesArt(k);
  if (s.kind === 'mono') return G ? G.art(s, monoLayers(s.mono, SLOTS[k].cut || (k === 'cap' && isHid() && st.hidden.style === 'inside')).layers) : [];
  if (s.kind === 'svg') return G.art(s, parse(s.svg).layers.map(l => ({ ...l, fil: mapped(s, l.hex) })));
  return [];
}
const symArt = key => { const svg = SYMBOLS[key] ? SYMBOLS[key].svg : key[0] === '<' ? key : ''; return svg ? parse(svg).layers.map(l => ({ ...l, fil: nearest(l.hex) })) : []; };
const TALL = k => SLOTS[k].cut ? .2 : SLOTS[k].max > 100 ? .6 : 1.3; // words stay inside this share of their width, so extra lines shrink to fit
function tilesFit(k) { // layers plus the scale that makes them fit
  const s = st.art[k], ls = tileLayers(s.tw, symArt, SLOTS[k].cut); if (!ls.length) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  ls.forEach(l => l.contours.forEach(c => c.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })));
  const w = x1 - x0, h = y1 - y0, q = Math.min(s.size / w, s.size * TALL(k) / h, k === 'cap' ? (capMax() + 2) / h : 1e9); return { ls, q, size: Math.max(w, h) * q };
}
function tilesArt(k) { if (!G) return []; const f = tilesFit(k); return f ? G.art({ ...st.art[k], size: f.size }, f.ls) : []; }
const allArts = () => ({ ...Object.fromEntries(Object.keys(SLOTS).map(k => [k, slotArt(k)])), suits: st.num.shapes.map(v => { if (v[0] !== '<') return null; const l = parse(v).layers; return l.length ? l : null; }) });

/* ================= engine and scenes ================= */
let G = null, T = null;
const mesh = m => { const g = m.getMesh(); return { v: new Float32Array(g.vertProperties), t: new Uint32Array(g.triVerts) }; };
const SUITN = ['Suit 1', 'Suit 2', 'Suit 3', 'Suit 4'];
const suitName = i => fil(st.suits[i]).name;
const INS = { bucket: 'Tile bucket', bag: 'Bag cradle', tray: 'Tile tray' }, isHid = () => st.style === 'slim' && st.hidden.on, HSTYLE = { hex: 'Hexagons', bars: 'Rounded bars', stripe: 'Racing stripe', panel: 'Full ends', inside: 'All inside' }, hasCaps = () => st.style === 'slim' && !isHid() && st.caps.on, tubeOn = () => st.style === 'slim' && !isHid() && st.insert.type === 'bucket', bandOn = () => st.band.on && !isHid(), needRing = () => bandOn() || hasCaps();
const slim = () => st.style === 'slim', perPlate = () => Math.min(st.perPlate, slim() ? 2 : 3); // leaves about 60 mm on the left for the slicer's purge tower
/* two-tone box: some trays swap the main color for a second one, and their lines swap back when they would vanish */
const second = k => st.duo.on && (st.duo.split === 'diag' ? k === 1 || k === 3 : k === 0 || k === 3);
const recol = (k, f) => !second(k) ? f : f === st.racks[1] ? st.duo.color : f === st.duo.color || dim(f, st.duo.color) ? st.racks[1] : f;
const rackFil = k => recol(k, st.racks[k]), rackP = arts => G.rackParts(st, arts).map((ps, k) => ps.map(q => ({ ...q, fil: q.paint ? q.fil : recol(k, q.fil) })));
const inlaid = () => isHid() && st.hidden.style === 'inside' && st.seam.on && st.seam.up === 'insert';
function plateList() { // what goes on each print plate
  const out = [], by = new Map();
  [1, 2, 3, 0].forEach(k => { const c = rackFil(k); if (!by.has(c)) by.set(c, []); by.get(c).push(k); }); // 1+2 share the top art, 3+0 the bottom
  by.forEach(ks => { for (let i = 0; i < ks.length; i += perPlate()) { const g = ks.slice(i, i + perPlate()); out.push({ type: 'rack', racks: g, name: 'Rack' + (g.length > 1 ? 's ' : ' ') + g.map(k => k + 1).join(' and '), file: 'racks_' + g.map(k => k + 1).join('-') }); } });
  if (isHid()) (st.duo.on ? [0, 1] : [null]).forEach(h => { const t = h === null ? '' : ', ' + fil(h ? st.duo.color : st.racks[1]).name, u = h === null ? '' : '_' + (h + 1); if (st.hidden.style !== 'inside') out.push({ type: 'covers', half: h, name: 'Covers' + t, file: 'covers' + u }); out.push({ type: 'strips', half: h, name: 'Strips' + t, file: 'strips' + u }); });
  if (inlaid()) [...new Set([0, 1, 2, 3].map(k => recol(k, st.trim.color)))].forEach((c, i, all) => out.push({ type: 'seam', col: c, name: 'End seam strips' + (all.length > 1 ? ', ' + fil(c).name : ''), file: 'end_seams' + (all.length > 1 ? '_' + (i + 1) : '') }));
  if (isHid()) { /* no insert */ } else if (slim()) out.push({ type: 'insert', name: INS[st.insert.type], file: INS[st.insert.type].toLowerCase().replace(' ', '_') });
  if (hasCaps()) out.push({ type: 'caps', name: 'End caps (2)', file: 'end_caps' });
  if (bandOn()) out.push({ type: 'band', name: 'Band', file: 'band' });
  st.suits.forEach((s, i) => out.push({ type: 'tile', suit: i, name: `${suitName(i)} tiles` + (i < 2 ? ' + joker ' + (i + 1) : ''), file: `tiles_${i + 1}_${suitName(i).toLowerCase().replace(/[^a-z0-9]+/g, '-')}` }));
  return out;
}
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const move = (x, y, z = 0) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const tileTest = () => ({ type: 'tiletest', name: 'Tile test (4 tiles)', file: 'tile_test' });
function buildPlate(p) { // -> [{name, parts:[{fil,name,g}], m}] resting on the bed
  if (p.type === 'tiletest') { // 8 and 12 as they come, 9 and 13 with the top face ironed
    const mk = G.tileMaker(st, allArts()), su = ui.suit || 0; return [8, 12, 9, 13].map((n, i) => ({ name: `Tile ${n}` + (i > 1 ? ', ironed' : ''), set: i > 1 ? { ironing_type: 'top' } : null, parts: mk(n, su).map(q => ({ fil: q.fil, name: q.name, g: mesh(q.m) })), m: move(BED / 2 - 34.5 + i * 23, BED / 2) }));
  }
  if (p.type === 'test') return G.testParts(st).map((ps, i) => ({ name: ps[0].name, parts: ps.map(q => ({ fil: q.fil, name: q.name, g: mesh(q.m) })), m: isHid() ? move(BED / 2 - 48 + (i % 2) * 52, BED / 2 - 34 + (i >> 1) * 38) : move(BED / 2 - 62 + i * 68, BED / 2 - 16) }));
  const W = dims(fitOf(st)).W;
  if (p.type === 'insert') { const tube = st.insert.type === 'bucket', m = tube ? G.insert(st).transform(G.standM(st)) : G.insert(st), b = m.boundingBox(); return [{ name: p.name, parts: [{ fil: st.insert.color, name: 'insert', g: mesh(m) }], m: move(BED / 2 - (b.min[0] + b.max[0]) / 2, tube ? BED / 2 - (b.min[1] + b.max[1]) / 2 : (BED - L) / 2, -b.min[2]) }]; }
  if (p.type === 'covers' || p.type === 'strips') { // every piece lies on its show face
    const C = G.hideCovers(st, slotArt('cap')), F = G.frame, col = st.hidden.color, list = [], one = (n, m, k) => list.push([n, [{ fil: col, name: n, m }], k]);
    const up = F([0, 0, 1], [0, 1, 0], [-1, 0, 0], [0, 0, 0]), S = G.standM(st), turn = F([0, 1, 0], [-1, 0, 0], [0, 0, 1], [0, 0, 0]);
    if (p.type === 'covers') {
      for (let i = 0; i < 8; i++) list.push(['End piece ' + (i + 1), C.ends[i % 4].map(a => ({ ...a, m: a.m.transform(S) })), i < 4 ? i : 7 - i]);
      if (!isBand()) { const two = C.side.transform(up).transform(turn).decompose(); for (let n = 0; n < 8; n++) one('Side piece ' + (n + 1), two[n % 2], n >> 1); }
    } else for (let k = 0; k < 4; k++) { list.push(['Shelf strip ' + (k + 1), [{ fil: C.sideFil || col, name: 'Shelf strip', m: C.shelf }], k]); if (C.back) one('Back strip ' + (k + 1), C.back.transform(G.backInv()), k); if (isBand()) list.push(['Side stripe ' + (k + 1), [{ fil: C.sideFil, name: 'Side stripe', m: C.side.transform(up) }, ...C.sideInk.map(q => ({ fil: q.fil, name: 'Pattern', m: q.m.transform(up) }))], k]); }
    let x = 62, y = 10, row = 0; // rows from the front, clear of the purge tower on the left
    return list.filter(q => p.half === null || p.half === undefined || +second(q[2]) === p.half).map(([name, ps, k]) => {
      const parts = ps.map(a => ({ ...a, fil: recol(k, a.fil) }));
      const bs = parts.map(a => a.m.boundingBox()), lo = [0, 1, 2].map(i => Math.min(...bs.map(b => b.min[i]))), hi = [0, 1].map(i => Math.max(...bs.map(b => b.max[i]))), w = hi[0] - lo[0], d = hi[1] - lo[1];
      if (x + w > 252) { x = 62; y += row + 3; row = 0; } const m = move(x - lo[0], y - lo[1], -lo[2]); x += w + 3; row = Math.max(row, d);
      return { name, parts: parts.map(a => ({ fil: a.fil, name: a.name, g: mesh(a.m) })), m };
    });
  }
  if (p.type === 'seam') { // on the face that meets the next tray, show edge on the side
    const two = G.seamInserts(st).map(m => m.transform(G.frame([0, 0, -1], [0, 1, 0], [1, 0, 0], [0, 0, 0]))), ks = [0, 1, 2, 3].filter(k => recol(k, st.trim.color) === p.col);
    return ks.flatMap(k => two.map((m, e) => [k, e, m])).map(([k, e, m], i) => { const b = m.boundingBox(); return { name: `End seam strip ${k + 1}${e ? 'b' : 'a'}`, parts: [{ fil: p.col, name: 'End seam strip', g: mesh(m) }], m: move(BED / 2 - 48 + (i % 2) * 50 - b.min[0], BED / 2 - 24 + (i >> 1) * 12 - b.min[1], -b.min[2]) }; });
  }
  if (p.type === 'caps') { // both on their art face, side by side
    const d = dims(fitOf(st)), ps = G.endCap(st, slotArt('cap')), up = G.standM(st), fl = st.fit.magH + 1.6, g = ps.map(q => ({ fil: q.fil, name: q.name, g: mesh(q.m.transform(up)) }));
    return [0, 1].map(i => ({ name: 'End cap ' + (i + 1), parts: g, m: move(BED / 2 - d.W, BED / 2 + (i ? 7 : -2 * d.H - 7), fl) }));
  }
  if (p.type === 'band' || p.type === 'ring') {
    const ring = p.type === 'ring', w = ring ? 6 : st.band.w, B = G.band(st, slotArt('band'), w), d = dims(fitOf(st));
    return [{ name: p.name, parts: [{ fil: ring && !st.band.on ? st.caps.color : st.band.color, name: 'band', g: mesh(B.m.transform(G.standM(st))) }], m: move(BED / 2 - d.W, BED / 2 - d.H, w / 2) }];
  }
  const arts = allArts();
  if (p.type === 'rack') {
    const R = rackP(arts), n = p.racks.length, w = W + 8;
    return p.racks.map((k, i) => ({ name: 'Rack ' + (k + 1), parts: R[k].filter(q => !q.ghost).map(q => ({ fil: q.fil, name: q.name, g: mesh(q.m.transform(G.printM(k, st))) })), m: move(Math.max(BED / 2 - n * w / 2 + 4, Math.min(62, BED - 6 - n * w + 8)) + i * w, (BED - L) / 2) }));
  }
  const mk = G.tileMaker(st, arts), list = []; for (let n = 1; n <= 13; n++) list.push(n, n); if (p.suit < 2) list.push('j' + (p.suit + 1));
  const made = new Map();
  return list.map((n, i) => {
    if (!made.has(n)) made.set(n, mk(n, p.suit).map(q => ({ fil: q.fil, name: q.name, g: mesh(q.m) })));
    return { name: typeof n === 'string' ? 'Joker' : `${suitName(p.suit)} ${n}`, parts: made.get(n), m: move(BED / 2 + (i % 9 - 4) * 23, BED / 2 + (1 - Math.floor(i / 9)) * 33) };
  });
}
function scene() { // -> {items:[{parts,m}], bed}
  const v = ui.view;
  if (v === 'plates') { const l = plateList(); ui.plate = Math.min(ui.plate, l.length - 1); return { items: buildPlate(l[ui.plate]), bed: true }; }
  const arts = allArts(), ex = q => q.map(p => ({ fil: p.fil, ghost: p.ghost && !p.paint, g: mesh(p.m) }));
  const coverItems = (A, place, only) => { // covers sitting on each rack
    const C = G.hideCovers(st, A.cap), own = [C.side, C.shelf, C.back].filter(Boolean).map(m => ({ fil: C.sideFil || st.hidden.color, g: mesh(m) })).concat((C.sideInk || []).map(q => ({ fil: q.fil, g: mesh(q.m) }))), E = C.ends.map(ex), res = []; if (inlaid()) own.push(...G.seamInserts(st).map(m => ({ fil: st.trim.color, g: mesh(m) })));
    for (let k = 0; k < (only ? 1 : 4); k++) { const P = G.placeM(st, k), tint = ps => ps.map(x => ({ ...x, fil: recol(k, x.fil) })), q = [{ parts: tint(own), m: place(k, P) }]; if (E.length) q.push({ parts: tint(E[k]), m: place(k, G.capM(st, 0)) }, { parts: tint(E[G.FAR[k]]), m: place(k, G.capM(st, 1)) }); res.push(q); }
    return res;
  };
  const bandParts = () => { const B = G.band(st, arts.band); return [{ fil: st.band.color, g: mesh(B.m) }, ...B.ghosts.map(m => ({ fil: st.band.color, ghost: true, g: mesh(m) }))]; };
  if (v === 'box' || v === 'open') {
    const R = rackP(arts), o = v === 'open', d = o ? 24 : 0, up = o && slim() ? (isHid() ? 36 : 62) : d, dn = o && slim() ? (isHid() ? 20 : 34) : d, off = [[-d, 0, -dn], [-d, 0, up], [d, 0, up], [d, 0, -dn]];
    const items = R.map((ps, k) => ({ parts: ex(ps), m: mul(move(...off[k]), G.placeM(st, k)) }));
    if (bandOn()) items.push({ parts: bandParts(), m: move(0, o ? (hasCaps() ? -125 : -80) : L / 2) });
    if (isHid()) coverItems(arts, (k, m) => mul(move(...off[k]), m)).forEach(q => items.push(...q));
    if (hasCaps()) { const ps = ex(G.endCap(st, arts.cap)), y = o ? 58 : 0; items.push({ parts: ps, m: mul(move(0, -y), G.capM(st, 0)) }, { parts: ps, m: mul(move(0, y), G.capM(st, 1)) }); }
    if (slim() && !isHid()) items.push({ parts: [{ fil: st.insert.color, g: mesh(G.insert(st)) }], m: move(0, 0) });
    return { items };
  }
  const mk = G.tileMaker(st, arts), memo = new Map(), tile = (n, s) => { const k = n + '/' + s; if (!memo.has(k)) memo.set(k, ex(mk(n, s))); return memo.get(k); };
  if (v === 'mag') return { items: [{ parts: ex(rackP(arts)[0]), m: move(0, 0) }, { parts: G.magGuide(st).map(q => ({ hex: q.red ? '#e01b2b' : '#c3c8d0', g: mesh(q.m) })), m: move(0, 0) }] };
  if (v === 'play') {
    const items = [{ parts: ex(rackP(arts)[0]), m: move(0, 0) }]; if (isHid()) coverItems(arts, (k, m) => m, true).forEach(q => items.push(...q));
    [[[5, 1], [5, 2], [5, 3], [5, 0], null, [10, 0], [11, 0], [12, 0], [13, 0]], [[3, 2], [4, 2], [5, 2], [6, 2], null, [1, 3], [1, 1]], [['j1', 0], [8, 3], [2, 0], [7, 1], [13, 2], ['j2', 1]]]
      .forEach((r, a) => r.forEach((q, j) => { if (q) items.push({ parts: tile(...q), m: playM(st, a, j) }); }));
    return { items };
  }
  if (v === 'bin' && tubeOn()) { // the bucket standing in a cap, tiles inside
    const d = dims(fitOf(st)), S = G.standM(st), items = [{ parts: [{ fil: st.insert.color, g: mesh(G.insert(st)) }], m: S }]; let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    if (hasCaps()) items.push({ parts: ex(G.endCap(st, arts.cap)), m: S });
    for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, b = (rnd() - .5) * .5, c = Math.cos, s = Math.sin, x = d.W + (rnd() - .5) * 28, y = d.H + (rnd() - .5) * 8, z = 118 + Math.floor(i / 5) * 5; items.push({ parts: tile(i % 13 + 1, i % 4), m: [c(a), s(a), 0, 0, -s(a) * c(b), c(a) * c(b), s(b), 0, s(a) * s(b), -c(a) * s(b), c(b), 0, x, y, z, 1] }); }
    return { items };
  }
  if (v === 'bin') { // the band standing up with loose tiles in it
    const d = dims(fitOf(st)), items = [{ parts: bandParts(), m: mul(move(0, 0, st.band.w / 2), G.standM(st)) }]; let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      const a = rnd() * 6.283, b = (rnd() - .5) * .6, x = 24 + rnd() * (2 * d.W - 48), y = 24 + rnd() * (2 * d.H - 48), z = st.band.w - 30 + Math.floor(i / 30) * 5.5, c = Math.cos, s = Math.sin;
      items.push({ parts: tile(i % 13 + 1, i % 4), m: [c(a), s(a), 0, 0, -s(a) * c(b), c(a) * c(b), s(b), 0, s(a) * s(b), -c(a) * s(b), c(b), 0, x, y, z, 1] });
    }
    return { items };
  }
  const items = [], flip = v === 'backs';
  if (flip) for (let i = 0; i < 6; i++) items.push({ parts: tile([1, 7, 12, 4, 9, 'j1'][i], i % 4 && i !== 5 ? i % 4 : 0), m: mul(move((i % 3) * 25, -Math.floor(i / 3) * 35, 5), [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1]) });
  else for (let s = 0; s < 4; s++) for (let n = 1; n <= 13; n++) items.push({ parts: tile(n, s), m: move((n - 1) * 23, -s * 33) });
  if (!flip) ['j1', 'j2'].forEach((j, i) => items.push({ parts: tile(j, i), m: move(13 * 23, -i * 33) }));
  return { items };
}
const guard = fn => { G.begin(); try { return fn(); } finally { G.end(); } };

/* ================= 3D view ================= */
const CAM = { box: [-2.35, .95, 420], open: [-2.35, 1.0, 660], play: [.32, 1.02, 380], tiles: [-1.5708, .12, 455], backs: [-1.5708, .15, 150], plates: [-1.5708, .75, 470], bin: [-1.85, .85, 330], mag: [.12, .78, 420] };
const cam = { th: 0, ph: 1, d: 400, base: 400, c: null }, geoCache = new WeakMap();
function initGL() {
  if (!window.THREE) return; const TH3 = window.THREE;
  try { T = { r: new TH3.WebGLRenderer({ canvas: $('#cv'), antialias: true, alpha: true }) }; } catch (e) { T = null; return; }
  T.r.outputEncoding = TH3.sRGBEncoding; T.s = new TH3.Scene(); T.cam = new TH3.PerspectiveCamera(30, 1, 5, 4000); T.cam.up.set(0, 0, 1);
  T.s.add(new TH3.HemisphereLight(0xffffff, 0x9a948c, .66)); T.key = new TH3.DirectionalLight(0xffffff, .48); T.s.add(T.key); T.fill = new TH3.DirectionalLight(0xffffff, .16); T.s.add(T.fill); T.g = new TH3.Group(); T.s.add(T.g);
  new ResizeObserver(render).observe($('#cv'));
}
function render() {
  if (!T || !cam.c) return; const cv = $('#cv'), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
  T.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); T.r.setSize(w, h, false); T.cam.aspect = w / h;
  const d = cam.d * Math.max(1, (ui.view === 'tiles' ? 1.75 : 1.35) / T.cam.aspect), s = Math.sin(cam.ph), p = [Math.cos(cam.th) * s * d, Math.sin(cam.th) * s * d, Math.cos(cam.ph) * d];
  T.cam.position.set(cam.c.x + p[0], cam.c.y + p[1], cam.c.z + p[2]); T.cam.lookAt(cam.c); T.cam.updateProjectionMatrix();
  const r = Math.sin(cam.th), q = Math.cos(cam.th); T.key.position.set(p[0] + r * d * .5, p[1] - q * d * .5, p[2] + d * .5); T.fill.position.set(-r * d, q * d, d * .3);
  T.r.render(T.s, T.cam);
}
function aim(v) { [cam.th, cam.ph, cam.d] = CAM[v]; if (v === 'bin' && tubeOn()) [cam.th, cam.ph, cam.d] = [-1.95, .62, 600]; if (v === 'box' && hasCaps()) cam.d = 500; cam.base = cam.d; if (v === 'box' && /box|band/.test(ui.tab)) { if (ui.tab === 'box' && ui.side === 'bottom') cam.ph = Math.PI - .85; if (ui.tab === 'box' && ui.side === 'front') { cam.th = -Math.PI + .25; cam.ph = 1.35; } if (ui.tab === 'box' && ui.side === 'back') { cam.th = .25; cam.ph = 1.35; } if (ui.tab === 'band' && isHid()) { cam.th = -1.95; cam.ph = 1.05; cam.d = cam.base = 440; } else if (ui.side === 'top' || ui.tab === 'band') { if (slim()) cam.d = cam.base = 500; cam.th = slim() ? -2.25 : -2.85; cam.ph = slim() ? .98 : .55; } } }
function shade(hex, k) { const c = new THREE.Color(hex); c.convertSRGBToLinear(); return k ? c.multiplyScalar(k) : c; }
// Which half of a two-color strand you see depends on the way the wall faces on the print bed and on where you look from.
function dualMat(q) {
  const silk = q.fin !== 'matte', m = new THREE.MeshPhongMaterial({ specular: silk ? 0x5a5a5a : 0x050505, shininess: silk ? 26 : 4 });
  m.onBeforeCompile = sh => {
    sh.uniforms.cA = { value: shade(q.hex) }; sh.uniforms.cB = { value: shade(q.hex2) };
    sh.vertexShader = 'varying vec3 vNb; varying vec3 vVb;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vNb = normal; vVb = (cameraPosition - (modelMatrix * vec4(position, 1.)).xyz) * mat3(modelMatrix);');
    sh.fragmentShader = 'varying vec3 vNb; varying vec3 vVb; uniform vec3 cA; uniform vec3 cB;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'float tw = .5 + .3 * dot(normalize(vNb), vec3(1., .3, 0.)) + .55 * (1. - .4 * abs(normalize(vNb).z)) * dot(normalize(vVb), vec3(.3, .5, .75)); diffuseColor.rgb = mix(cA, cB, smoothstep(.12, .88, tw));');
  };
  return m;
}
function show(sc) {
  if (!T) return; const X = THREE;
  T.g.traverse(o => { if (o.material) o.material.dispose(); }); T.geos && T.geos.forEach(g => g.dispose()); T.geos = new Set(); T.g.clear();
  const box = new X.Box3(), mats = new Map();
  sc.items.forEach(it => {
    const M = new X.Matrix4().fromArray(it.m);
    it.parts.forEach(p => {
      let g = geoCache.get(p.g); if (!g || !T.geos.has(g)) { const src = new X.BufferGeometry(); src.setAttribute('position', new X.BufferAttribute(p.g.v, 3)); src.setIndex(new X.BufferAttribute(p.g.t, 1)); g = src.toNonIndexed(); g.computeVertexNormals(); geoCache.set(p.g, g); T.geos.add(g); }
      const k = (p.hex || p.fil) + (p.ghost ? 'g' : ''); if (!mats.has(k)) mats.set(k, !p.hex && !p.ghost && fil(p.fil).hex2 ? dualMat(fil(p.fil)) : new X.MeshLambertMaterial({ color: shade(p.hex || fil(p.fil).hex, p.ghost ? .32 : 0) }));
      const o = new X.Mesh(g, mats.get(k)); o.matrixAutoUpdate = false; o.matrix.copy(M); T.g.add(o); g.computeBoundingBox(); box.union(g.boundingBox.clone().applyMatrix4(M));
    });
  });
  if (sc.bed) {
    const g = new X.PlaneGeometry(BED, BED); T.geos.add(g); const o = new X.Mesh(g, new X.MeshLambertMaterial({ color: 0x59606b })); o.position.set(BED / 2, BED / 2, -.3); T.g.add(o);
    const gr = new X.GridHelper(BED, 8, 0x8a929e, 0x757d89); gr.rotation.x = Math.PI / 2; gr.position.set(BED / 2, BED / 2, -.1); T.geos.add(gr.geometry); T.g.add(gr); cam.c = new X.Vector3(BED / 2, BED / 2, Math.max(10, box.max.z * .45)); if (box.max.z > 150) cam.d = Math.max(cam.d, 640);
  } else cam.c = box.getCenter(new X.Vector3());
  render();
}
let dt = 0;
function draw(slow) { clearTimeout(dt); dt = setTimeout(drawNow, slow ? 90 : 0); }
function drawNow() {
  if (!G) return; syncViews();
  try { show(guard(scene)); if (!/ok|warn|bad/.test($('#msg').className)) hint(); } catch (e) { console.error(e); msg('That design could not be built: ' + e.message, 'bad'); }
}
const hasBin = () => bandOn() || tubeOn();
const HINT = { mag: 'Red is the side you marked. Left half: red shows at the edge. Right half: plain side shows. All four racks are the same.', box: 'Drag to turn, scroll or pinch to zoom.', open: 'Keys line the racks up, magnets hold them.', play: 'One rack in use. Each holds 30 tiles.', tiles: 'All 52 number faces and both jokers. Each number prints twice.', backs: 'Every tile gets the same back.', bin: 'The band as a draw bin. Tuck your tile bag inside and fold it over the rim.', plates: 'Exactly what downloads, in print position.' };
function hint() {
  if (!T) return msg('This browser cannot show 3D, but downloads still work.', 'warn');
  msg(ui.view === 'bin' && tubeOn() ? 'Stand the bucket in an end cap and reach in to draw. The tile pile is a rough picture.' : ui.view === 'plates' ? HINT.plates + ' Art prints face down: Turn over shows it.' : HINT[ui.view]);
}

/* ================= controls ================= */
const TABS = [['box', 'Box art'], ['band', 'Closing'], ['jokers', 'Jokers'], ['backs', 'Tile backs'], ['numbers', 'Tile fronts'], ['colors', 'Colors'], ['fit', 'Fit']];
const VIEWS = [['box', 'Box'], ['open', 'Apart'], ['play', 'Rack'], ['tiles', 'Tiles'], ['backs', 'Backs'], ['mag', 'Magnets'], ['bin', 'Bucket'], ['plates', 'Plates']];
const TABVIEW = { box: 'box', band: 'box', jokers: 'tiles', backs: 'backs', numbers: 'tiles', fit: 'open' };
const seg = (attr, list, cur) => `<div class="seg" role="group">${list.map(([v, n]) => `<button data-${attr}="${v}" aria-pressed="${v === cur}">${n}</button>`).join('')}</div>`;
const range = (p, label, a, b, s, u) => `<div class="row"><label for="${p}">${label}</label><input type="range" id="${p}" data-p="${p}" min="${a}" max="${b}" step="${s}" value="${at(p)}"><input type="number" aria-label="${label}${u ? ' in ' + u : ''}" data-p="${p}" min="${a}" max="${b}" step="${s}" value="${at(p)}"></div>`;
const check = (p, label) => `<label class="check"><input type="checkbox" id="${p}" data-p="${p}" ${at(p) ? 'checked' : ''}>${label}</label>`;
const sel = (p, label, list) => `<div class="row"><label for="${p}">${label}</label><select class="w" id="${p}" data-p="${p}">${list.map(([v, n]) => `<option value="${v}" ${String(at(p)) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>`;
const filBtn = (attr, id, none) => `<button class="fil" ${attr} ${none ? 'data-none="1"' : ''} aria-haspopup="listbox"><i class="sw ${id === 'none' ? 'none' : ''}" ${id === 'none' ? '' : `style="background:${paint(fil(id))}"`}></i><span>${id === 'none' ? 'Show what is under it' : esc(fil(id).name)}</span></button>`;
const img = svg => `<img alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">`;
const curSlot = () => ui.tab === 'box' ? ui.side : ui.tab === 'jokers' ? ui.joker : ui.tab === 'backs' ? 'tback' : ui.tab === 'band' ? ((ui.close === 'caps' || isHid()) && slim() ? 'cap' : 'band') : null;

function slotEditor(k) {
  const s = st.art[k], m = SLOTS[k], p = 'art.' + k + '.', r = s.kind === 'svg' ? parse(s.svg) : null;
  const acts = `<div class="acts"><button data-a="up" aria-pressed="${s.kind === 'svg'}">Upload SVG</button><button data-a="paste">Paste SVG code</button><button data-a="tiles" aria-pressed="${s.kind === 'tiles'}">Word tiles</button><button data-a="mono" aria-pressed="${s.kind === 'mono'}">Monogram</button><button data-a="text" aria-pressed="${s.kind === 'text'}">Plain text</button><button data-a="none" ${s.kind === 'none' ? 'disabled' : ''}>Clear</button></div><div id="pasteBox" hidden><textarea id="pasteTx" aria-label="SVG code" placeholder="&lt;svg …&gt;"></textarea><button data-a="usePaste">Use this SVG</button></div>`; if (s.kind === 'tiles') return acts + tilesEditor(k, p); if (s.kind === 'mono') return acts + monoEditor(k, p); let h = acts;
  if (lib.logos.length) h += `<h3>My SVGs</h3><div class="syms">${lib.logos.map(l => `<button data-lib="${esc(l.id)}" title="${esc(l.name)}" aria-label="${esc(l.name)}" aria-pressed="${s.kind === 'svg' && s.svg === l.svg}">${img(l.svg)}</button>`).join('')}</div>`;
  h += `<h3>Symbols</h3><div class="syms">${Object.entries(SYMBOLS).map(([id, y]) => `<button data-sym="${id}" title="${y.name}" aria-label="${y.name}" aria-pressed="${s.kind === 'svg' && s.svg === y.svg}">${img(y.svg)}</button>`).join('')}</div>`;
  if (s.kind === 'none') return h;
  h += `<h3>${s.kind === 'text' ? 'Text' : esc(s.name || 'SVG')}</h3>`;
  if (r && r.err) return h + `<p class="note" style="color:var(--bad)">${esc(r.err)}</p>`;
  if (s.kind === 'text') { h += `<textarea id="${p}text" data-p="${p}text" aria-label="Text" maxlength="120">${esc(s.text)}</textarea>` + sel(p + 'font', 'Font', FONT_LIST.map(f => [f.id, f.name])); if (!m.cut) h += `<div class="row"><span>Color</span><div class="w">${filBtn(`data-c="${p}color"`, s.color)}</div></div>`; }
  h += range(p + 'size', s.kind === 'text' ? 'Letter height' : 'Size', 3, s.kind === 'text' ? (m.max > 100 ? 100 : 24) : m.max, .5, 'mm') + range(p + 'dx', 'Left / right', -m.r, m.r, .5, 'mm') + range(p + 'dy', 'Down / up', -m.r, m.r, .5, 'mm') + range(p + 'rot', 'Turn', -180, 180, 1, 'degrees') + `<div class="acts">${check(p + 'flip', 'Mirror')}<button data-a="center">Center it</button></div>`;
  if (r) {
    const cs = slotColors(s);
    if (!m.cut) h += `<h3>SVG colors to filament</h3>` + cs.slice(0, 14).map(c => `<div class="map"><i class="sw" style="background:${c}" title="${c}"></i><span aria-hidden="true">→</span>${filBtn(`data-m="${c}" data-k="${k}"`, mapped(s, c), true)}</div>`).join('') + (cs.length > 14 ? `<p class="note">${cs.length - 14} more colors were matched to the closest filament.</p>` : '');
    if (r.warn.length) h += `<p class="note" style="color:var(--warn)">${r.warn.map(esc).join(' ')}</p>`;
  }
  return h;
}
const chipsHtml = k => { const t = st.art[k].tw, cs = chars(t.text); let n = 0, line = 0; return cs.map(c => { const br = c.line !== line ? '<i class="br"></i>' : ''; line = c.line; if (c.blank) return br + '<i class="sp"></i>'; const o = t.ov[c.i] || {}, ink = o.l || t.cols[n++ % t.cols.length], bg = t.shape === 'none' || SLOTS[k].cut ? '' : `background:${paint(fil(o.c || t.color))};color:${fil(ink).hex}`; return br + `<button class="chip" data-chip="${c.i}" aria-label="Tile ${esc(c.ch)}" aria-pressed="${ui.chip === c.i}" style="${bg}">${o.sym ? img(SYMBOLS[o.sym] ? SYMBOLS[o.sym].svg : o.sym) : esc(c.ch)}</button>`; }).join(''); };
const under = k => SLOTS[k].cut ? null : /top|bottom/.test(k) && st.face.on ? st.face.color : k === 'top' ? st.racks[1] : k === 'bottom' ? st.racks[0] : k === 'cap' ? (isHid() ? st.hidden.color : st.caps.color) : k === 'tback' && st.tileBack.on ? st.tileBack.color : st.tile;
const tilesNote = k => { // print warnings that depend on the words
  const f = tilesFit(k), t = st.art[k].tw, out = []; if (!f) return 'Type something to see it.'; const tall = f.q * (t.shape === 'none' ? 46 : 32); if (tall < (SLOTS[k].cut ? 4 : 3.5)) out.push(`Letters are only ${tall.toFixed(1)} mm tall and may print rough. Use fewer letters or a bigger size.`);
  if (!SLOTS[k].cut) { const bg = under(k), solo = t.shape === 'none', bad = chars(t.text).filter(c => !c.blank).filter(c => { const o = t.ov[c.i] || {}, ink = o.l || inkOf(t, c.i), body = solo ? bg : o.c || t.color; return (!o.sym && ink === body) || (!solo && !t.edge && /top|bottom/.test(k) && body === bg); }); if (bad.length) out.push(`${bad.map(c => c.ch).join(', ')}: the color matches what is behind it, so it will not show.`); }
  if (/top|bottom/.test(k)) { const set = new Set([...(st.face.on ? [st.face.color] : []), ...(k === 'top' ? [st.racks[1], st.racks[2]] : [st.racks[0], st.racks[3]]), ...(st.trim.on || st.trim.mid ? [st.trim.color] : []), ...(st.pat.type !== 'none' ? [st.pat.color] : []), ...slotArt(k).map(a => a.fil)]); if (set.size > 4) out.push(`This side uses ${set.size} filaments. One AMS holds 4, so reuse a color or two.`); }
  return out.join(' ');
};
const hasEnds = () => isHid() && /panel|inside/.test(st.hidden.style);
function endsUi() { // the ends have their own design, on the covers (Full ends) or pressed in (All inside)
  if (!hasEnds()) return isHid() ? '<h3>Ends</h3><p class="note">Pick Full ends or All inside to put a design on the ends.</p>' : '';
  const c = st.art.cap; return '<h3>Pattern, ends</h3>' + seg('epat', Object.entries(ENDS).filter(([v]) => v !== 'both' || !/rim|pin/.test(st.sidePat.type)), st.endPat.type) + '<h3>Letter on the ends</h3>' + seg('ering', [['on', 'With a ring'], ['off', 'Letter only'], ['none', 'No letter']], c.kind === 'none' ? 'none' : c.kind === 'mono' && c.mono.frame !== 'none' ? 'on' : 'off') + '<p class="note">Change the letters and font in the Closing tab.</p>';
}
const paintUi = () => st.hidden.style !== 'inside' ? '' : (/pin|edge|both|eye|rim|loop/.test(st.sidePat.type) && (st.art.front.kind !== 'none' || st.art.back.kind !== 'none') ? '<p class="note">Your front and back lettering is hidden while a line design is on the sides.</p>' : '') + `<div class="row"><span>Groove color</span><div class="w">${filBtn('data-c="paint"', st.paint, true)}</div></div><p class="note">Pressed 0.6 mm into the rack walls, so it prints in the rack color with no extra color changes. Groove color is only a preview, for filling the lines with a paint pen.</p><p class="note">Want printed color lines instead? Those need the flat covers.</p><div class="acts"><button data-hs="panel">Switch to Full ends</button></div>`;
function tilesEditor(k, p) {
  const s = st.art[k], t = s.tw, m = SLOTS[k], q = p + 'tw.', cut = m.cut, c = ui.chip, ch = c >= 0 && [...t.text][c], o = t.ov[c] || {};
  let h = `<h3>Your words</h3><textarea id="${q}text" data-p="${q}text" aria-label="Your words" maxlength="40" style="min-height:58px">${esc(t.text)}</textarea><p class="note">Press Enter for a second line. Words shrink to fit.</p>`;
  h += '<h3>Tiles</h3>' + seg('tws', Object.entries(SHAPES), t.shape) + '<div style="height:6px"></div>' + seg('twl', Object.entries(LAYS), t.lay) + sel(q + 'font', 'Font', FONT_LIST.map(f => [f.id, f.name]));
  if (!cut) h += (t.shape !== 'none' ? `<div class="row"><span>Tile color</span><div class="w">${filBtn(`data-c="${q}color"`, t.color)}</div></div>` : '') + `<div class="row"><span>Letter colors</span><div class="w">${t.cols.map((x, i) => `<div class="lc">${filBtn(`data-c="${q}cols.${i}"`, x)}${t.cols.length > 1 ? `<button data-lcx="${i}" aria-label="Remove letter color ${i + 1}">✕</button>` : ''}</div>`).join('')}${t.cols.length < 4 ? '<button data-a="lcAdd">Add a color</button>' : ''}</div></div>`;
  if (t.shape !== 'none') { if (t.shape !== 'round') h += check(q + 'dots', 'Dot under each letter'); if (!cut) h += check(q + 'edge', 'Outline around each tile') + (t.edge ? `<div class="row"><span>Outline</span><div class="w">${filBtn(`data-c="${q}edgeColor"`, t.edgeColor)}</div></div>` : ''); }
  h += `<h3>Change one tile</h3><div class="chips" id="chips">${chipsHtml(k)}</div>`;
  if (ch && ch.trim()) { h += `<div class="one"><b>${o.sym ? 'Picture tile' : 'Tile "' + esc(ch) + '"'}</b>`; if (!cut) h += (t.shape !== 'none' ? `<div class="row"><span>Tile</span><div class="w">${filBtn(`data-c="${q}ov.${c}.c"`, o.c || t.color)}</div></div>` : '') + (o.sym ? '' : `<div class="row"><span>Letter</span><div class="w">${filBtn(`data-c="${q}ov.${c}.l"`, o.l || inkOf(t, c))}</div></div>`);
    h += `<p class="note">Swap the letter for a picture:</p><div class="syms">${Object.entries(SYMBOLS).filter(([id]) => id !== 'rummy').map(([id, y]) => `<button data-tsym="${id}" title="${y.name}" aria-label="${y.name}" aria-pressed="${o.sym === id}">${img(y.svg)}</button>`).join('')}${lib.logos.map(l => `<button data-tlib="${esc(l.id)}" title="${esc(l.name)}" aria-label="${esc(l.name)}" aria-pressed="${o.sym === l.svg}">${img(l.svg)}</button>`).join('')}</div><div class="acts"><button data-a="chipReset" ${Object.keys(o).length ? '' : 'disabled'}>Reset this tile</button></div></div>`; } else h += '<p class="note">Tap a tile to change its color or swap the letter for a picture.</p>';
  h += '<h3>Size and place</h3>' + range(p + 'size', 'Width', 3, m.max, .5, 'mm') + range(q + 'gap', 'Spacing', 2, 30, 1, '') + range(p + 'dx', 'Left / right', -m.r, m.r, .5, 'mm') + range(p + 'dy', 'Down / up', -m.r, m.r, .5, 'mm') + range(p + 'rot', 'Turn', -180, 180, 1, 'degrees') + `<div class="acts"><button data-a="center">Center it</button>${k === 'top' || k === 'bottom' ? `<button data-a="copyTB">Copy to the ${k === 'top' ? 'bottom' : 'top'}</button>` : ''}</div><p class="note" id="twNote" style="color:var(--warn)">${tilesNote(k)}</p>`;
  return h;
}
const monoNote = k => {
  const s = st.art[k], m = s.mono, out = [], cut = SLOTS[k].cut, bg = m.fill === 'none' ? under(k) : m.fill, size = k === 'cap' ? Math.min(s.size, capMax()) : s.size, h = monoLayers(m, cut).min * size;
  if (!cut && m.ink === bg) out.push('The letters match the color behind them, so they will not show.'); else if (!cut && close2(m.ink, bg)) out.push('The letters are close to the color behind them and may be hard to read.'); if (h < (cut ? 4 : 3.5)) out.push(`The smallest letters are only ${h.toFixed(1)} mm tall and may print rough. Use a bigger size or a simpler style.`);
  if (k === 'cap' && isHid() && st.hidden.style === 'stripe') out.push('The racing stripe is only 19 mm tall, so a monogram is tiny here. Full ends gives it room.');
  if (k === 'cap') out.push('The ends open in four pieces, so fine lines cross the middle of the monogram.'); if (k === 'top' || k === 'bottom') out.push('One fine line runs through the middle where the two racks meet.'); return out.join(' ');
};
const txt = (path, label, max) => `<div class="row"><label for="${path}">${label}</label><input class="w" type="text" id="${path}" data-tx="${path}" value="${esc(at(path))}" maxlength="${max}" autocomplete="off"></div>`;
function monoEditor(k, p) {
  const s = st.art[k], m = s.mono, q = p + 'mono.', cut = SLOTS[k].cut, sm = SLOTS[k], needName = m.style === 'split' || m.style === 'seal';
  let h = '<h3>Who is it for?</h3>' + seg('mwho', Object.entries(MWHO), m.who);
  h += m.who === 'family' ? txt(q + 'c', 'Family name', 20) : m.who === 'couple' ? txt(q + 'a', 'First name 1', 20) + txt(q + 'b', 'First name 2', 20) + txt(q + 'c', 'Last name', 20) : txt(q + 'a', 'First name', 20) + txt(q + 'b', 'Middle name', 20) + txt(q + 'c', 'Last name', 20);
  if (m.who !== 'family') h += `<p class="note" id="mlet">Letters: <b>${letters(m).l.map(esc).join(' ')}</b>. ${m.who === 'person' && m.style === 'block' ? 'Even letters go first, middle, last.' : 'The last name goes in the middle.'}</p>`;
  h += '<h3>Style</h3>' + seg('msty', Object.entries(MSTYLES), m.style) + (needName ? txt(q + 'name', m.style === 'seal' ? 'Around the top' : 'Name', 22) : '') + (m.style === 'seal' ? txt(q + 'est', 'Along the bottom', 16) : '') + sel(q + 'font', 'Font', FONT_LIST.map(f => [f.id, f.name])) + '<h3>Frame</h3>' + seg('mfr', Object.entries(MFRAMES), m.frame);
  if (!cut) h += '<h3>Colors</h3>' + [['ink', 'Letters'], ['frameColor', 'Frame'], ['fill', 'Background']].map(([f, n]) => `<div class="row"><span>${n}</span><div class="w">${filBtn(`data-c="${q}${f}"`, m[f], f === 'fill')}</div></div>`).join('');
  h += '<h3>Size and place</h3>' + range(p + 'size', 'Size', 5, Math.min(sm.max, k === 'cap' ? capMax() : 130), .5, 'mm') + range(p + 'dx', 'Left / right', -sm.r, sm.r, .5, 'mm') + range(p + 'dy', 'Down / up', -sm.r, sm.r, .5, 'mm') + range(p + 'rot', 'Turn', -180, 180, 1, 'degrees') + '<div class="acts"><button data-a="center">Center it</button></div>';
  return h + `<h3>Use it in more places</h3><div class="acts">${[['cap', 'Box ends'], ['top', 'Top'], ['tback', 'Tile backs'], ['j1', 'Jokers']].filter(([v]) => v !== k && !(v === 'j1' && k === 'j2')).map(([v, n]) => `<button data-mto="${v}">${n}</button>`).join('')}</div><p class="note" id="mNote" style="color:var(--warn)">${monoNote(k)}</p>`;
}
const MSIZE = k => k === 'band' ? 40 : k === 'cap' ? (st.hidden.on && st.hidden.style === 'panel' ? 50 : st.hidden.on && st.hidden.style === 'stripe' ? 13 : 38) : SLOTS[k].cut ? 28 : SLOTS[k].max > 100 ? 90 : 17;
const hexes = id => [fil(id).hex, fil(id).hex2].filter(Boolean).map(rgb), gapOf = (a, b) => Math.min(...hexes(a).flatMap(x => hexes(b).map(y => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2])))), dim = (a, b) => a !== b && gapOf(a, b) < (fil(b).hex2 || fil(a).hex2 ? 95 : 150) || a === b; // too alike for thin lines
const close2 = (a, b) => { const x = rgb(fil(a).hex), y = rgb(fil(b).hex); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 90; };
function monoTo(k, from) { // same monogram in another place, with colors that show up there
  const bg = under(k), m = from ? clone(from) : { ...st.art[k].mono }, alt = [st.hidden.color, st.racks[0], 'black', 'white', st.palette[0].id].find(c => (!bg || !close2(c, bg)) && st.palette.some(q => q.id === c)) || st.palette[0].id; if (from && k !== 'cap' && !/top|bottom/.test(k)) m.fill = 'none';
  if (bg && m.fill === 'none') { if (close2(m.ink, bg)) m.ink = alt; if (close2(m.frameColor, bg)) m.frameColor = alt; } if (/top|bottom/.test(k) && m.fill === 'none' && bg) m.fill = bg;
  if (!SLOTS[k].cut && SLOTS[k].max < 100 && /seal|split/.test(m.style)) m.style = 'classic'; Object.assign(st.art[k], { kind: 'mono', mono: m, size: MSIZE(k), dx: 0, dy: SLOTS[k].cut && k !== 'band' ? (slim() ? -14 : -26) : k[0] === 'j' ? 0 : 0, rot: 0, flip: false });
}
const inkOf = (t, i) => { let n = 0; for (const c of chars(t.text)) { if (c.i === i) break; if (!c.blank) n++; } return t.cols[n % t.cols.length]; };
const pruneOv = t => Object.keys(t.ov).forEach(i => { if (!Object.keys(t.ov[i]).length) delete t.ov[i]; });
function setTw(k, o) { Object.assign(st.art[k].tw, o); commit(); panel(); draw(); }
const LOOKS = [
  { name: 'Burgundy club, framed ends', rack: 'burg', cover: 'burg', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'rim', end: 'edge', mono: 'ring' },
  { name: 'Burgundy club, pinstripe ends', rack: 'burg', cover: 'burg', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'rim', end: 'pin', mono: 'none' },
  { name: 'Burgundy club, ringed ends', rack: 'burg', cover: 'burg', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'rim', mono: 'ring' },
  { name: 'Burgundy club, all inside', rack: 'burg', cover: 'burg', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'inside', ring: 'none', side: 'rim', end: 'edge', mono: 'ring', paint: 'cream' },
  { name: 'Purple and cream, two-tone', rack: 'purple', cover: 'purple', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'loop', end: 'edge', mono: 'ring', duo: 'cream' },
  { name: 'Gold-purple silk', rack: 'd-silk-gold-purple', cover: 'd-silk-gold-purple', trim: 'black', ink: 'black', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'loop', end: 'edge', mono: 'ring', seam: true },
  { name: 'Blue-green silk', rack: 'd-silk-blue-green', cover: 'd-silk-blue-green', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'loop', end: 'edge', mono: 'ring', seam: true },
  { name: 'Blue-green silk, all inside', rack: 'd-silk-blue-green', cover: 'd-silk-blue-green', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'none', hs: 'inside', ring: 'none', mono: 'ring', seam: true },
  { name: 'Burgundy club, tray boxes', rack: 'burg', cover: 'burg', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'loop', end: 'edge', mono: 'ring' },
  { name: 'Burgundy club, box + thumb ring', rack: 'burg', cover: 'burg', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'eye', end: 'edge', mono: 'ring' },
  { name: 'Burgundy club, framed sides', rack: 'burg', cover: 'burg', trim: 'cream', ink: 'cream', mid: false, bw: 2.5, pat: 'chevron', size: 15, hs: 'panel', ring: 'none', side: 'edge', mono: 'ring' },
  { name: 'Black-Red, white stripes', rack: 'd-matte-black-red', cover: 'white', trim: 'white', ink: 'black', mid: true },
  { name: 'Black-Red, white border', rack: 'd-matte-black-red', cover: 'white', trim: 'white', ink: 'black', mid: false },
  { name: 'Black-Red chevrons, plain sides', rack: 'd-matte-black-red', cover: 'black', trim: 'white', ink: 'white', mid: false, pat: 'chevron', size: 16, hs: 'inside' },
  { name: 'Black-Red checkers, plain sides', rack: 'd-matte-black-red', cover: 'black', trim: 'white', ink: 'white', mid: false, pat: 'checker', size: 18, hs: 'inside' },
  { name: 'Black-Red checkers all around', rack: 'd-matte-black-red', cover: 'white', trim: 'white', ink: 'black', mid: false, pat: 'checker', size: 18, side: 'checker' },
  { name: 'Black-Red chevrons all around', rack: 'd-matte-black-red', cover: 'white', trim: 'white', ink: 'black', mid: false, pat: 'chevron', size: 16, side: 'chevron' },
  { name: 'Black-Red chevrons, pressed sides', rack: 'd-matte-black-red', cover: 'black', trim: 'white', ink: 'white', mid: false, pat: 'chevron', size: 16, side: 'chevron', hs: 'inside' },
  { name: 'Blues, white stripes', rack: 'd-matte-blue-light-blue', cover: 'white', trim: 'white', ink: 'blue', mid: true },
  { name: 'Burgundy, orange stripes', rack: 'burg', cover: 'orange', trim: 'orange', ink: 'white', mid: true },
];
function useLook(l) {
  const has = id => st.palette.some(q => q.id === id); [l.rack, l.cover, l.trim, l.ink, l.face || l.rack].forEach(id => { if (!has(id)) { const q = PALETTE.find(x => (x.id || x[0]) === id); if (q) st.palette.push(Array.isArray(q) ? { id: q[0], name: q[1], hex: q[2] } : { ...q }); } });
  st.style = 'slim'; st.racks = st.racks.map(() => l.rack); st.hidden = { ...st.hidden, on: true, style: l.hs || 'stripe', color: l.cover, flutes: false, side: l.rack, ring: l.ring || 'double', lip: true }; st.face = { on: !!l.face, color: l.face || 'burg' }; if (st.art.cap.kind === 'mono') { st.art.cap.mono.ink = st.art.cap.mono.frameColor = l.ink; st.art.cap.mono.fill = 'none'; } st.art.cap = st.art.cap.kind === 'mono' ? { ...st.art.cap, size: /panel|inside/.test(l.hs) ? (l.mono === 'none' ? 30 : 50) : 13 } : { ...st.art.cap, kind: 'text', text: st.art.cap.kind === 'text' && st.art.cap.text ? st.art.cap.text : 'W', size: l.hs === 'panel' ? 15 : 38, dx: 0, dy: 0, rot: 0, flip: false }; st.trim = { ...st.trim, on: true, color: l.trim, w: l.bw || 4, mid: l.mid, style: l.bs || 'line' }; st.fit.round = 'soft'; st.pat = { type: l.pat || 'none', color: l.trim, size: l.size || 14 }; st.endPat = { type: l.end || 'same' }; st.duo.on = !!l.duo; if (l.duo) { st.duo.color = l.duo; st.duo.split = l.split || 'tb'; } st.paint = l.paint || 'none'; st.sidePat = { type: l.side || 'none', color: l.ink === 'white' ? 'white' : l.ink, size: 14 }; st.art.top.kind = st.art.bottom.kind = 'none'; if (l.mono) { const t = st.art.cap.kind === 'text' ? st.art.cap.text : ''; if (st.art.cap.kind !== 'mono') { monoTo('cap'); if (t) st.art.cap.mono.c = t; } Object.assign(st.art.cap.mono, { frame: l.mono, ink: l.ink, frameColor: l.ink, fill: 'none' }); st.art.cap.size = l.mono === 'none' ? 30 : 50; } if ((l.side || l.seam) && l.hs === 'inside') st.art.front.kind = st.art.back.kind = 'none'; st.art.cap.color = l.ink; st.seam.on = false; if (l.seam) seamTo(true); st = normalize(st);
  commit(); panel(); ui.view = 'box'; aim('box'); draw(); msg(l.name + ' is on. Turn the box to see the colors shift.', 'ok');
}
function panel() {
  $('#tabs').innerHTML = TABS.map(([v, n]) => `<button role="tab" data-tab="${v}" aria-selected="${ui.tab === v}">${n}</button>`).join('');
  let h = ''; const t = ui.tab;
  if (t === 'box') {
    h = boxUi() + '<h2>Box shape</h2>' + seg('style', [['slim', 'Slim Case'], ['classic', 'Square']], st.style) + `<p class="note">${slim() ? 'Low, rounded box. Tiles lean back so they are easier to read.' : 'The original square box. Tiles go in bags.'}</p>` + (slim() ? seg('setup', [['hidden', 'Hidden magnets + bag'], ['open', 'Inserts and caps']], isHid() ? 'hidden' : 'open') + (isHid() ? `<p class="note">Solid ends, no loose parts, and room for your tile bag. Magnets drop in after printing, and glued covers seal them in. More under Closing.</p>${hstyle()}<div class="row"><span>Cover color</span><div class="w">${filBtn('data-c="hidden.color"', st.hidden.color)}</div></div>` + check('hidden.flutes', 'Grooves down the long sides') : `<div class="row"><span>Insert</span><div class="w">${seg('ins', [['bucket', 'Tile bucket'], ['bag', 'Bag cradle'], ['tray', 'Tile tray']], st.insert.type)}</div></div><div class="row"><span>Insert color</span><div class="w">${filBtn('data-c="insert.color"', st.insert.color)}</div></div><p class="note">${st.insert.type === 'bucket' ? 'Holds all the tiles loose. Pull off a cap, slide it out, and stand it in the cap to draw from. It makes the box 20 mm wider and needs the end caps.' : st.insert.type === 'bag' ? 'Open in the middle: drop your bag of tiles in, two small bags fit best.' : 'Holds all 106 tiles on edge in rows. An empty bag folds over the rack steps.'}</p>${st.insert.type === 'bucket' && st.caps.on ? '' : '<div class="acts"><button class="primary" data-a="newset">Use tile bucket and end caps</button></div>'}`) : '') + '<h3>Art and engraving</h3>' +
      seg('side', ['top', 'bottom', 'front', 'back'].map(k => [k, SLOTS[k].label]), ui.side) + `<p class="note">${SLOTS[ui.side].cut && isHid() && st.hidden.style !== 'inside' ? 'The covers sit on the front and back, so engraving there is off. Choose All inside to use it.' : SLOTS[ui.side].cut ? 'Front and back art is engraved, so it needs no color changes. Keep it off the middle seam if it is small.' : 'Printed flush in color, split across two racks. It prints flat on the plate, so color changes only happen in the first few layers.'}</p>` + slotEditor(ui.side);
    if (!SLOTS[ui.side].cut) h += `<h3>Top and bottom design</h3>` + `<div class="tops">${Object.entries(TOPS).map(([v, n]) => `<button data-pat="${v}" aria-pressed="${st.pat.type === v}">${thumb(v)}<span>${n}</span></button>`).join('')}</div>` + (st.pat.type !== 'none' ? range('pat.size', 'Pattern size', 6, 40, 1, 'mm') + `<div class="row"><span>Pattern color</span><div class="w">${filBtn('data-c="pat.color"', st.pat.color)}</div></div><p class="note">Use the same color as the border and it adds no color changes.</p>` : '');
    if (isHid()) h += `<h3>Pattern, sides</h3>` + (isBand() || st.hidden.style === 'inside' ? seg('spat', [...Object.entries(PATS), ['pin', 'Pinstripes'], ...(/panel|inside/.test(st.hidden.style) ? [['edge', 'Edge line'], ['eye', 'Edge line + thumb ring'], ['both', 'Edge line + pinstripes'], ['rim', 'Tray border: seam'], ['loop', 'Tray boxes']] : [])], st.hidden.style !== 'stripe' || !/edge|both|eye|rim|loop/.test(st.sidePat.type) ? st.sidePat.type : 'none') + (st.sidePat.type === 'none' ? '' : isBand() ? `<div class="row"><span>Pattern color</span><div class="w">${filBtn('data-c="sidePat.color"', st.sidePat.color)}</div></div><p class="note">Goes on the glued-on side covers. They print flat, so color changes only happen in the first 3 layers.${st.sidePat.color === st.hidden.color ? ' Pick a different color from the stripe or it will not show.' : ''}</p>` : (/pin|edge|both|eye|rim|loop/.test(st.sidePat.type) ? '' : range('sidePat.size', 'Pattern size', 6, 30, 1, 'mm'))) : '<p class="note">Choose the Racing stripe or Full ends covers for a color pattern, or All inside for an engraved one.</p>') + endsUi() + paintUi();
    if (slim()) h += `<h3>Long edges of the box</h3>` + seg('rnd', Object.entries(EDGEN), st.fit.round) + '<p class="note">Crisp suits straight designs. Round is softer in the hand.</p>';
    if (!SLOTS[ui.side].cut) h += `<h3>Face color</h3>` + check('face.on', 'Give the top and bottom their own color') + (st.face.on ? `<div class="row"><span>Face color</span><div class="w">${filBtn('data-c="face.color"', st.face.color)}</div></div>` : '');
    if (!SLOTS[ui.side].cut) h += `<h3>Stripes, top and bottom</h3>` + (st.seam.on ? '<p class="note">Border every tray edge is on, at the top of this tab, and takes the place of these.</p>' : '') + check('trim.on', 'Border') + (st.trim.on ? seg('bst', Object.entries(BORDERS), st.trim.style) + range('trim.w', 'Border width', 1.5, 12, .5, 'mm') : '') + check('trim.mid', 'Center stripe (covers the split between racks)') + (st.trim.mid ? range('trim.midW', 'Center width', 4, 40, 1, 'mm') : '') + (st.trim.on || st.trim.mid ? `<div class="row"><span>Color</span><div class="w">${filBtn('data-c="trim.color"', st.trim.color)}</div></div>` : '');
  }
  if (t === 'band' && isHid()) h = '<h2>Magnet covers</h2>' + hstyle() + endsUi() + `<p class="note">${{ hex: 'Hexagons on the ends and long sides. The logo comes together when the box closes.', bars: 'Rounded bars on the ends and long sides.', stripe: 'One band of color around the whole box.', panel: 'The whole end of the box is a colored panel. A slim strip runs along each long side.', inside: 'The outside stays plain. Two strips inside each rack hide every magnet, which is the fewest pieces to glue.' }[st.hidden.style]}</p><div class="row"><span>Color</span><div class="w">${filBtn('data-c="hidden.color"', st.hidden.color)}</div></div>` + check('hidden.flutes', 'Grooves down the long sides') + '<h3>Putting it together</h3><ol class="steps"><li>Drop 32 magnets into the pockets. ' + capRule0() + ' <button data-a="mag">Show me</button></li><li>Close the box without glue and check that every joint pulls shut.</li><li>Glue the covers on with a little glue, away from the seams.</li><li>Close the box with wax paper in the seams while it dries.</li></ol><p class="note">Swallowed magnets are dangerous. Make sure every cover is fully glued.</p><button data-a="test">Download test corner (3MF)</button>' + (st.hidden.style === 'inside' ? '' : '<h3>Art on both ends, in color</h3>' + slotEditor('cap'));
  else if (t === 'band' && slim() && ui.close === 'caps') h = seg('close', [['caps', 'End caps'], ['band', 'Band']], 'caps') + check('caps.on', 'Add end caps') + (tubeOn() && !st.caps.on ? '<p class="note" style="color:var(--warn)">The tile bucket needs the caps. Without them it can slide out and spill.</p>' : '') + `<p class="note">They slide over both ends, brace all four racks and act as feet. They cover 30 mm at each end of the box.</p>` + (st.caps.on ? `<div class="row"><span>Color</span><div class="w">${filBtn('data-c="caps.color"', st.caps.color)}</div></div>` + range('band.gap', 'Slip gap', .15, .8, .05, 'mm') + check('caps.joint', 'Also put magnets between the racks (64 more)') + '<p class="note">Print the test ring first and slide it over the closed box. Raise the slip gap if it is tight.</p><button data-a="ring">Download test ring (3MF)</button><h3>Art on both caps, in color</h3>' + slotEditor('cap') : '');
  else if (t === 'band') h = (slim() ? seg('close', [['caps', 'End caps'], ['band', 'Band']], 'band') : '') + check('band.on', 'Add a slide-on band') + `<p class="note">It slides over one end and holds the box shut for travel. In play, stand it up and tuck your tile bag inside as a draw bin.</p>` + (st.band.on ? `<div class="row"><span>Color</span><div class="w">${filBtn('data-c="band.color"', st.band.color)}</div></div>` + range('band.w', 'Width', 40, 80, 1, 'mm') + range('band.gap', 'Slip gap', .15, .8, .05, 'mm') + (bandHides() ? '<p class="note" style="color:var(--warn)">The band covers the middle of the box, so it hides some of your art.</p><div class="acts"><button data-a="clearBand">Move the top art beside it</button></div>' : '') + '<p class="note">Print the test ring first. Raise the slip gap if it is tight. PETG cracks less than PLA if dropped.</p><button data-a="ring">Download test ring (3MF)</button><h3>Engraving, both sides</h3>' + slotEditor('band') : '');
  if (t === 'jokers') h = seg('joker', [['j1', 'Joker 1'], ['j2', 'Joker 2']], ui.joker) + ` <button data-a="copyJ">Copy to ${ui.joker === 'j1' ? 'joker 2' : 'joker 1'}</button><p class="note">Keep it near the top of the tile so it still shows from the back rows of a rack.</p>` + slotEditor(ui.joker);
  if (t === 'backs') h = twoTone() + '<h3>Back pattern</h3><div class="tops">' + Object.entries(TOPS).filter(([v]) => v !== 'frames').map(([v, n]) => `<button data-bpat="${v}" aria-pressed="${st.backPat.type === v}">${thumb(v, under('tback'), st.backPat.color, st.backPat.border)}<span>${v === 'none' ? 'No pattern' : n}</span></button>`).join('') + '</div>' + (st.backPat.type !== 'none' ? range('backPat.size', 'Pattern size', 3, 12, .5, 'mm') + `<div class="row"><span>Pattern color</span><div class="w">${filBtn('data-c="backPat.color"', st.backPat.color)}</div></div>` + check('backPat.border', 'Border line') : '') + '<h3>Back picture or monogram</h3><p class="note">The same art goes on the back of all 106 tiles, so backs never give a tile away.</p>' + slotEditor('tback');
  if (t === 'numbers') h = twoTone() + '<h3>Front layout</h3>' + seg('tlay', Object.entries(LAYT), st.num.lay) + `<p class="note">${{ classic: 'Number on top, suit shape below.', frame: 'Classic with a thin border in the suit color.', card: 'Number in two corners and a big shape in the middle. 6 and 9 get an underline.', badge: 'The number is cut out of a big suit shape. Solid shapes like the circle, square, hexagon and heart work best. Shapes too thin for a number switch to Classic.', band: 'Big number over a solid color band with the shape cut out.' }[st.num.lay]}</p>` + '<h3>Suit shapes</h3><div class="suits">' + [0, 1, 2, 3].map(i => `<button data-suit="${i}" aria-pressed="${(ui.suit || 0) === i}">${shapeImg(st.num.shapes[i], fil(st.suits[i]).hex)}<span>${SUITN[i]}</span></button>`).join('') + `</div><p class="note">Tap a suit, then pick its shape. Different shapes let color-blind players tell suits apart.</p><div class="syms">` + Object.entries(SUITS).map(([v, n]) => `<button data-shp="${v}" title="${n}" aria-label="${n}" aria-pressed="${st.num.shapes[ui.suit || 0] === v}">${shapeImg(v, 'currentColor')}</button>`).join('') + lib.logos.map(l => `<button data-shl="${esc(l.id)}" title="${esc(l.name)}" aria-label="${esc(l.name)}" aria-pressed="${st.num.shapes[ui.suit || 0] === l.svg}">${img(l.svg)}</button>`).join('') + '</div><p class="note">SVGs you upload in Box art show up here too, printed in the suit color.</p>' + (new Set(st.num.shapes).size < 4 ? '<p class="note" style="color:var(--warn)">Two suits share a shape, so only color tells them apart.</p>' : '') + range('num.pipSize', 'Shape size', 3.5, 8, .1, 'mm') + (/classic|frame/.test(st.num.lay) ? check('num.pips', 'Shape under each number') : '') + '<h3>Numbers</h3>' + sel('num.font', 'Font', FONT_LIST.map(f => [f.id, f.name])) + range('num.size', 'Height', 7, 13, .5, 'mm') + '<h3>Tile corners</h3>' + seg('tedge', Object.entries(TEDGE), st.fit.tileEdge) + colorsSuits();
  if (t === 'colors') h = `<h2>Try a look</h2><div class="acts">${LOOKS.map((l, i) => `<button data-look="${i}"><i class="sw" style="background:${paint(fil(l.rack))};display:inline-block;vertical-align:-5px;margin-right:7px"></i>${l.name}</button>`).join('')}</div><p class="note">Sets the rack colors, covers, border and pattern, and clears the top and bottom art. Undo brings yours back.</p>${boxUi()}<h2>Single parts</h2><div class="row"><span>All racks</span><div class="w">${filBtn('data-c="racks.*"', st.racks[0])}</div></div><div class="cols">${st.racks.map((c, i) => `<div><small>Rack ${i + 1}, ${['front bottom', 'front top', 'back top', 'back bottom'][i]}</small>${filBtn(`data-c="racks.${i}"`, c)}</div>`).join('')}</div><div class="row"><span>Border and center</span><div class="w">${filBtn('data-c="trim.color"', st.trim.color)}</div></div>${isHid() ? `<div class="row"><span>Covers</span><div class="w">${filBtn('data-c="hidden.color"', st.hidden.color)}</div></div>${st.hidden.style === 'panel' ? `<div class="row"><span>Side strips</span><div class="w">${filBtn('data-c="hidden.side"', st.hidden.side)}</div></div>${/rim|loop/.test(st.sidePat.type) ? check('hidden.lip', 'Edge matches the end panels') + '<p class="note">Colors the strip between the border line and the seam, so the two trays meet red to red.</p>' : `<h3>Finger notch ring</h3>${seg('ring', Object.entries(RINGS), st.hidden.ring)}<p class="note">${{ none: 'A plain notch.', double: 'A ring in the line color with the cover color on both sides.', flow: 'One ring at the lip of the notch. Pinstripes on their own run straight into it; with an edge line they stop short. It is an inlay in the first 3 layers.', deep: 'Same look, but the ring goes all the way through the 1.6 mm side strip, so the lip of the notch is colored too.' }[st.hidden.ring]}</p>`}` : ''}` : slim() ? `<div class="row"><span>Insert</span><div class="w">${filBtn('data-c="insert.color"', st.insert.color)}</div></div><div class="row"><span>End caps</span><div class="w">${filBtn('data-c="caps.color"', st.caps.color)}</div></div>` : ''}` + colorsSuits() + `<h3>My filament</h3><p class="note">Match these to your spools. Colors are screen approximations of Inland PLA. Two-color spools shift as you turn the box. The racks face different ways in the closed box, so neighbors can show different halves. The preview is a guess at how strong that is; the test pieces show it for real.</p>${st.palette.map((p, i) => `<div class="pal ${p.hex2 ? 'two' : ''}"><input type="color" id="ph${i}" data-ph="${i}" value="${p.hex}" aria-label="${esc(p.name)} color">${p.hex2 ? `<input type="color" data-ph2="${i}" value="${p.hex2}" aria-label="${esc(p.name)} second color">` : ''}<input type="text" id="pn${i}" data-pn="${i}" value="${esc(p.name)}" maxlength="30" aria-label="Filament name"><button data-px="${i}" aria-label="Remove ${esc(p.name)}" ${st.palette.length < 3 ? 'disabled' : ''}>×</button></div>`).join('')}<div class="acts"><button data-a="addFil">Add a filament</button><button data-a="addDual">Add two-color silk</button><button data-a="addDualM">Add two-color matte</button></div>`;
  if (t === 'fit') h = '<h2>Magnets</h2>' + sel('fit.magD', 'Diameter', [[4, '4 mm'], [5, '5 mm'], [6, '6 mm']]) + sel('fit.magH', 'Thickness', [[1, '1 mm'], [1.5, '1.5 mm'], [2, '2 mm'], [3, '3 mm'], [4, '4 mm']]) + '<p class="note">' + magCount() + ' magnets per box. ' + magRule() + (isHid() ? ' Use N52 magnets, because the plastic in front weakens the pull. They can be up to 3 mm thick.' : ' Use standard N35 magnets, not N52.') + jointNote() + ' Swallowed magnets are dangerous, so glue and pull-test each one.</p><h3>Fit</h3>' + range('fit.gap', 'Key gap', .1, .5, .05, 'mm') + range('fit.tileT', 'Tile thickness', 4, 6, .2, 'mm') + '<p class="note">Print the test fit before a full set. If the keys bind, raise the gap by 0.05.</p><button data-a="test">Download test fit (3MF)</button><h3>Printing</h3>' + sel('perPlate', 'Racks per plate', slim() ? [[1, 'One (safest)'], [2, 'Two']] : [[1, 'One (safest)'], [2, 'Two'], [3, 'Three']]) + '<p class="note">Racks in different colors always go on separate plates.</p>';
  const f = document.activeElement && document.activeElement.id; $('#panel').innerHTML = h; if (f && $('#panel').querySelector('#' + CSS.escape(f))) $('#panel').querySelector('#' + CSS.escape(f)).focus();
}
const hstyle = () => seg('hs', Object.entries(HSTYLE), st.hidden.style);
const bandHides = () => ['top', 'bottom', 'front', 'back'].some(k => { const a = st.art[k]; return a.kind !== 'none' && Math.abs(a.dx) < st.band.w / 2 + 4; });
const capRule0 = () => 'Mark the same side of every magnet red. Facing a rack as if you were playing: in the left half (raised keys), the red side faces the joining edge; in the right half, the plain side does. All four racks are the same.';
const magCount = () => isHid() ? 32 : (hasCaps() ? 16 : 0) + (!hasCaps() || st.caps.joint ? 64 : 0);
const jointNote = () => isHid() ? '' : hasCaps() && !st.caps.joint ? '' : ' Try every other hole between the racks first; a full set can be hard to open.';
const capRule = () => hasCaps() ? 'Rack ends get north out. Caps get south facing in. ' : '';
const magRule = () => isHid() ? capRule0() : hasCaps() && !st.caps.joint ? capRule() : capRule() + (slim() ? 'On every joint, the half with the raised key gets north out and the half with the slot gets south out.' : 'Raised-key faces get north out, slot faces get south out.');
const shapeImg = (v, c) => v[0] === '<' ? img(v) : G ? `<svg viewBox="0 0 14 14" aria-hidden="true"><path fill="${c}" d="${G.shapeMemo[v]}"/></svg>` : '';
function backInk() { // keep the back letter readable on the new back color, in a filament the tile already uses
  const a = st.art.tback, far = id => { const x = rgb(fil(id).hex), y = rgb(fil(st.tileBack.color).hex); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) > 150; };
  if (a.kind === 'text' && !far(a.color)) a.color = st.tile; if (a.kind === 'mono') ['ink', 'frameColor'].forEach(k => { if (!far(a.mono[k])) a.mono[k] = st.tile; });
}
function setBox(v) { // one color for everything that is box: racks, covers, side strips and face
  const old = st.racks[1], has = c => st.palette.some(q => q.id === c), ink = fil(v).hex2 ? ['cream', 'white', 'black', 'navy', 'burg'].filter(has).sort((a, b) => gapOf(b, v) * (INKW[b] || 1) - gapOf(a, v) * (INKW[a] || 1))[0] || old : (dark => [dark ? 'cream' : 'burg', dark ? 'white' : 'black', old].find(c => has(c) && !dim(c, v)) || old)((q => q[0] * .3 + q[1] * .59 + q[2] * .11 < 130)(rgb(fil(v).hex))), fix = (o, k) => { if (o && o[k] && o[k] !== 'none' && dim(o[k], v)) o[k] = ink; };
  st.racks = st.racks.map(() => v); [[st.hidden, 'color'], [st.hidden, 'side'], [st.face, 'color']].forEach(([o, k]) => { if (o[k] === old) o[k] = v; });
  [[st.trim, 'color'], [st.pat, 'color'], [st.sidePat, 'color'], [st.art.cap, 'color'], [st.art.cap.mono, 'ink'], [st.art.cap.mono, 'frameColor'], [st.art.top, 'color'], [st.art.bottom, 'color']].forEach(q => fix(...q)); // lines stay visible
  if (st.seam.on && st.art.cap.kind === 'mono' && st.art.cap.mono.fill !== 'none') { st.art.cap.mono.fill = st.art.cap.mono.frameColor = st.trim.color; st.art.cap.mono.ink = v; }
  if (st.duo.on && st.duo.color === v) st.duo.color = old;
}
// edge lines on or off: the ring on the ends fills in so the split letter sits on one solid color
let seamWas = null; // the lines to bring back when it is switched off
let capWas = ''; // the letter to bring back when the cream strips are not in its way
function seamLetter() { const c = st.art.cap, off = st.seam.on && st.hidden.style === 'inside' && st.seam.up === 'insert'; if (off && c.kind !== 'none') { capWas = c.kind; c.kind = 'none'; } else if (!off && capWas) { if (c.kind === 'none') c.kind = capWas; capWas = ''; } }
function seamTo(on) {
  const was = st.seam.on && seamWas; if (!on) { st.seam.on = false; seamLetter(); }
  const m = st.art.cap.kind === 'mono' ? st.art.cap.mono : null; st.seam.on = on;
  if (on) { if (!was) seamWas = [st.sidePat.type, st.endPat.type]; st.style = 'slim'; st.hidden.on = true; if (st.hidden.style !== 'inside') st.hidden.style = 'panel'; if (close2(st.trim.color, st.racks[1])) setBox(st.racks[1]); if (/^(rim|loop|edge|eye|both|pin)$/.test(st.sidePat.type)) st.sidePat.type = 'none'; if (/^(rim|loop|edge|both|pin|same)$/.test(st.endPat.type)) st.endPat.type = 'none'; if (m && m.frame !== 'none' && st.hidden.style !== 'inside') { m.fill = m.frameColor = st.trim.color; m.ink = st.racks[1]; } }
  else { if (seamWas && st.sidePat.type === 'none' && st.endPat.type === 'none') [st.sidePat.type, st.endPat.type] = seamWas; seamWas = null; }
  if (!on && m && m.fill === st.trim.color) { m.fill = 'none'; m.ink = st.trim.color; }
  seamLetter(); if (!/box|open/.test(ui.view)) setView('box', true);
}
const seamUi = () => check('seam.on', 'Border every tray edge') + (st.seam.on ? range('seam.w', 'Line on each edge', 1, 4, .5, 'mm') + `<div class="row"><span>Line color</span><div class="w">${filBtn('data-c="trim.color"', st.trim.color)}</div></div>` + seg('sb', [['panel', 'Glued covers'], ['inside', 'Printed in']], st.hidden.style) + (st.hidden.style === 'inside' ? '<h3>Upright seam on the ends</h3>' + seg('sup', Object.entries(UPS), st.seam.up) : '') + `<p class="note">${st.hidden.style === 'inside' ? `The seam line is the last ${st.seam.w} mm of each tray, printed in the line color. ${{ color: 'The upright seam and the letter on the ends are printed in color too. That means a color change on almost every layer: about 200 per rack plate and 5 extra hours each.', insert: 'The upright seams on the ends are 8 slim strips in the line color. Slide one into each slot with a drop of glue. They print on their own small plate. The letter is off, because the strips would cut through it.', press: 'The upright seam and the letter on the ends are pressed in, ready for a paint pen.' }[st.seam.up]}` : `Every tray and cover gets its own outline.`} Where two meet, the lines join into one band ${+(st.seam.w * 2).toFixed(1)} mm wide, so colors that do not match never touch.</p>` : '');
const INKW = { white: .88, navy: .5, burg: .5 };
const silkUi = () => [['silk', 'Two-color silk'], ['matte', 'Two-color matte']].map(([f, n]) => { const l = st.palette.filter(q => q.hex2 && q.fin === f); return l.length ? `<small class="silkh">${n}</small><div class="silks">${l.map(q => `<button data-boxc="${q.id}" aria-pressed="${st.racks[1] === q.id}"><i style="background:${paint(q)}"></i><span>${esc(q.name)}</span></button>`).join('')}</div>` : ''; }).join('') + (fil(st.racks[1]).hex2 ? '<p class="note">Two-color filament shifts as you turn the box. Neighboring trays can show different halves, and covers can look different from the racks because they print lying flat. The preview is an estimate, so print the test pieces first.</p>' : '');
const boxUi = () => `<h2>Box color</h2><div class="row"><span>Main color</span><div class="w">${filBtn('data-c="box"', st.racks[1])}</div></div>` + silkUi() + check('duo.on', 'Two-tone box') + (st.duo.on ? `<div class="row"><span>Second color</span><div class="w">${filBtn('data-c="duo.color"', st.duo.color)}</div></div>` + seg('spl', Object.entries(SPLITS), st.duo.split) + '<p class="note">Lines and patterns switch to the main color where they would disappear. Each color prints on its own plates.</p>' : '<p class="note">Changes the racks, covers and face together. Single parts are under Colors.</p>') + (slim() ? seamUi() : '');
const twoTone = () => `<h2>Two-tone tiles</h2>` + check('tileBack.on', 'Make the back half a different color') + (st.tileBack.on ? `<div class="row"><span>Back color</span><div class="w">${filBtn('data-c="tileBack.color"', st.tileBack.color)}</div></div><div class="row"><span>Front color</span><div class="w">${filBtn('data-c="tile"', st.tile)}</div></div>` + range('tileBack.mm', 'Back thickness', 1, 3.6, .2, 'mm') + `<p class="note">Out of ${st.fit.tileT} mm total. Printed as one solid tile, so there is nothing to glue.</p>` : '') + '<h3>Try before you print 106</h3><div class="acts"><button data-a="tiletest">Download a 4-tile test</button></div><p class="note">8 and 12 print as normal. 9 and 13 get their top face ironed, so you can compare. Ironing is set in the file. Uses the suit picked under Tile fronts.</p>';
const colorsSuits = () => `<h3>Tiles</h3><div class="row"><span>Tile body</span><div class="w">${filBtn('data-c="tile"', st.tile)}</div></div><div class="cols">${st.suits.map((c, i) => `<div><small>${SUITN[i]}</small>${filBtn(`data-c="suits.${i}"`, c)}</div>`).join('')}</div>`;
function syncViews() {
  if ((ui.view === 'bin' && !hasBin()) || (ui.view === 'mag' && !isHid())) { ui.view = 'box'; aim('box'); }
  $('#views').innerHTML = VIEWS.filter(([v]) => (v !== 'bin' || hasBin()) && (v !== 'mag' || isHid())).map(([v, n]) => `<button data-view="${v}" aria-pressed="${ui.view === v}">${n}</button>`).join('');
  const s = $('#plateSel'); s.hidden = ui.view !== 'plates'; if (!s.hidden) s.innerHTML = plateList().map((p, i) => `<option value="${i}" ${i === ui.plate ? 'selected' : ''}>${i + 1}. ${esc(p.name)}</option>`).join('');
}
function setView(v, re) { if (ui.view !== v || re) { ui.view = v; aim(v); } draw(); }
function setSlot(k, o) { Object.assign(st.art[k], o); commit(); panel(); draw(); }
function useSVG(text, name, save) {
  const k = curSlot() || 'top', r = parse(text); if (r.err) return msg(r.err, 'bad');
  const s = st.art[k], was = s.kind, d = DEFAULT.art[k];
  setSlot(k, { kind: 'svg', svg: text, name, map: {}, ...(was !== 'svg' ? { size: k === 'band' ? 45 : SLOTS[k].max > 100 ? 70 : 16, dx: 0, dy: k === 'band' || k === 'tback' || !SLOTS[k].cut && SLOTS[k].max > 100 ? 0 : k[0] === 'j' ? 5 : d.dy } : {}) });
  if (save) saveLogo(name, text); const n = slotColors(s).length;
  msg(`${name} is on ${SLOTS[k].label.toLowerCase()}. ` + (SLOTS[k].cut ? 'It is engraved here.' : `${n} color${n === 1 ? '' : 's'} matched to filament.`) + (r.warn.length ? ' ' + r.warn.join(' ') : ''), r.warn.length ? 'warn' : 'ok');
}
async function readSvg(f) {
  if (!f) return; if (!/\.svg$/i.test(f.name) && f.type !== 'image/svg+xml') return msg('Please choose an SVG file. Photos need to be traced to vectors first.', 'warn');
  if (f.size > 1500000) return msg('That SVG is over 1.5 MB. Simplify it first.', 'warn');
  useSVG(await f.text(), f.name.replace(/\.svg$/i, '').slice(0, 40), true);
}

/* color popover */
let popFor = null;
function ovColor(path) { const [, k, , , i, f] = path.split('.'), t = st.art[k].tw, o = t.ov[i] || {}; return o[f] || (f === 'c' ? t.color : inkOf(t, +i)); }
function openPop(b) {
  popFor = b; const b_c = b.dataset.c || '', p = $('#pop'), cur = b.dataset.c === 'box' ? st.racks[1] : b.dataset.c ? (/\.ov\.\d+\./.test(b.dataset.c) ? ovColor(b.dataset.c) : at(b.dataset.c.replace('*', '0'))) : mapped(st.art[b.dataset.k], b.dataset.m);
  p.innerHTML = (b.dataset.none ? `<button class="fil wide" data-f="none" role="option" aria-selected="${cur === 'none'}"><i class="sw none"></i><span>Show what is under it</span></button>` : '') + [['Solid', q => !q.hex2], ['Two-color silk', q => q.hex2 && q.fin === 'silk'], ['Two-color matte', q => q.hex2 && q.fin === 'matte']].sort((a, b) => /^(racks|hidden|box|duo|face|tileBack)/.test(b_c) ? (a[0] === 'Solid') - (b[0] === 'Solid') : 0).map(([n, f]) => { const l = st.palette.filter(f); return l.length ? `<small class="wide ph">${n}</small>` + l.map(q => `<button class="fil" data-f="${q.id}" role="option" aria-selected="${cur === q.id}"><i class="sw" style="background:${paint(q)}"></i><span>${esc(q.name)}</span></button>`).join('') : ''; }).join('');
  p.hidden = false; const r = b.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight; p.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px'; p.style.top = (r.bottom + h + 8 < innerHeight ? r.bottom + 4 : Math.max(8, r.top - h - 4)) + 'px';
  p.scrollTop = 0; (p.querySelector('[aria-selected=true]') || p.querySelector('button')).focus();
}
$('#pop').addEventListener('click', e => {
  const b = e.target.closest('[data-f]'); if (!b || !popFor) return; const v = b.dataset.f, d = popFor.dataset;
  if (d.c === 'box') setBox(v); else if (d.c === 'racks.*') st.racks = st.racks.map(() => v); else if (d.c) { const o = d.c.match(/^art\.(\w+)\.tw\.ov\.(\d+)\./); if (o) { const w = st.art[o[1]].tw; w.ov[o[2]] = w.ov[o[2]] || {}; } at(d.c, v); } else st.art[d.k].map[d.m] = v;
  $('#pop').hidden = true; commit(); panel(); draw();
});

/* events */
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; ui.tab = b.dataset.tab; ui.chip = -1; panel(); if (TABVIEW[ui.tab]) setView(TABVIEW[ui.tab], ui.tab === 'box'); });
$('#views').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (b) { msg(''); setView(b.dataset.view); } });
$('#plateSel').addEventListener('change', e => { ui.plate = +e.target.value; draw(); });
$('#flipv').addEventListener('click', () => { if (/tiles|backs/.test(ui.view)) return setView(ui.view === 'tiles' ? 'backs' : 'tiles'); if (ui.view === 'plates' || ui.view === 'box' || ui.view === 'open') cam.ph = Math.PI - cam.ph; else cam.th += Math.PI; render(); });
$('#undo').addEventListener('click', () => step(undo, redo)); $('#redo').addEventListener('click', () => step(redo, undo));
const P = $('#panel');
P.addEventListener('input', e => {
  const p = e.target.dataset.p; if (e.target.dataset.ph) { st.palette[+e.target.dataset.ph].hex = e.target.value; return draw(1); } if (e.target.dataset.ph2) { st.palette[+e.target.dataset.ph2].hex2 = e.target.value; return draw(1); }
  if (e.target.dataset.tx) { at(e.target.dataset.tx, e.target.value); const k = e.target.dataset.tx.split('.')[1], q = $('#mlet b'); if (q) q.textContent = letters(st.art[k].mono).l.join(' '); $('#mNote').textContent = monoNote(k); return draw(1); }
  if (!p || e.target.type === 'checkbox' || e.target.tagName === 'SELECT') return;
  if (e.target.tagName === 'TEXTAREA') {
    if (/tw\.text$/.test(p)) { const k = p.split('.')[1], t = st.art[k].tw; t.ov = shiftOv(t.ov, t.text, e.target.value); ui.chip = -1; const one = P.querySelector('.one'); if (one) one.remove(); at(p, e.target.value); $('#chips').innerHTML = chipsHtml(k); $('#twNote').textContent = tilesNote(k); return draw(1); }
    at(p, e.target.value); return draw(1);
  }
  const v = parseFloat(e.target.value); if (!Number.isFinite(v)) return; const c = Math.min(+e.target.max, Math.max(+e.target.min, v)); at(p, c);
  P.querySelectorAll(`[data-p="${p}"]`).forEach(x => { if (x !== e.target) x.value = c; }); if ($('#mNote') && /^art/.test(p)) $('#mNote').textContent = monoNote(p.split('.')[1]); if ($('#twNote') && /^art/.test(p)) $('#twNote').textContent = tilesNote(p.split('.')[1]); draw(1);
});
P.addEventListener('change', e => {
  const d = e.target.dataset, p = d.p; if (d.pn) { st.palette[+d.pn].name = e.target.value.trim() || 'Filament'; commit(); return panel(); }
  if (d.ph || d.ph2) { commit(); return panel(); } if (d.tx) return commit(); if (!p) return;
  if (e.target.type === 'checkbox') { at(p, e.target.checked); if (p === 'tileBack.on' && e.target.checked) backInk(); if (p === 'seam.on') { st.seam.on = !e.target.checked; seamTo(e.target.checked); } if (p === 'duo.on' && e.target.checked) { const c = st.racks[1]; setBox(c); if (close2(st.duo.color, c)) st.duo.color = st.trim.color; if (!/box/.test(ui.view)) setView('box', true); } commit(); panel(); return draw(); }
  if (e.target.tagName === 'SELECT') { at(p, /font$/.test(p) ? e.target.value : +e.target.value); commit(); if ($('#twNote') || $('#mNote')) panel(); return draw(); }
  if (e.target.type === 'number') e.target.value = at(p); commit();
});
P.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, k = curSlot();
  if (d.tlay) { st.num.lay = d.tlay; commit(); panel(); return draw(); }
  if (d.tedge) { st.fit.tileEdge = d.tedge; commit(); panel(); return draw(); }
  if (d.bpat) { st.backPat.type = d.bpat; if (st.backPat.color === under('tback')) st.backPat.color = (solids().find(q => q.id === (st.tileBack.on ? st.tile : st.racks[0])) || solids()[0]).id; commit(); panel(); return draw(); }
  if (d.suit) { ui.suit = +d.suit; return panel(); }
  if (d.shp || d.shl) { const l = d.shl && lib.logos.find(x => x.id === d.shl), v = d.shp || (l && l.svg); if (v) st.num.shapes[ui.suit || 0] = v; commit(); panel(); return draw(); }
  if (d.sup) { st.seam.up = d.sup; seamLetter(); commit(); panel(); return /box|open/.test(ui.view) ? draw() : setView('box', true); }
  if (d.sb) { st.hidden.style = d.sb; seamTo(true); commit(); panel(); return draw(); }
  if (d.boxc) { setBox(d.boxc); commit(); panel(); return ui.view === 'box' ? draw() : setView('box', true); }
  if (d.spl) { st.duo.split = d.spl; commit(); panel(); return draw(); }
  if (d.epat) { st.endPat.type = d.epat; if (d.epat !== 'none' && d.epat !== 'same' && st.sidePat.color === st.hidden.color) st.sidePat.color = st.trim.color; commit(); panel(); return draw(); }
  if (d.ering) { const c = st.art.cap; if (st.hidden.style === 'inside' && st.endPat.type === 'same' && st.sidePat.type === 'none') st.endPat.type = 'none'; if (d.ering === 'none') { c.kind = 'none'; commit(); panel(); return draw(); } if (c.kind !== 'mono') { const t = c.kind === 'text' ? c.text : ''; monoTo('cap'); if (t) st.art.cap.mono.c = t; } st.art.cap.mono.frame = d.ering === 'on' ? 'ring' : 'none'; if (st.art.cap.mono.style === 'seal') st.art.cap.mono.style = 'classic'; st.art.cap.size = d.ering === 'on' ? 50 : 30; commit(); panel(); return draw(); }
  if (d.rnd) { st.fit.round = d.rnd; commit(); panel(); return draw(); }
  if (d.bst) { st.trim.style = d.bst; commit(); panel(); return draw(); }
  if (d.pat) { st.pat.type = d.pat; commit(); panel(); return draw(); }
  if (d.spat) { if (/edge|both|eye|rim|loop/.test(d.spat)) { if (/rim|loop/.test(d.spat) && !/rim|loop/.test(st.sidePat.type)) st.hidden.lip = true; if (!/edge|both|eye|rim|loop/.test(st.sidePat.type)) st.hidden.ring = 'none'; } else if (/edge|both|eye|rim|loop/.test(st.sidePat.type) && st.hidden.ring === 'none') st.hidden.ring = 'flow'; st.sidePat.type = d.spat; if (d.spat !== 'none') { st.hidden.flutes = false; if (st.sidePat.color === st.hidden.color) st.sidePat.color = (st.palette.find(q => q.id === (st.hidden.color === 'black' ? 'white' : 'black')) || solids()[0]).id; } commit(); panel(); return ui.view === 'box' ? draw() : setView('box', true); }
  if (d.ring) { st.hidden.ring = d.ring; commit(); panel(); return draw(); }
  if (d.look) return useLook(LOOKS[+d.look]);
  if (d.style) { if (d.style === st.style) return; st.style = d.style; ['front', 'back'].forEach(q => { const a = st.art[q]; if (slim() && a.dy < -14) a.dy = -14; else if (!slim() && a.dy === -14) a.dy = -26; }); commit(); panel(); return setView(ui.view === 'plates' ? 'plates' : 'box', true); }
  if (d.setup) { st.hidden.on = d.setup === 'hidden'; commit(); panel(); return setView('box', true); }
  if (d.hs) { st.hidden.style = d.hs; if (st.seam.on) seamTo(/panel|inside/.test(d.hs)); commit(); panel(); return ui.view === 'box' || ui.view === 'plates' ? draw() : setView('box', true); }
  if (d.close) { ui.close = d.close; return panel(); }
  if (d.ins) { st.insert.type = d.ins; if (d.ins === 'bucket') st.caps.on = true; commit(); panel(); return setView('open', ui.view !== 'open'); }
  if (d.side) { ui.side = d.side; ui.chip = -1; panel(); return setView('box', true); } if (d.joker) { ui.joker = d.joker; ui.chip = -1; return panel(); }
  if (d.c || d.m) return openPop(b);
  if (d.mwho || d.msty || d.mfr) { const m = st.art[k].mono; if (d.mwho) m.who = d.mwho; if (d.msty) m.style = d.msty; if (d.mfr) m.frame = d.mfr; commit(); panel(); return draw(); }
  if (d.mto) { const src = st.art[k].mono; monoTo(d.mto, src); if (d.mto === 'j1') monoTo('j2', src); commit(); panel(); setView({ cap: 'box', top: 'box', tback: 'backs', j1: 'tiles' }[d.mto], true); return msg(`Added to ${{ cap: 'the box ends', top: 'the top', tback: 'the tile backs', j1: 'both jokers' }[d.mto]}. Change it there any time.`, 'ok'); }
  if (d.tws) { const t = st.art[k].tw, o = { shape: d.tws }, bg = under(k); if (d.tws === 'none' && bg) { o.cols = t.cols.filter(c => c !== bg); if (o.cols.length < t.cols.length && !o.cols.includes(t.color) && t.color !== bg) o.cols.push(t.color); if (!o.cols.length) o.cols = [solids().find(q => q.id !== bg).id]; } return setTw(k, o); } if (d.twl) return setTw(k, { lay: d.twl });
  if (d.chip) { ui.chip = ui.chip === +d.chip ? -1 : +d.chip; panel(); const f = P.querySelector(`[data-chip="${d.chip}"]`); return f && f.focus({ preventScroll: true }); }
  if (d.lcx) return setTw(k, { cols: st.art[k].tw.cols.filter((_, i) => i !== +d.lcx) });
  if (d.tsym || d.tlib) { const t = st.art[k].tw, l = d.tlib && lib.logos.find(x => x.id === d.tlib), v = d.tsym || (l && l.svg); if (!v) return; const o = t.ov[ui.chip] = t.ov[ui.chip] || {}; if (o.sym === v) delete o.sym; else o.sym = v; pruneOv(t); return setTw(k, {}); }
  if (d.sym) { useSVG(SYMBOLS[d.sym].svg, SYMBOLS[d.sym].name); if (SYMBOLS[d.sym].size && /top|bottom/.test(k)) setSlot(k, { size: SYMBOLS[d.sym].size, dx: 0, dy: 0 }); return; } if (d.lib) { const l = lib.logos.find(x => x.id === d.lib); return l && useSVG(l.svg, l.name); }
  if (d.px) { const id = st.palette[+d.px].id; st.palette.splice(+d.px, 1); st = normalize(st); commit(); panel(); return draw(); }
  switch (d.a) {
    case 'up': return $('#fSvg').click();
    case 'paste': $('#pasteBox').hidden = !$('#pasteBox').hidden; if (!$('#pasteBox').hidden) $('#pasteTx').focus(); return;
    case 'usePaste': return useSVG($('#pasteTx').value.trim(), 'Pasted SVG', true);
    case 'text': { const s = st.art[k]; if (s.kind === 'text') return; const def = DEFAULT.art[k]; return setSlot(k, { kind: 'text', text: s.text || 'W', size: k === 'band' ? 14 : SLOTS[k].cut ? 9 : SLOTS[k].max > 100 ? 58 : 11, dx: 0, dy: k === 'band' ? 0 : SLOTS[k].cut ? (slim() ? -14 : -26) : k[0] === 'j' ? 5 : 0, rot: 0 }); }
    case 'mono': { if (st.art[k].kind === 'mono') return; monoTo(k); commit(); panel(); draw(); if (innerWidth <= 900) { const b = P.querySelector('[data-mwho]'); scrollBy({ top: b.getBoundingClientRect().top - $('.stagebox').offsetHeight - 40 }); } return msg('Pick who it is for, then type the names.', 'ok'); }
    case 'tiles': { if (st.art[k].kind === 'tiles') return; ui.chip = -1; const big = SLOTS[k].max > 100, cut = SLOTS[k].cut; setSlot(k, { kind: 'tiles', size: k === 'band' ? 58 : cut ? 110 : k === 'cap' ? 60 : big ? 165 : 16, dx: 0, dy: cut && k !== 'band' ? (slim() ? -14 : -26) : k[0] === 'j' ? 5 : 0, rot: 0, flip: false }); const tx = $(`[id="art.${k}.tw.text"]`); if (innerWidth <= 900) { const y = tx.getBoundingClientRect().top - $('.stagebox').offsetHeight - 40; scrollBy({ top: y }); } return msg('Type your words, then tap a tile to change just that one.', 'ok'); }
    case 'lcAdd': { const t = st.art[k].tw, next = solids().find(q => !t.cols.includes(q.id) && q.id !== t.color) || st.palette[0]; return setTw(k, { cols: [...t.cols, next.id] }); }
    case 'chipReset': delete st.art[k].tw.ov[ui.chip]; return setTw(k, {});
    case 'copyTB': { const o = k === 'top' ? 'bottom' : 'top'; st.art[o] = clone(st.art[k]); commit(); draw(); return msg(`Copied to the ${o}.`, 'ok'); }
    case 'none': return setSlot(k, { kind: 'none' });
    case 'center': return setSlot(k, { dx: 0, dy: 0 });
    case 'copyJ': { const o = ui.joker === 'j1' ? 'j2' : 'j1'; st.art[o] = clone(st.art[ui.joker]); commit(); draw(); return msg('Copied.', 'ok'); }
    case 'addFil': st.palette.push({ id: 'c' + Date.now().toString(36), name: 'New filament', hex: '#808080' }); commit(); panel(); return $('#pn' + (st.palette.length - 1)).focus();
    case 'addDual': case 'addDualM': st.palette.push({ id: 'c' + Date.now().toString(36), name: 'New two-color', hex: '#2358c7', hex2: '#6f3fb0', fin: d.a === 'addDual' ? 'silk' : 'matte' }); commit(); panel(); return $('#pn' + (st.palette.length - 1)).focus();
    case 'newset': st.insert.type = 'bucket'; st.caps.on = true; st.hidden.on = false; commit(); panel(); setView('open', ui.view !== 'open'); return msg('Now using the tile bucket and end caps.', 'ok');
    case 'mag': return setView('mag', true);
    case 'ring': return download({ type: 'ring', name: 'Slip test ring', file: 'slip_test_ring' });
    case 'clearBand': { const a = st.art.top, room = L / 2 - st.band.w / 2 - (st.trim.on ? 13 + st.trim.w : 8); a.size = Math.min(a.size, a.kind === 'text' ? 40 : room - 6); a.dx = (st.band.w / 2 + 3 + room / 2) | 0; commit(); panel(); draw(); return msg('The top art now sits beside the band.', 'ok'); }
    case 'tiletest': return download(tileTest());
    case 'test': return download({ type: 'test', name: 'Test fit', file: 'test_fit' });
  }
});
$('#fSvg').addEventListener('change', e => { readSvg(e.target.files[0]); e.target.value = ''; });
const stage = $('#stage');
addEventListener('dragover', e => { e.preventDefault(); stage.classList.add('drop'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) stage.classList.remove('drop'); });
addEventListener('drop', e => { e.preventDefault(); stage.classList.remove('drop'); readSvg(e.dataTransfer.files[0]); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('#pop').hidden = true; $('#modal').hidden = true; }
  if ((e.ctrlKey || e.metaKey) && !/INPUT|TEXTAREA/.test(e.target.tagName) && /^[zy]$/i.test(e.key)) { e.preventDefault(); e.shiftKey || /y/i.test(e.key) ? step(redo, undo) : step(undo, redo); }
});
document.addEventListener('pointerdown', e => { if (!$('#pop').hidden && !e.target.closest('#pop')) $('#pop').hidden = true; });
{ // turn and zoom
  const cv = $('#cv'), ps = new Map(); let pinch = 0;
  cv.addEventListener('pointerdown', e => { ps.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); pinch = 0; });
  cv.addEventListener('pointermove', e => {
    const a = ps.get(e.pointerId); if (!a) return;
    if (ps.size === 1) { cam.th -= (e.clientX - a[0]) * .008; cam.ph = Math.min(3.1, Math.max(.04, cam.ph - (e.clientY - a[1]) * .008)); }
    ps.set(e.pointerId, [e.clientX, e.clientY]);
    if (ps.size === 2) { const [p, q] = [...ps.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) zoom(pinch / d); pinch = d; } render();
  });
  const up = e => { ps.delete(e.pointerId); pinch = 0; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  const zoom = k => { cam.d = Math.min(cam.base * 2.5, Math.max(cam.base * .2, cam.d * k)); };
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * .001)); render(); }, { passive: false });
}

/* ================= 3MF ================= */
const plateColors = items => { const s = []; items.forEach(i => i.parts.forEach(p => { if (!s.includes(p.fil)) s.push(p.fil); })); return s; };
const f4 = n => { const s = n.toFixed(4); return s.indexOf('.') < 0 ? s : s.replace(/\.?0+$/, ''); };
async function make3MF(items, title) {
  const cols = plateColors(items); let id = 2; const objs = [], build = [], cfg = [];
  items.forEach(it => {
    const comps = [], parts = [];
    it.parts.forEach(p => {
      const v = [], t = []; for (let i = 0; i < p.g.v.length; i += 3) v.push(`<vertex x="${f4(p.g.v[i])}" y="${f4(p.g.v[i + 1])}" z="${f4(p.g.v[i + 2])}"/>`); for (let i = 0; i < p.g.t.length; i += 3) t.push(`<triangle v1="${p.g.t[i]}" v2="${p.g.t[i + 1]}" v3="${p.g.t[i + 2]}"/>`);
      const c = cols.indexOf(p.fil), nm = esc(`${p.name} - ${fil(p.fil).name}`);
      objs.push(`<object id="${id}" type="model" pid="1" pindex="${c}" name="${nm}"><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`); comps.push(`<component objectid="${id}"/>`);
      parts.push(`<part id="${id}" subtype="normal_part"><metadata key="name" value="${nm}"/><metadata key="extruder" value="${c + 1}"/></part>`); id++;
    });
    objs.push(`<object id="${id}" type="model" name="${esc(it.name)}"><components>${comps.join('')}</components></object>`);
    const m = it.m; build.push(`<item objectid="${id}" transform="${[0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map(i => f4(m[i])).join(' ')}"/>`);
    cfg.push(`<object id="${id}"><metadata key="name" value="${esc(it.name)}"/><metadata key="extruder" value="1"/>${Object.entries(it.set || {}).map(([k, v]) => `<metadata key="${k}" value="${v}"/>`).join('')}${parts.join('')}</object>`); id++;
  });
  const z = new JSZip(), X = '<?xml version="1.0" encoding="UTF-8"?>\n';
  z.file('[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/><Default Extension="config" ContentType="text/xml"/></Types>');
  z.file('_rels/.rels', X + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>');
  z.file('3D/3dmodel.model', X + `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">Rack Box Designer</metadata><metadata name="Title">${esc(title)}</metadata><resources><basematerials id="1">${cols.map(c => `<base name="${esc(fil(c).name)}" displaycolor="${fil(c).hex.toUpperCase()}"/>`).join('')}</basematerials>${objs.join('')}</resources><build>${build.join('')}</build></model>`);
  z.file('Metadata/model_settings.config', X + `<config>${cfg.join('')}</config>`);
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'model/3mf' });
}
const slug = s => s.replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'rack_box';
async function deliver(filename, data) {
  const dl = await cap('downloads');
  if (dl) { try { await dl.save({ filename, data }); return msg(filename + ' is downloading.', 'ok'); } catch (e) { return e && e.code === 'declined' ? msg('Download canceled.') : msg('The download did not go through: ' + ((e && e.message) || e), 'bad'); } }
  if (window.claude) return msg('Downloads are not available in this view. Open the page on claude.ai in a browser.', 'bad');
  const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); msg(filename + ' is downloading.', 'ok');
}
const cap = n => window.claude && window.claude.use ? Promise.race([window.claude.use(n), new Promise(r => setTimeout(() => r(null), 12000))]).catch(() => null) : Promise.resolve(null);
let busy = false;
async function download(p) {
  if (!G || busy) return; if (!window.JSZip) return msg('The zip library did not load. Reload the page.', 'bad'); busy = true;
  try {
    msg('Building ' + (p === 'all' ? 'every plate' : p.name.toLowerCase()) + '…'); await new Promise(r => setTimeout(r, 30)); const base = slug(st.name);
    if (p !== 'all') await deliver(`${base}_${p.file}.3mf`, await make3MF(guard(() => buildPlate(p)), `${st.name}, ${p.name}`));
    else {
      const z = new JSZip(), l = [{ type: 'test', name: 'Test fit', file: 'test_fit' }, tileTest(), ...(needRing() ? [{ type: 'ring', name: 'Slip test ring', file: 'slip_test_ring' }] : []), ...plateList()], notes = [];
      for (let i = 0; i < l.length; i++) { const it = guard(() => buildPlate(l[i])), fn = `${i}_${l[i].file}.3mf`; z.file(fn, await make3MF(it, l[i].name)); notes.push(`${fn}\n   ${l[i].name}. Filament: ` + plateColors(it).map((c, j) => `${j + 1} ${fil(c).name}`).join(', ')); await new Promise(r => setTimeout(r)); }
      z.file('README.txt', `${st.name}\n\nPLATES (print each once, start with the test pieces)\n${notes.join('\n')}\n\nSETTINGS\nPLA, 0.2 mm layers, no supports. Racks${isHid() ? ' and covers' : slim() ? ' and insert' : ''}${bandOn() ? ', band' : ''}${hasCaps() ? ' and end caps' : ''}: 3 walls, 12% infill. Tiles: 30% infill.${tubeOn() ? ' Bucket: stands on end, add a brim.' : ''}\nPieces are already in print position: box art and tile backs face the plate. Keep them that way up.\nEach color is its own part. Check that the filament numbers above match your AMS.\n\nMAGNETS\n${magCount()} discs, ${st.fit.magD} x ${st.fit.magH} mm, ${isHid() ? 'N52' : 'standard N35'}. ${magRule()}${jointNote()}\nGlue and pull-test every one. Swallowed magnets are a medical emergency; keep loose ones away from children.\n`);
      z.file(base + '.json', JSON.stringify(st)); await deliver(base + '_all_plates.zip', await z.generateAsync({ type: 'blob' }));
    }
  } catch (e) { console.error(e); msg('Could not build the file: ' + e.message, 'bad'); } finally { busy = false; }
}
function openModal(t, h) { $('#mttl').textContent = t; $('#mbody').innerHTML = h; $('#modal').hidden = false; $('#mx').focus(); }
$('#mx').addEventListener('click', () => { $('#modal').hidden = true; }); $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') e.target.hidden = true; });
let shown = [];
$('#dl').addEventListener('click', () => {
  if (!G) return; shown = [{ type: 'test', name: 'Test fit (print first)', file: 'test_fit' }, tileTest(), ...(needRing() ? [{ type: 'ring', name: 'Slip test ring (print before caps or band)', file: 'slip_test_ring' }] : []), ...plateList()];
  const rows = shown.map((p, i) => { const c = guard(() => plateColors(buildPlate(p))); return `<div class="plate"><b>${esc(p.name)}</b><button data-dl="${i}">3MF</button><span class="cs">${c.map((q, j) => `<i class="sw" style="background:${paint(fil(q))}"></i>${j + 1} ${esc(fil(q).name)}`).join(' ')}${c.length > 4 ? `<b style="color:var(--warn)">${c.length} colors: more than one 4-slot AMS holds</b>` : ''}</span></div>`; }).join('');
  openModal('Download for Bambu Studio', `<p class="note">One 3MF per print plate, already in position for a 256 mm bed. Each color is its own part.</p><button class="primary" data-dl="all" style="width:100%;margin:6px 0 12px">All plates (.zip)</button>${rows}<h3>In Bambu Studio</h3><ol class="steps"><li>Open the 3MF. If it asks about a file from another program, choose to load it.</li><li>Check that each part's filament number matches the list above.</li><li>Racks: 3 walls, 12% infill. Tiles: 30% infill. No supports.</li><li>Do not use auto-orient. The art side belongs on the plate.</li></ol>`);
});
$('#mbody').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.dl) { $('#modal').hidden = true; return download(d.dl === 'all' ? 'all' : shown[+d.dl]); }
  if (d.load) { const x = lib.designs.find(q => q.id === d.load); if (x) loadDesign(x.json, x.name); }
  if (d.del) { if (b.dataset.sure) removeItem(d.kind, d.del); else { b.dataset.sure = 1; b.textContent = 'Delete?'; } }
  if (d.a === 'save') { st.name = $('#dname').value.trim().slice(0, 60) || 'My design'; commit(); saveDesign(); }
  if (d.a === 'exp') deliver(slug(st.name) + '.json', JSON.stringify(st)); if (d.a === 'imp') $('#fJson').click();
  if (d.a === 'reset') { $('#modal').hidden = true; loadDesign(DEFAULT, 'The starter design'); }
});
function loadDesign(j, name) { try { st = normalize(typeof j === 'string' ? JSON.parse(j) : clone(j)); commit(); $('#modal').hidden = true; panel(); draw(); msg(name + ' is open.', 'ok'); } catch (e) { msg('That design could not be read.', 'bad'); } }
$('#fJson').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadDesign(await f.text(), f.name); });

/* ================= saved designs and SVGs ================= */
const lib = { designs: [], logos: [], db: null, ready: false }, LK = KEY + '-lib';
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function localLib() { try { const l = JSON.parse(localStorage.getItem(LK)) || {}; lib.designs = l.designs || []; lib.logos = l.logos || []; } catch (e) { /* none */ } }
function saveLocal() { try { localStorage.setItem(LK, JSON.stringify({ designs: lib.designs, logos: lib.logos })); return true; } catch (e) { return false; } }
async function put(kind, item) {
  const { id, ...data } = item, list = lib[kind], i = list.findIndex(x => x.id === id); if (i < 0) list.unshift(item); else list[i] = item;
  if (lib.db) await lib.db.doc(`${kind}/${id}`).set(data); else if (!saveLocal()) throw new Error('This browser is not letting the page save.');
}
async function saveDesign() {
  const same = lib.designs.find(x => x.name === st.name);
  try { await put('designs', { id: same ? same.id : newId(), name: st.name, json: JSON.stringify(st), at: Date.now() }); if (!$('#modal').hidden) designsUI(); msg(`Saved "${st.name}".`, 'ok'); } catch (e) { msg('Could not save: ' + e.message, 'bad'); }
}
async function saveLogo(name, svg) { if (lib.logos.some(l => l.svg === svg)) return; try { await put('logos', { id: newId(), name, svg, at: Date.now() }); panel(); } catch (e) { msg('The SVG is in use, but it could not be saved to My SVGs: ' + e.message, 'warn'); } }
async function removeItem(kind, id) { lib[kind] = lib[kind].filter(x => x.id !== id); try { if (lib.db) await lib.db.doc(`${kind}/${id}`).delete(); else saveLocal(); } catch (e) { msg('Could not delete it: ' + e.message, 'bad'); } designsUI(); panel(); }
function designsUI() {
  const row = (x, k) => `<div class="plate"><b style="overflow-wrap:anywhere">${esc(x.name)}</b><span style="display:flex;gap:6px">${k === 'designs' ? `<button data-load="${esc(x.id)}">Open</button>` : ''}<button data-del="${esc(x.id)}" data-kind="${k}">Delete</button></span></div>`;
  openModal('Designs', `<div class="acts"><input type="text" id="dname" value="${esc(st.name)}" maxlength="60" aria-label="Design name" style="flex:1"><button class="primary" data-a="save">Save</button></div><p class="note">${lib.db ? 'Saved designs and SVGs stay with this page on every device you sign in on.' : 'Saved in this browser only.'}</p>${lib.designs.length ? lib.designs.map(x => row(x, 'designs')).join('') : '<p class="note">No saved designs yet.</p>'}${lib.logos.length ? '<h3>My SVGs</h3>' + lib.logos.map(x => row(x, 'logos')).join('') : ''}<h3>File</h3><div class="acts"><button data-a="exp">Export this design (.json)</button><button data-a="imp">Import (.json)</button><button data-a="reset">Open the starter design</button></div>`);
}
$('#designs').addEventListener('click', designsUI);
async function connect() {
  const db = await cap('db'); if (!db) return; lib.db = db; const mine = { designs: lib.designs, logos: lib.logos }; let first = { designs: true, logos: true };
  for (const k of ['designs', 'logos']) db.collection(k).onSnapshot(s => {
    const docs = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => typeof x.name === 'string' && typeof (k === 'logos' ? x.svg : x.json) === 'string').sort((a, b) => (b.at || 0) - (a.at || 0));
    if (first[k] && !s.metadata?.fromCache) { first[k] = false; mine[k].filter(x => !docs.some(d => d.id === x.id)).forEach(x => { const { id, ...data } = x; db.doc(`${k}/${id}`).set(data).catch(() => {}); docs.push(x); }); }
    lib[k] = docs; if (k === 'logos' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) panel();
  }, () => { lib.db = null; });
}

/* ================= start ================= */
localLib(); syncUndo(); panel(); initGL(); aim('box'); syncViews();
window.claude?.hot?.snapshot?.(() => ({ st, ui }));
window.claude?.hot?.ready?.(d => { if (d && d.st) { st = normalize(d.st); Object.assign(ui, d.ui || {}); last = JSON.stringify(st); panel(); aim(ui.view); draw(); } });
connect();
try {
  const bin = atob(wasmB64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const w = await Module({ wasmBinary: u }); w.setup(); G = makeGeo(w); G.begin(); G.shapeMemo = Object.fromEntries(G.SHAPES.map(k => [k, G.shapePath(k)])); G.end(); drawNow(); panel();
} catch (e) { console.error(e); msg('The 3D engine could not start in this browser: ' + e.message, 'bad'); }
window.__rb = { get st() { return st; }, set st(v) { st = normalize(v); panel(); drawNow(); }, plateList, make3MF, guard, buildPlate, useSVG, ui, setView, plateColors, allArts, parse };
