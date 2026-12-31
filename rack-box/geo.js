// Geometry for the rack-box tile game. Units: mm. No DOM in here, so it can be tested in Node.
import FONTS from './fonts.js?v=5';

export const H = 55, L = 222, WALL = 8, CAP = 9, INK = 0.6, TW = 20, TH = 30, KH = 2;
const TAN = Math.tan(Math.PI / 12), SIN = Math.sin(Math.PI / 12), COS = Math.cos(Math.PI / 12);
const ZB = [38, 24, 10], LIPH = 2.5, LIPW = 1;
const MAG_Y = [26, 82, 140, 196], KEY_Y = [54, 168], KEY_L = 16, MAG_X = [20, 48], KEY_X = 34, KEY_LX = 12;

/* ---- the two box styles. fit = {...st.fit, style} ---- */
export const fitOf = st => { const slim = st.style === 'slim', caps = slim && !!(st.caps && st.caps.on); return { ...st.fit, style: slim ? 'slim' : 'classic', wide: slim && st.insert.type === 'bucket', caps, joint: !caps || !!st.caps.joint }; };
export const CAP_D = 30; // how far an end cap reaches over the racks
const SLIM = { H: 41, WALL: 8.6, ZB: [27, 18.5, 10.2], LEAN: 35, LIP: 2.6, LIPW: 1.3, R: 15, SWEEP: 28.5, MAG_Y: [18, 32, 76], MAG_YF: [18, 32, 76, 100], KEY: 54, INS: 33.8, WIDE: 53.8, CAPMAG: [20, 27] };
export function slimTiers(tileT) {
  const a = SLIM.LEAN * Math.PI / 180, S = Math.sin(a), C = Math.cos(a), T = S / C, slot = tileT + 0.6, out = [];
  let x = SLIM.WALL + (SLIM.H - SLIM.ZB[0]) * T;
  SLIM.ZB.forEach((z, i) => {
    const ex = x + slot * C, ez = z + slot * S, rx = ex - SLIM.LIP * S, rz = ez + SLIM.LIP * C;
    out.push({ x, z, ex, ez, rx, rz, fx: rx + SLIM.LIPW });
    if (i < 2) x = rx + SLIM.LIPW + (rz - SLIM.ZB[i + 1]) * T;
  });
  return out;
}
// quarter size: the closed box is 2W wide, 2H tall, L long
export const dims = fit => fit.style === 'slim' ? { W: Math.ceil((slimTiers(fit.tileT)[2].fx + (fit.wide ? SLIM.WIDE : SLIM.INS) / 2 + 1.2) * 2) / 2, H: SLIM.H, wall: SLIM.WALL } : { W: H, H, wall: WALL };

/* ---- tier positions ---- */
export function tiers(tileT) {
  const slot = tileT + 0.6, out = [];
  let x = WALL + (H - ZB[0]) * TAN;
  ZB.forEach((z, i) => {
    const ex = x + slot * COS, ez = z + slot * SIN, rx = ex + LIPH, rz = ez + LIPH;
    out.push({ x, z, ex, ez, rx, rz, fx: rx + LIPW });
    if (i < 2) x = rx + LIPW + (rz - ZB[i + 1]) * TAN;
  });
  return out;
}

/* ---- text to outlines, cap height = 1, centred ---- */
export function textContours(text, font = 'bold', lineGap = 1.35) {
  const f = FONTS[font] || FONTS.bold, all = [];
  const lines = String(text).split('\n');
  lines.forEach((ln, li) => {
    let x = 0; const row = [];
    for (const ch of ln) {
      const g = f.g[ch] || f.g['?'];
      g[1].forEach(c => { const r = []; for (let i = 0; i < c.length; i += 2) r.push([x + c[i], c[i + 1]]); row.push(r); });
      x += g[0] + 12;
    }
    let a = 1e9, b = -1e9; row.forEach(r => r.forEach(p => { a = Math.min(a, p[0]); b = Math.max(b, p[0]); }));
    const mid = (a + b) / 2, dy = -li * lineGap * f.cap;
    row.forEach(r => all.push(r.map(p => [(p[0] - mid) / f.cap, (p[1] + dy) / f.cap])));
  });
  return all;
}
export const FONT_LIST = Object.entries(FONTS).map(([id, f]) => ({ id, name: f.name }));

export function bounds(contours) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  contours.forEach(r => r.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

export function makeGeo(wasm) {
  const { Manifold, CrossSection } = wasm;

  /* Every engine object made between begin() and end() is freed, unless kept. */
  let arena = null; const kept = new Set();
  const isObj = o => o instanceof Manifold || o instanceof CrossSection;
  const reg = o => { if (arena && isObj(o)) arena.push(o); return o; };
  for (const C of [Manifold, CrossSection]) {
    for (const [holder] of [[C.prototype], [C]]) for (const k of Object.getOwnPropertyNames(holder)) {
      if (['constructor', 'prototype', 'delete', 'isDeleted', 'clone', 'length', 'name'].includes(k)) continue;
      const d = Object.getOwnPropertyDescriptor(holder, k);
      if (!d || typeof d.value !== 'function' || !d.writable) continue;
      holder[k] = function (...a) { return reg(d.value.apply(this, a)); };
    }
  }
  const begin = () => { arena = []; };
  const end = () => { const a = arena || []; arena = null; new Set(a).forEach(o => { if (!kept.has(o)) { try { o.delete(); } catch (e) { /* already freed */ } } }); };
  const keep = o => { kept.add(o); return o; };
  const drop = o => { if (o && kept.delete(o)) { try { o.delete(); } catch (e) { /* freed */ } } };
  const cs = (contours, rule = 'EvenOdd') => reg(new CrossSection(contours.length ? contours : [[[0, 0], [0, 0], [0, 0]]], rule));
  const empty = () => cs([]);
  const box = (x, y, z, w, d, h) => Manifold.cube([w, d, h]).translate([x, y, z]);
  // columns U,V,N and origin O -> 4x4, column major
  const frame = (U, V, N, O) => [...U, 0, ...V, 0, ...N, 0, ...O, 1];

  /* ---- racks ---- */
  // magnet hole running along the box, from y to y + depth + 1
  const endMag = (fit, x, z, y) => Manifold.cylinder(fit.magH + 1.1, fit.magD / 2 + 0.1, fit.magD / 2 + 0.1, 40).transform(frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [x, y + fit.magH + 1.1, z]));
  function slimRack(fit) {
    // One part, used four times: each joint face mates with its own mirror image end for end.
    // The half nearer y=0 has the keys (north), the far half the slots (south).
    const { W } = dims(fit), Q = SLIM, w = Q.WALL, h = Q.H, ts = slimTiers(fit.tileT), u = w / 2 + 0.1;
    // outside corner: 45 degrees off the bed, then a curve, so it prints clean without supports
    const c45 = Q.R * (1 - Math.SQRT1_2), corner = [[2 * c45, 0]];
    const low = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 + i / 48); return [Q.R + Q.R * Math.cos(a), Q.R + Q.R * Math.sin(a)]; }); // from the side wall down
    const pts = [[W, 0], [W, w], [ts[2].fx, w]];
    for (let i = 2; i >= 0; i--) { const t = ts[i]; pts.push([t.fx, t.rz], [t.rx, t.rz], [t.ex, t.ez], [t.x, t.z]); }
    pts.push([w, h], [0, h]);
    const prof = cs([[...pts, ...low, ...corner]], 'NonZero');
    const pr = (c, l) => c.extrude(l).transform(frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [0, l, 0]));
    const sw = Q.SWEEP + h - w; // the end wall runs down at 45 degrees to the floor
    const end = cs([[[W, 0], [W, w], [sw, w], [Q.SWEEP, h], [0, h], ...low, ...corner]], 'NonZero').offset(5, 'Round', 2, 48).offset(-5, 'Round', 2, 48).add(prof);
    const zKey = [key(KEY_L, 0, u, Q.KEY, false)], zSlot = [key(KEY_L, fit.gap, u, L - Q.KEY, false)];
    const d = fit.magD + 0.2, mz = fit.magH + 0.1, hole = (x, y) => Manifold.cylinder(mz + 1, d / 2, d / 2, 40).translate([x, y, -mz]);
    const both = a => [...a, ...a.map(y => L - y)];
    const zMag = [...both(Q.MAG_Y).map(y => hole(u, y)), ...[CAP / 2, L - CAP / 2].map(y => hole(20, y))], xMag = both(Q.MAG_YF).map(y => hole(u, y));
    const flipZ = m => m.transform(frame([1, 0, 0], [0, 1, 0], [0, 0, -1], [0, 0, 0]));
    const top = m => m.translate([0, 0, h]), front = m => toFront(m.translate([0, 0, W]));
    const solid = Manifold.union([pr(prof, L), pr(end, CAP), pr(end, CAP).translate([0, L - CAP, 0]), ...zKey.map(top), ...zKey.map(front)]);
    const cut = [...(fit.joint ? [...zMag.map(top), ...xMag.map(front)] : []), ...(fit.caps ? [0, 1].map(e => endMag(fit, Q.CAPMAG[0], Q.CAPMAG[1], e ? L - mz : -1)) : []), ...zSlot.map(m => top(flipZ(m))), ...zSlot.map(m => front(flipZ(m))),
      edge(0.7, 'y', [W, L / 2, 0]), edge(0.7, 'y', [0, L / 2, h]), Manifold.sphere(1, 64).scale([3.2, 24, 6]).translate([0, L / 2, h])];
    [0, L].forEach(y => cut.push(edge(2, 'z', [0, y, 0]), edge(2, 'x', [0, y, 0])));
    return solid.subtract(Manifold.union(cut));
  }
  const alongY = (c, ya, yb) => c.extrude(yb - ya).transform(frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [0, yb, 0]));
  // one-piece tile bucket: sides flare out 45 degrees over the lower steps, then back in under the upper ones,
  // leaving a hand opening on top. Every slope is 45 degrees, so it prints without supports
  function bucket(st) {
    const fit = fitOf(st), { W } = dims(fit), Q = SLIM, h = Q.H, z0 = Q.WALL + 0.3, zt = 2 * h - Q.WALL - 0.6, ts = slimTiers(fit.tileT), bx = ts[2].fx + 1.6, kz = ts[2].rz + 0.5, t = 2.4;
    const X = z => Q.SWEEP + h - Q.WALL + 0.95 - (z - Q.WALL), sym = p => cs([[...p, ...p.map(([x, z]) => [2 * W - x, z]).reverse()]], 'NonZero');
    const mid = bx - (h - 0.8 - kz), out = [[bx, zt], [bx, 2 * h - kz], [mid, h + 0.8], [mid, h - 0.8], [bx, kz], [bx, z0]], k = t * 0.41;
    const inn = [[bx + t, zt + 1], [bx + t, 2 * h - kz - k], [mid + t, h + 0.1], [mid + t, h - 0.1], [bx + t, kz + k], [bx + t, z0 + 1.6]];
    const pan = sym([[X(z0), z0], [X(h - 0.6), h - 0.6], [X(h - 0.6), h + 0.6], [X(z0), 2 * h - z0]]);
    const gz = 2 * h - 27, grip = cs([[[-17, -7], [17, -7], [17, 0], [8, 9], [-8, 9], [-17, 0]].map(([x, z]) => [W + x, gz + z])], 'NonZero'); // sloped roof, short bridge
    const ya = CAP + 0.4, yb = L - CAP - 0.4, solid = alongY(sym(out), ya, yb), r = 26; // sloped ends shorten the opening
    const ramp = [[ya, 1], [yb, -1]].map(([y, s]) => { const p = [[y, zt - r - 3.4], [y + s * (r + 3.4), zt], [y + s * r, zt], [y, zt - r]]; return cs([s > 0 ? p : p.slice().reverse()], 'NonZero').extrude(2 * W).transform(frame([0, 1, 0], [0, 0, 1], [1, 0, 0], [0, 0, 0])).intersect(solid); });
    const shell = solid.subtract(alongY(sym(inn), ya + 1.6, yb - 1.6));
    return Manifold.union([shell, ...ramp, alongY(pan, 1.6, CAP + 1.9), alongY(pan, L - CAP - 1.9, L - 1.6)]).subtract(Manifold.union([alongY(grip, 0, 7.6), alongY(grip, L - 7.6, L)]));
  }
  // end cap for the y=0 end. Art is on its outside face, which prints on the bed
  function endCap(st, art) {
    const fit = fitOf(st), { W, H: h } = dims(fit), fl = fit.magH + 1.6, inn = outline(fit).offset(st.band.gap, 'Round', 2, 64), out = inn.offset(BAND_T, 'Round', 2, 64);
    const f = frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [W, -fl, h]), steps = [[1.5, 0, 0.4], [1.0, 0.4, 0.8], [0.6, 0.8, 1.2], [0.25, 1.2, 1.6]].map(([d, a, b]) => alongY(out.offset(-d, 'Round', 2, 64), a - fl, b - fl + 0.01));
    let m = Manifold.union([...steps, alongY(out, 1.6 - fl, CAP_D)]).subtract(alongY(inn, 0, CAP_D + 1));
    const [mx, mz] = SLIM.CAPMAG; m = m.subtract(Manifold.union([mx, 2 * W - mx].flatMap(x => [mz, 2 * h - mz].map(z => endMag(fit, x, z, -fit.magH - 0.1)))));
    const pr = art.filter(a => a.fil !== st.caps.color).map(a => ({ fil: a.fil, p: a.c.extrude(INK + 1).translate([0, 0, -INK]).transform(f) }));
    const parts = mergeFil(pr.map(a => ({ fil: a.fil, name: 'cap art', m: m.intersect(a.p) })).filter(a => !a.m.isEmpty()));
    return [{ fil: st.caps.color, name: 'cap', m: pr.length ? m.subtract(Manifold.union(pr.map(a => a.p))) : m }, ...parts];
  }
  const capM = (st, far) => { const { W } = dims(fitOf(st)); return far ? frame([-1, 0, 0], [0, -1, 0], [0, 0, 1], [2 * W, L, 0]) : frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]); };
  // what sits between the racks: a bag cradle or a tile tray, with end panels that fill the swept ends
  function insert(st) {
    if (st.insert.type === 'bucket') return bucket(st);
    const fit = fitOf(st), { W } = dims(fit), Q = SLIM, w = Q.WALL, h = Q.H, zb = w + 0.3, tall = 2 * h - 2 * w - 0.6, cw = Q.INS, x0 = W - cw / 2, y0 = CAP + 0.4, len = L - 2 * CAP - 0.8, t = 1.5;
    const g = 0.4, sw = Q.SWEEP + h - w, k = g * Math.SQRT2, a = Q.SWEEP + k, b = sw + k, zt = zb + tall;
    const half = [[b + zb - w, zb], [a, h], [b + zb - w, zt]];
    let pan = cs([[...half, ...half.map(([x, z]) => [2 * W - x, z]).reverse()]], 'NonZero'); if (pan.area() < 0) pan = pan.mirror([1, 0]);
    pan = pan.offset(-4.5, 'Round', 2, 48).offset(4.5, 'Round', 2, 48).add(cs([[...half, ...half.map(([x, z]) => [2 * W - x, z]).reverse()]], 'NonZero').intersect(cs([[[0, h - 9], [2 * W, h - 9], [2 * W, h + 9], [0, h + 9]]], 'NonZero')));
    const slab = (ya, yb) => pan.extrude(yb - ya).transform(frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [0, yb, 0]));
    let shell = box(x0, y0, zb, cw, len, tall);
    if (st.insert.type === 'tray') shell = shell.subtract(box(x0 + t, y0 + t, zb + t, cw - 2 * t, len - 2 * t, tall)).subtract(Manifold.sphere(1, 64).scale([cw, 32, 24]).translate([W, L / 2, zt]));
    else shell = shell.subtract(box(x0 + t, y0 + t, zb + t, cw - 2 * t, len - 2 * t, tall)).subtract(box(x0 - 1, y0 + 8, zb + 7, cw + 2, len - 16, tall));
    return Manifold.union([shell, slab(1.6, CAP + 1), slab(L - CAP - 1, L - 1.6)]);
  }
  // slide-on band: a tube around the closed box. Built around y=0, box coordinates.
  const BAND_T = 3;
  function outline(fit) { // outside shape of the closed box, x across and z up
    const { W, H: h } = dims(fit), c = SLIM.R * (1 - Math.SQRT1_2);
    const q = fit.style === 'slim' ? [...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 + i / 48); return [SLIM.R * (1 + Math.cos(a)), SLIM.R * (1 + Math.sin(a))]; }), [2 * c, 0]] : [[0, 4], [4, 0]];
    const low = [...q, ...q.slice().reverse().map(([x, z]) => [2 * W - x, z])];
    return cs([[...low, ...low.slice().reverse().map(([x, z]) => [x, 2 * h - z])]], 'NonZero');
  }
  function band(st, art, width) {
    const fit = fitOf(st), { W, H: h } = dims(fit), w = width || st.band.w, o = outline(fit), inn = o.offset(st.band.gap, 'Round', 2, 64), out = inn.offset(BAND_T, 'Round', 2, 64);
    const tube = c => c.extrude(w).transform(frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [0, w / 2, 0]));
    let m = tube(out.subtract(inn)); const ghosts = [];
    // soften the four outside rims
    if (w > 20) for (const s of [-1, 1]) { m = m.subtract(tube(out.offset(5, 'Miter').subtract(out.offset(-0.8, 'Miter'))).translate([0, s * (w - 0.8), 0])); }
    if (art && art.length && w > 20) {
      const c = sum(art).intersect(CrossSection.square([2 * W - 20, w - 5], true)), z = h + st.band.gap + BAND_T;
      for (const f of [frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [W, 0, h + z]), frame([-1, 0, 0], [0, 1, 0], [0, 0, -1], [W, 0, h - z])]) {
        m = m.subtract(c.extrude(3).translate([0, 0, -0.8]).transform(f));
        const gh = c.extrude(0.05).translate([0, 0, -0.79]).transform(f); if (!gh.isEmpty()) ghosts.push(gh);
      }
    }
    return { m, ghosts };
  }
  // standing on its edge: how it prints, and how it is used as a draw bin
  const standM = st => frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [0, 2 * dims(fitOf(st)).H, 0]);
  function key(l, g, x, y, turned) {
    const h = KH + (g ? 0.35 : 0), p = [], w0 = 2.5 + g, w1 = 0.8 + g, l0 = l / 2 + g, l1 = l / 2 - 1.7 + g, y0 = -0.4;
    for (const [a, b, z] of [[w0, l0, y0], [w0, l0, 0], [w1, l1, h]]) for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const u = a * s, v = b * t; p.push(turned ? [x + v, y + u, z] : [x + u, y + v, z]);
    }
    return Manifold.hull(p);
  }
  function keySet(g) {
    const m = KEY_Y.map(y => key(KEY_L, g, WALL / 2, y, false));
    [CAP / 2, L - CAP / 2].forEach(y => m.push(key(KEY_LX, g, KEY_X, y, true)));
    return Manifold.union(m);
  }
  function magSet(fit) {
    const d = fit.magD + 0.2, z = fit.magH + 0.1, c = (x, y) => Manifold.cylinder(z + 1, d / 2, d / 2, 40).translate([x, y, -z]);
    const m = MAG_Y.map(y => c(WALL / 2, y));
    [CAP / 2, L - CAP / 2].forEach(y => MAG_X.forEach(x => m.push(c(x, y))));
    return Manifold.union(m);
  }
  // top joint (z=H) <-> front joint (x=H): swap x and z (a mirror, the parts are symmetric)
  const toFront = m => m.transform(frame([0, 0, 1], [0, 1, 0], [1, 0, 0], [0, 0, 0]));
  const edge = (c, axis, p) => {
    const l = 3 * L, q = c * Math.SQRT2; let m = Manifold.cube([q, q, l], true).rotate([0, 0, 45]);
    if (axis === 'x') m = m.rotate([0, 90, 0]); if (axis === 'y') m = m.rotate([90, 0, 0]);
    return m.translate(p);
  };
  function buildRack(fit, odd) {
    const ts = tiers(fit.tileT), pts = [[0, 0], [H, 0], [H, WALL], [ts[2].fx, WALL]];
    for (let i = 2; i >= 0; i--) { const t = ts[i]; pts.push([t.fx, t.rz], [t.rx, t.rz], [t.ex, t.ez], [t.x, t.z]); }
    pts.push([WALL, H], [0, H]);
    const prof = cs([pts], 'NonZero').extrude(L).transform(frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [0, L, 0]));
    const solid = Manifold.union([prof, box(0, 0, 0, H, CAP, H), box(0, L - CAP, 0, H, CAP, H), keySet(0).translate([0, 0, H])]);
    const mags = magSet(fit), cut = [mags.translate([0, 0, H]), toFront(mags.translate([0, 0, H])),
      toFront(keySet(fit.gap).transform(frame([1, 0, 0], [0, 1, 0], [0, 0, -1], [0, 0, 0])).translate([0, 0, H])),
      edge(4, 'y', [0, L / 2, 0]), edge(0.5, 'y', [H, L / 2, 0]), edge(0.5, 'y', [0, L / 2, H])];
    [0, L].forEach(y => cut.push(edge(2.5, 'z', [0, y, 0]), edge(2.5, 'x', [0, y, 0])));
    // finger scoop on the front and back seams only, so it never cuts the top or bottom art
    cut.push(odd ? Manifold.sphere(1, 48).scale([6, 20, 3.2]).translate([H, L / 2, 0]) : Manifold.sphere(1, 48).scale([3.2, 20, 6]).translate([0, L / 2, H]));
    return solid.subtract(Manifold.union(cut));
  }
  let rackCache = { k: '', r: [] };
  function racks(fit) {
    const k = JSON.stringify(fit);
    if (rackCache.k !== k) { rackCache.r.forEach(drop); rackCache = { k, r: fit.style === 'slim' ? [keep(slimRack(fit))] : [keep(buildRack(fit, false)), keep(buildRack(fit, true))] }; }
    return i => rackCache.r[i % rackCache.r.length];
  }

  // rack k -> closed box: (x,z) -> (z, 2H-x), k times
  function spinM(k) {
    let f = p => p;
    for (let i = 0; i < k; i++) { const g = f; f = p => { const q = g(p); return [q[2], q[1], 2 * H - q[0]]; }; }
    const o = f([0, 0, 0]), c = v => f(v).map((a, i) => a - o[i]);
    return frame(c([1, 0, 0]), c([0, 1, 0]), c([0, 0, 1]), o);
  }
  function invM(m) { // rigid inverse
    const R = [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]], t = [m[12], m[13], m[14]];
    return frame([R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]], R.map(r => -(r[0] * t[0] + r[1] * t[1] + r[2] * t[2])));
  }
  // rack k -> closed box. 0 front bottom, 1 front top, 2 back top, 3 back bottom
  function placeM(st, k) {
    const fit = fitOf(st); if (fit.style !== 'slim') return spinM(k);
    const { W, H: h } = dims(fit);
    return [frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]), frame([1, 0, 0], [0, -1, 0], [0, 0, -1], [0, L, 2 * h]), frame([-1, 0, 0], [0, 1, 0], [0, 0, -1], [2 * W, 0, 2 * h]), frame([-1, 0, 0], [0, -1, 0], [0, 0, 1], [2 * W, L, 0])][k];
  }
  // side of the closed box: which racks it covers and its drawing frame (u right, v up, n outward)
  const sidesOf = ({ W, H: h }) => ({
    front: { racks: [0, 1], f: frame([0, -1, 0], [0, 0, 1], [-1, 0, 0], [0, L / 2, h]) },
    top: { racks: [1, 2], f: frame([0, -1, 0], [1, 0, 0], [0, 0, 1], [W, L / 2, 2 * h]) },
    back: { racks: [2, 3], f: frame([0, 1, 0], [0, 0, 1], [1, 0, 0], [2 * W, L / 2, h]) },
    bottom: { racks: [3, 0], f: frame([0, -1, 0], [-1, 0, 0], [0, 0, -1], [W, L / 2, 0]) },
  });

  /* ---- art: slot + parsed layers -> [{fil, c}] with c a 2D section in mm ---- */
  // layers: [{hex, contours, rule}] in paint order, y up
  function art(slot, layers, scaleTo) {
    if (!layers || !layers.length) return [];
    const b = bounds(layers.flatMap(l => l.contours)), k = slot.size / (scaleTo === 'cap' ? 1 : Math.max(b.w, b.h) || 1);
    const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, r = (slot.rot || 0) * Math.PI / 180, C = Math.cos(r), S = Math.sin(r);
    const tf = ([x, y]) => { const a = (x - cx) * k * (slot.flip ? -1 : 1), d = (y - cy) * k; return [a * C - d * S + slot.dx, a * S + d * C + slot.dy]; };
    const by = new Map(); let cover = empty();
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i]; let c = cs(l.contours.map(q => q.map(tf)), l.rule || 'NonZero');
      (l.clips || []).forEach(k2 => { c = c.intersect(cs(k2.map(q => q.map(tf)), 'NonZero')); });
      const vis = c.subtract(cover), fil = l.fil;
      cover = cover.add(c);
      if (fil && fil !== 'none') by.set(fil, by.has(fil) ? by.get(fil).add(vis) : vis);
    }
    const out = [];
    by.forEach((c, fil) => { // drop slivers thinner than about 0.25 mm, which a 0.4 nozzle cannot print
      const s = c.offset(-0.12, 'Miter').offset(0.12, 'Miter').simplify(0.01);
      if (!s.isEmpty() && s.area() > 0.05) out.push({ fil, c: s });
    });
    return out;
  }
  const sum = list => list.reduce((a, x) => a.add(x.c), empty());

  /* ---- decorated racks: parts in rack frame ---- */
  function rackParts(st, arts) {
    const fit = fitOf(st), slim = fit.style === 'slim', { W } = dims(fit), SIDES = sidesOf(dims(fit)), base = racks(fit), res = [];
    const layers = {};
    for (const side of ['top', 'bottom']) {
      const a = arts[side].slice();
      if (st.trim.on) {
        const o = slim ? 11 : 6, w = st.trim.w, e = fit.caps ? CAP_D + 4 : o, ring = CrossSection.square([L - 2 * e, 2 * W - 2 * o], true).subtract(CrossSection.square([L - 2 * e - 2 * w, 2 * W - 2 * o - 2 * w], true)).subtract(sum(a));
        a.push({ fil: st.trim.color, c: ring });
      }
      layers[side] = a;
    }
    for (let k = 0; k < 4; k++) {
      const inv = invM(placeM(st, k)), b = base(k), parts = [], cuts = [], ghosts = [];
      for (const [side, d] of Object.entries(SIDES)) {
        if (!d.racks.includes(k)) continue;
        const place = c => c.extrude(INK + 1).translate([0, 0, -INK]).transform(d.f).transform(inv);
        if (layers[side]) layers[side].forEach(a => {
          const p = place(a.c); cuts.push(p);
          if (a.fil !== st.racks[k]) { const q = b.intersect(p); if (!q.isEmpty()) parts.push({ fil: a.fil, m: q, name: side + ' art' }); } else cuts.pop();
        });
        else if (arts[side].length) {
          const c = sum(arts[side]); cuts.push(place(c));
          const g = b.intersect(c.extrude(0.05).translate([0, 0, -INK - 0.04]).transform(d.f).transform(inv));
          if (!g.isEmpty()) ghosts.push({ fil: st.racks[k], m: g, ghost: true });
        }
      }
      const body = cuts.length ? b.subtract(Manifold.union(cuts)) : b;
      res.push([{ fil: st.racks[k], m: body, name: 'rack' }, ...mergeFil(parts), ...ghosts]);
    }
    return res;
  }
  function mergeFil(parts) {
    const by = new Map(); parts.forEach(p => { if (by.has(p.fil)) by.get(p.fil).list.push(p.m); else by.set(p.fil, { ...p, list: [p.m] }); });
    return [...by.values()].map(p => ({ fil: p.fil, name: p.name, m: p.list.length > 1 ? Manifold.union(p.list) : p.list[0] }));
  }
  // racks 0 and 2 print on their floor, 1 and 3 on their back wall: the art side is always on the bed
  // (every slim rack prints on its floor)
  const printM = (k, st) => k % 2 && !(st && st.style === 'slim') ? frame([0, 0, 1], [0, 1, 0], [-1, 0, 0], [H, 0, 0]) : frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0]);

  /* ---- tiles: parts with z=0 at the back ---- */
  const rrect = (w, h, r) => CrossSection.square([w - 2 * r, h - 2 * r], true).offset(r, 'Round', 2, 24);
  function blank(T) {
    const a = 0.4, big = rrect(TW, TH, 2), sm = rrect(TW - 2 * a, TH - 2 * a, 1.6);
    return Manifold.hull([sm.extrude(T), big.extrude(T - 2 * a).translate([0, 0, a])]);
  }
  const PIPS = [
    () => CrossSection.circle(2, 40), () => CrossSection.square([3.5, 3.5], true).rotate(45),
    () => cs([[[0, 2.5], [-2.4, -1.7], [2.4, -1.7]]], 'NonZero'), () => CrossSection.square([3.6, 3.6], true)];
  function numeral(n, suit, st) {
    const t = textContours(String(n), st.num.font), b = bounds(t), h = st.num.size, kx = Math.min(h, 16.4 / b.w);
    const y = Math.min(TH / 2 - 8, TH / 2 - 2.4 - h / 2);
    let c = cs(t.map(r => r.map(([a, d]) => [(a - (b.x0 + b.x1) / 2) * kx, (d - (b.y0 + b.y1) / 2) * h / b.h + y])), 'NonZero');
    if (st.num.pips) c = c.add(PIPS[suit]().translate([0, -TH / 2 + 6.5]));
    return [{ fil: st.suits[suit], c }];
  }
  function tileMaker(st, arts) {
    const T = st.fit.tileT, bl = blank(T), safe = rrect(TW - 1.6, TH - 1.6, 1.4);
    const back = arts.tback.map(a => ({ fil: a.fil, p: a.c.intersect(safe).extrude(INK + 1).transform(frame([-1, 0, 0], [0, 1, 0], [0, 0, -1], [0, 0, INK])) })).filter(a => a.fil !== st.tile);
    const backParts = mergeFil(back.map(a => ({ fil: a.fil, name: 'back art', m: bl.intersect(a.p) })).filter(p => !p.m.isEmpty()));
    const body0 = back.length ? bl.subtract(Manifold.union(back.map(a => a.p))) : bl;
    return (n, suit) => { // n: 1..13, or 'j1' / 'j2'
      const f = (typeof n === 'string' ? arts[n].map(a => ({ fil: a.fil, c: a.c.intersect(safe) })) : numeral(n, suit, st)).filter(a => a.fil !== st.tile);
      const pr = f.map(a => ({ fil: a.fil, p: a.c.extrude(INK + 1).translate([0, 0, T - INK]) }));
      const fp = pr.map(a => ({ fil: a.fil, name: 'front', m: bl.intersect(a.p) })).filter(p => !p.m.isEmpty());
      const body = pr.length ? body0.subtract(Manifold.union(pr.map(a => a.p))) : body0;
      return [{ fil: st.tile, name: 'tile', m: body }, ...mergeFil([...fp, ...backParts])];
    };
  }

  /* ---- small test print: one strip from each kind of joint ---- */
  function testParts(st) {
    const fit = fitOf(st), r = racks(fit)(0);
    if (fit.style === 'slim') { const cut = (y, n) => [{ fil: st.racks[0], name: n, m: r.intersect(box(-1, y, SLIM.H - 14, 27, 42, 30)).translate([0, -y, 14 - SLIM.H]) }]; const list = [cut(43, 'key half'), cut(L - 85, 'slot half')]; if (fit.caps) list.push([{ fil: st.racks[0], name: 'cap magnet hole', m: r.intersect(box(10, -1, 15, 20, 9.9, 24)).transform(frame([1, 0, 0], [0, 0, -1], [0, 1, 0], [-10, -15, 8.9])) }]); return list; }
    return [[{ fil: st.racks[0], name: 'keys side', m: r.intersect(box(-1, -1, H - 14, H + 9, 33, 30)).translate([0, 0, 14 - H]) }],
      [{ fil: st.racks[0], name: 'slots side', m: r.intersect(box(H - 14, -1, -1, 20, 33, H + 0.98)).transform(frame([0, 0, 1], [0, 1, 0], [-1, 0, 0], [H, 0, 14 - H])) }]];
  }

  return { begin, end, keep, art, rackParts, insert, band, endCap, capM, standM, outline, tileMaker, testParts, spinM, placeM, printM, frame, racks, Manifold, CrossSection, cs };
}

export const playM = (st, tier, j) => { // tile standing in a rack
  const fit = fitOf(st), slim = fit.style === 'slim', t = (slim ? slimTiers : tiers)(fit.tileT)[tier], S = slim ? Math.sin(SLIM.LEAN * Math.PI / 180) : SIN, C = Math.sqrt(1 - S * S);
  return [0, 1, 0, 0, -S, 0, C, 0, C, 0, S, 0, t.x + 0.25 * C - S * TH / 2, CAP + 0.9 + TW / 2 + j * 20.25, t.z + 0.25 * S + C * TH / 2, 1];
};
