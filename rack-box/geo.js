// Geometry for the rack-box tile game. Units: mm. No DOM in here, so it can be tested in Node.
import FONTS from './fonts.js?v=31';

export const H = 55, L = 222, WALL = 8, CAP = 9, INK = 0.6, TW = 20, TH = 30, KH = 2;
const TAN = Math.tan(Math.PI / 12), SIN = Math.sin(Math.PI / 12), COS = Math.cos(Math.PI / 12);
const ZB = [38, 24, 10], LIPH = 2.5, LIPW = 1;
const MAG_Y = [26, 82, 140, 196], KEY_Y = [54, 168], KEY_L = 16, MAG_X = [20, 48], KEY_X = 34, KEY_LX = 12;

/* ---- the two box styles. fit = {...st.fit, style} ---- */
export const EDGES = { crisp: 3, soft: 7, round: 15 };
export const RR = fit => EDGES[fit.round] || 15; // radius of the long outside edges
// All inside has no covers, so its side and end designs are pressed into the rack walls
export const wallOn = st => (!!st.sidePat && st.sidePat.type !== 'none') || (!!st.endPat && st.endPat.type !== 'same');
// a line along every edge where two pieces meet, so neighboring lines join into one band
export const seamOf = st => st.style === 'slim' && st.hidden && st.hidden.on && /^(panel|inside)$/.test(st.hidden.style) && st.seam && st.seam.on ? st.seam.w : 0;
export const fitOf = st => { const slim = st.style === 'slim'; if (slim && st.hidden && st.hidden.on) return { ...st.fit, magH: Math.min(3, st.fit.magH), style: 'slim', wide: false, caps: false, joint: false, hide: st.hidden.style, tall: seamOf(st) > 0 || st.hidden.style === 'panel' && !!st.sidePat && /^(edge|both|eye|rim|loop)$/.test(st.sidePat.type), low: seamOf(st) > 0 || !!st.sidePat && /^(edge|both|eye|loop)$/.test(st.sidePat.type), flutes: !!st.hidden.flutes, lines: st.hidden.style === 'inside' && (wallOn(st) || seamOf(st) > 0) }; const caps = slim && !!(st.caps && st.caps.on); return { ...st.fit, style: slim ? 'slim' : 'classic', wide: slim && st.insert.type === 'bucket', caps, joint: !caps || !!st.caps.joint }; };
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
    const { W } = dims(fit), Q = SLIM, QR = RR(fit), w = Q.WALL, h = Q.H, ts = slimTiers(fit.tileT), u = w / 2 + 0.1;
    // outside corner: 45 degrees off the bed, then a curve, so it prints clean without supports
    const c45 = QR * (1 - Math.SQRT1_2), corner = [[2 * c45, 0]];
    const low = Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 + i / 48); return [QR + QR * Math.cos(a), QR + QR * Math.sin(a)]; }); // from the side wall down
    const pts = [[W, 0], [W, w], [ts[2].fx, w]];
    for (let i = 2; i >= 0; i--) { const t = ts[i]; pts.push([t.fx, t.rz], [t.rx, t.rz], [t.ex, t.ez], [t.x, t.z]); }
    pts.push([w, h], [0, h]);
    const prof = cs([[...pts, ...low, ...corner]], 'NonZero');
    const pr = (c, l) => c.extrude(l).transform(frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [0, l, 0]));
    const sw = Q.SWEEP + h - w; // the end wall runs down at 45 degrees to the floor
    const end = fit.hide ? cs([[[W, 0], [W, h], [0, h], ...low, ...corner]], 'NonZero') : cs([[[W, 0], [W, w], [sw, w], [Q.SWEEP, h], [0, h], ...low, ...corner]], 'NonZero').offset(5, 'Round', 2, 48).offset(-5, 'Round', 2, 48).add(prof);
    const zKey = [key(KEY_L, 0, u, Q.KEY, false)], zSlot = [key(KEY_L, fit.gap, u, L - Q.KEY, false)];
    const d = fit.magD + 0.2, mz = fit.magH + 0.1, hole = (x, y) => Manifold.cylinder(mz + 1, d / 2, d / 2, 40).translate([x, y, -mz]);
    const both = a => [...a, ...a.map(y => L - y)];
    const zMag = [...both(Q.MAG_Y).map(y => hole(u, y)), ...[CAP / 2, L - CAP / 2].map(y => hole(20, y))], xMag = both(Q.MAG_YF).map(y => hole(u, y));
    const flipZ = m => m.transform(frame([1, 0, 0], [0, 1, 0], [0, 0, -1], [0, 0, 0]));
    const top = m => m.translate([0, 0, h]), front = m => toFront(m.translate([0, 0, W]));
    const solid = Manifold.union([pr(prof, L), pr(end, CAP), pr(end, CAP).translate([0, L - CAP, 0]), ...zKey.map(top), ...zKey.map(front)]);
    const cut = [...(fit.joint ? [...zMag.map(top), ...xMag.map(front)] : []), ...(fit.caps ? [0, 1].map(e => endMag(fit, Q.CAPMAG[0], Q.CAPMAG[1], e ? L - mz : -1)) : []), ...zSlot.map(m => top(flipZ(m))), ...zSlot.map(m => front(flipZ(m))),
      edge(0.7, 'y', [W, L / 2, 0]), edge(0.7, 'y', [0, L / 2, h]), Manifold.sphere(1, 64).scale([3.2, 24, 6]).translate([0, L / 2, h])];
    [0, L].forEach(y => cut.push(edge(fit.lines ? 0.5 : 2, 'z', [0, y, 0]), edge(2, 'x', [0, y, 0])));
    if (fit.hide) cut.push(...hideCuts(fit));
    if (fit.flutes) { // grooves stop short of the covers, so every cover keeps a clean border
      const dp = fit.hide === 'inside' ? 0.6 : 0.9, n = Math.floor((L - 22) / 5.75), gr = Manifold.union(Array.from({ length: n + 1 }, (_, i) => Manifold.cylinder(h + 5, 2.6, 2.6, 24).translate([dp - 2.6, 11 + i * (L - 22) / n, QR - 2])));
      cut.push(fit.hide === 'inside' ? gr : gr.subtract(alongX(sideFace(fit).add(sideFace(fit).transform([1, 0, 0, 0, -1, 0, 0, 2 * h, 1])).offset(2.2, 'Round', 2, 32), -9, 9)));
    }
    return solid.subtract(Manifold.union(cut));
  }
  /* ---- hidden magnets: pockets loaded from a surface, then covered by a glued-in piece ----
     Everything here is in the rack frame and mirrors end for end, so all four racks stay identical. */
  const EDGE = 5, ENDT = 2, SIDET = 1.6, BACKT = 1.2, SKIN = 0.5, SIDEY = [55, L - 55], PEGY = [46, 64, L - 64, L - 46], mirY = m => m.transform(frame([1, 0, 0], [0, -1, 0], [0, 0, 1], [0, L, 0]));
  const rectc = (x0, x1, y0, y1) => cs([[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]], 'NonZero');
  const bandish = fit => fit.hide === 'stripe' || fit.hide === 'panel', BH = fit => fit.hide === 'panel' ? 12 : 9.5; // half height of the side strip
  function endFace(fit) { // full end shape in box coordinates (x, z)
    const { W, H: h } = dims(fit);
    if (fit.hide === 'bars') return CrossSection.square([2 * W - 42, 40], true).offset(13, 'Round', 2, 64).translate([W, h]);
    if (fit.hide === 'panel') return outline(fit);
    if (fit.hide === 'stripe') return CrossSection.square([2 * W - 1.2, 19], true).translate([W, h]);
    const a = SLIM.SWEEP - 22, t = h - 4.8;
    return cs([[[a, h], [a + t, h - t], [2 * W - a - t, h - t], [2 * W - a, h], [2 * W - a - t, h + t], [a + t, h + t]]], 'NonZero').offset(-3, 'Miter').offset(3, 'Round', 2, 48);
  }
  function sideFace(fit) { // half shapes on the back wall, as (y, z)
    const h = SLIM.H;
    if (fit.hide === 'panel') return rectc(ENDT + 0.1, L - ENDT - 0.1, fit.tall ? (fit.low ? Math.max(10.2, RR(fit)) : 15) : h - 12, h); // tall: covers the whole flat side
    if (fit.hide === 'stripe') return rectc(0.6, L - 0.6, h - 9.5, h);
    const one = y => fit.hide === 'bars' ? CrossSection.square([60, 24], true).offset(6, 'Round', 2, 48).translate([y, h]).intersect(rectc(0, L, 0, h)) : cs([[[y - 28, h], [y - 8, h - 20], [y + 8, h - 20], [y + 28, h]]], 'NonZero');
    return one(SIDEY[0]).add(one(SIDEY[1]));
  }
  const alongX = (c, a, b) => c.extrude(b - a).transform(frame([0, 1, 0], [0, 0, 1], [1, 0, 0], [a, 0, 0]));
  const endPegs = (fit, r, d) => { const { W } = dims(fit), z2 = bandish(fit) ? 33.5 : 20; return [[W - 35, 34.5], [W - 9, z2]].map(([x, z]) => alongY(CrossSection.circle(r, 32).translate([x, z]), ENDT - 0.05, ENDT + d)); };
  const sidePegs = (r, d) => PEGY.map(y => alongX(CrossSection.circle(r, 32).translate([y, SLIM.H - 7.4]), SIDET - 0.05, SIDET + d));
  // strip on the leaning face behind the top row: s runs up the slope, n out of it
  const LEANR = SLIM.LEAN * Math.PI / 180, backFrame = () => { const S = Math.sin(LEANR), C = Math.cos(LEANR), z = SLIM.H - 0.2, x = SLIM.WALL + 0.2 * S / C; return frame([-S, 0, C], [0, 1, 0], [-C, 0, -S], [x, 0, z]); };
  const scoop = () => Manifold.sphere(1, 64).scale([3.2, 24, 6]).translate([0, L / 2, SLIM.H]);
  function hideCuts(fit) {
    const { W } = dims(fit), h = SLIM.H, m = fit.magD + 0.2, k = fit.magH + 0.2, out = [], inside = fit.hide === 'inside', both = a => { out.push(...a, ...a.map(mirY)); };
    if (!inside) {
      const f = endFace(fit), z = bandish(fit) ? h - 5.9 : 22;
      both([alongY(fit.hide === 'panel' ? rectc(-2, W + 1, -2, h + 1) : f.offset(0.15, 'Round', 2, 32).add(f).intersect(rectc(-1, W, 0, h)).add(f.intersect(rectc(-1, W + 1, 0, h + 1))), -1, ENDT),
        box(W - 19 - m / 2, ENDT - 0.2, h - SKIN - k, m, m + 0.2, k), box(W - SKIN - k, ENDT - 0.2, z - m / 2, k, m + 0.2, m), ...endPegs(fit, 1.7, 2.1)]);
      out.push(alongX(sideFace(fit).offset(0.15, 'Round', 2, 32).add(rectc(0, 1, 0, 0.01)), -1, SIDET), ...sidePegs(1.6, 2));
    } else out.push(Manifold.cube([18, L - 2 * CAP - 0.7, 10]).translate([-3, CAP + 0.35, BACKT - 10 + 0.0]).transform(frame([1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0])).transform(backShift()));
    (inside ? [20, 74] : [74]).forEach(y => both([inside ? box(1.2, y - m / 2, h - SKIN - k, 9, m, k) : box(SIDET - 0.1, y - m / 2, h - SKIN - k, m + 0.1, m, k), box(W - SKIN - k, y - m / 2, Q0() - SIDET - m + 0.1, k, m, m)]));
    out.push(box(W - 11.75, CAP + 0.85, Q0() - SIDET, 11.75 - 0.35, L - 2 * CAP - 1.7, 9));
    return out;
  }
  const Q0 = () => SLIM.WALL + 0.02;
  // the slope frame with s flipped to run down the slope from the top edge: (s, y, depth) -> rack
  const backShift = () => { const f = backFrame(); return frame([-f[0], 0, -f[2]], [0, 1, 0], [f[8], 0, f[10]], [f[12], 0, f[14]]); };
  function hideCovers(st, art) { // {ends: four quarters at the y=0 end in box coordinates, side, shelf, back in the rack frame}
    const fit = fitOf(st), { W, H: h } = dims(fit), col = st.hidden.color, g = 0.2, out = { ends: [], side: null, shelf: null, back: null };
    out.shelf = box(W - 11.6, CAP + 1, Q0() - SIDET, 11.1, L - 2 * CAP - 2, SIDET);
    if (fit.hide === 'inside') { out.back = Manifold.cube([11.4, L - 2 * CAP - 1, BACKT]).translate([0, CAP + 0.5, 0]).transform(backShift()); return out; }
    out.side = Manifold.union([alongX(sideFace(fit).intersect(rectc(0, L, 0, h - g)), 0, SIDET), ...sidePegs(1.4, 1.7)]).subtract(scoop());
    const mitre = fit.hide === 'panel', zs = mitre ? sideFace(fit).bounds().min[1] : 0, prism = (pts, a, b) => new CrossSection([pts], 'Positive').extrude(b - a).translate([0, 0, a]);
    if (mitre) { // side and end covers meet at a mitred corner, like a picture frame, so the inlaid lines wrap around it
      const lip = prism([[0, 0.075], [SIDET, ENDT + 0.075], [SIDET, ENDT + 0.2], [0, ENDT + 0.2]], zs, h - g); out.side = Manifold.union([out.side, lip, mirY(lip)]).subtract(Manifold.union([edge(0.4, 'z', [0, 0, 0]), edge(0.4, 'z', [0, L, 0])]));
    }
    const panel = fit.hide === 'panel', scol = out.sideFil = panel ? st.hidden.side : col; out.sideInk = [];
    const sp = bandish(fit) && st.sidePat && st.sidePat.type !== 'none' && (panel || !/^(edge|both|eye|rim|loop)$/.test(st.sidePat.type)) ? st.sidePat : null, framedSide = !!sp && /^(edge|both|eye)$/.test(sp.type), PIN = { type: 'pin' }, trayLine = !!sp && /^(rim|loop)$/.test(sp.type), pinSide = !!sp && sp.type === 'pin', IN = pinSide ? 1.4 : 4, PW = pinSide ? 1.8 : 2, carry = pinSide || (!!sp && sp.type === 'rim'), /* side lines that run around the corner onto the ends */ rimOf = P => { const I = P.offset(-IN - 6, 'Round', 2, 96).offset(6, 'Round', 2, 96); return { inner: I, line: I.subtract(I.offset(-PW, 'Round', 2, 96)) }; }, /* a line kept 4 mm inside the tray's own edge */ edgeW = Math.min(3, Math.max(1.5, st.trim ? st.trim.w : 2.5)), clean = c => c.offset(-0.35, 'Miter').offset(0.35, 'Miter');
    if (sp || panel) {
      const el = d => CrossSection.circle(1, 96).scale([24 + d * 1.5, 6 + d]), fr2 = frame([0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, L / 2, h]), ls = [], SW = seamOf(st), flow = panel && !SW && /flow|deep/.test(st.hidden.ring), bare = panel && (SW > 0 || st.hidden.ring === 'none'); // flow: the lines run straight into a ring at the lip of the notch
      if (flow) ls.push([st.sidePat.color, el(2.8)]);
      else if (panel && !bare) ls.push([st.sidePat.color, el(3.4).subtract(el(1.3))], [col, el(5.2).subtract(el(3.4)).add(el(1.3))]); // ring around the finger notch
      else if (sp && sp.type === 'pin') ls.push([sp.color, el(3.2)]);
      if (trayLine) { // stays the same distance from the seam and from the thumb notch
        const b = L / 2 - ENDT - 0.1, P = (sp.type === 'rim' ? rectc(-300, 300, -100, 0) : rectc(-b, b, Math.max(10.2, RR(fit)) - h, 0)).subtract(el(0)), q = rimOf(P); ls.length = 0;
        ls.push([sp.color, q.line]); if (st.hidden.lip) ls.push([col, P.subtract(q.inner)]);
      } else if (framedSide) { // a frame line that follows the edges of the long side
        const w = L - 2 * (ENDT + 0.1) - 2 * EDGE, t = 2 * (h - Math.max(10.2, RR(fit))) - 5, rr = d => CrossSection.square([w - 2 * d - 8, t - 2 * d - 8], true).offset(4, 'Round', 2, 48);
        ls.push([sp.color, rr(0).subtract(rr(edgeW))]);
        if (sp.type === 'eye') { ls.length = 1; ls[0] = [sp.color, ls[0][1].add(el(0).offset(6, 'Round', 2, 96).subtract(el(0).offset(4, 'Round', 2, 96)))]; } // piping 4 mm outside the thumb notch, touching nothing else
        if (sp.type === 'both') ls.push([sp.color, stripePat(PIN, w - 2 * edgeW - 8).subtract(el(bare ? 4 : flow ? 6.5 : 8.5))]); // seam lines float inside the frame, clear of the notch
      } else if (sp) ls.push([sp.color, stripePat(sp, L + 2).subtract(bare ? empty() : flow ? el(sp.type === 'pin' ? 2.8 : 5) : panel ? el(sp.type === 'pin' ? 5.2 : 7) : sp.type === 'pin' ? el(3.2) : notch())]);
      if (SW) { const P = rectc(-L / 2, L / 2, zs - h, 0).subtract(el(0)), e = P.subtract(P.offset(-SW, 'Round', 2, 96)); ls.forEach(q => { q[1] = q[1].subtract(e); }); ls.push([st.trim.color, e]); }
      const by = new Map(); ls.forEach(([fil, c]) => { if (fil !== scol) by.set(fil, by.has(fil) ? by.get(fil).add(c) : c); });
      const cut = [...by].map(([fil, c]) => ({ fil, p: clean(c).extrude(INK + 1).translate([0, 0, -INK]).transform(fr2) }));
      if (flow && st.hidden.ring === 'deep') cut.forEach(a => { if (a.fil === st.sidePat.color) a.p = a.p.add(el(2.8).extrude(SIDET + 1).translate([0, 0, -SIDET]).transform(fr2)); }); // solid through the strip
      out.sideInk = cut.map(a => ({ fil: a.fil, m: out.side.intersect(a.p) })).filter(a => !a.m.isEmpty()); if (cut.length) out.side = out.side.subtract(Manifold.union(cut.map(a => a.p)));
    }
    const logo0 = art.slice(), f = endFace(fit), one = Manifold.union([alongY(f.intersect(rectc(0, W - g, 0, h - g)), 0, ENDT), ...endPegs(fit, 1.5, 1.8)]).subtract(Manifold.union(panel ? [edge(0.4, 'z', [0, 0, 0]), edge(1.2, 'x', [0, 0, 0]), prism([[-5, -1], [-0.74, -1], [2.46, 3], [-5, 3]], zs - 0.15, h + 1)] : [box(-9, -9, -9, 1, 1, 1)]));
    const et = panel && st.endPat ? st.endPat.type : 'same', ep = et === 'same' ? (sp && sp.type === 'eye' ? { ...sp, type: 'edge' } : sp) : et === 'none' ? null : { ...st.sidePat, type: et }; // the ends can have their own line work
    if (ep && ep.color !== col) { // the logo keeps a plain panel around it
      const O = outline(fit).translate([-W, -h]); const box8 = O.offset(-EDGE - 9, 'Round', 2, 64).offset(8, 'Round', 2, 64);
      const full = et !== 'same' && !/^(edge|both|rim|loop|pin)$/.test(ep.type); // an all-over pattern chosen just for the ends
      let c = full ? pattern({ type: ep.type, size: st.sidePat.size }, 2 * W - 24, 2 * h - 24).subtract(art.length ? sum(art).hull().offset(3, 'Round', 2, 48) : empty()) : carry && /^(edge|both)$/.test(ep.type) ? (a => a.add(a.mirror([0, 1])))(rimOf(rectc(-300, 300, -100, 0).subtract(box8.offset(-IN - PW, 'Round', 2, 64))).line) /* the side lines come around the corner and open up into the frame */
        : carry && ep.type === 'pin' ? CrossSection.union([1, -1].map(q => CrossSection.square([2 * W + 2, PW], true).translate([0, q * (IN + PW / 2)])))
        : /^(rim|loop)$/.test(ep.type) ? (() => { const hole = art.length ? sum(art).hull() : empty(), P = (ep.type === 'rim' ? rectc(-300, 300, -100, 0) : O.intersect(rectc(-300, 300, -100, 0))).subtract(hole), a = rimOf(P).line; return a.add(a.mirror([0, 1])); })() : /^(edge|both)$/.test(ep.type) ? (q => q.subtract(q.offset(-edgeW, 'Round', 2, 64)))(box8) : stripePat(ep, panel ? 2 * W + 2 : 2 * W - 1.2); const framed = panel && /flow|deep/.test(st.hidden.ring) && st.art.cap.kind === 'mono' && (st.art.cap.mono.frame !== 'none' || st.art.cap.mono.style === 'seal'); if (ep.type === 'both' && !carry) { let q = stripePat(PIN, 2 * W - 2 * (EDGE + 1 + edgeW) - 8); if (art.length) { const b = sum(art).bounds(); q = q.subtract(CrossSection.square([b.max[0] - b.min[0] + 8, 30], true).translate([(b.min[0] + b.max[0]) / 2, 0])); } c = c.add(q); }
      if (full || /^(rim|loop)$/.test(ep.type)) { /* already kept clear of the monogram */ } else if (/^(edge|both)$/.test(ep.type)) { if (art.length) c = c.subtract(sum(art).offset(2, 'Round', 2, 24)); } else if (art.length && framed) c = c.subtract(sum(art).hull()); else if (art.length) { const b = sum(art).bounds(); c = c.subtract(CrossSection.square([b.max[0] - b.min[0] + 7, 30], true).translate([(b.min[0] + b.max[0]) / 2, 0])); }
      c = c.offset(-0.35, 'Miter').offset(0.35, 'Miter'); if (!c.isEmpty()) art = [...art, { fil: ep.color, c }];
    }
    const SE = seamOf(st); if (SE && st.trim.color !== col) { // each quarter of the end gets its own outline, stopping at the letter
      const O = outline(fit).translate([-W, -h]), q = O.offset(-SE - 0.8, 'Round', 2, 64).intersect(rectc(-300, -SE, -300, -SE)).offset(-1.5, 'Round', 2, 48).offset(1.5, 'Round', 2, 48), I = [q, q.mirror([1, 0])].reduce((a, b) => a.add(b)), inn = I.add(I.mirror([0, 1]));
      let e = O.offset(1, 'Miter').subtract(inn); if (logo0.length) { const u = sum(logo0).hull(), fr = st.art.cap.kind === 'mono' && (st.art.cap.mono.frame !== 'none' || st.art.cap.mono.style === 'seal'); e = e.subtract(fr ? u.offset(0.01) : u.offset(2.5, 'Round', 2, 48)); }
      art = [...art.map((a, i) => i < logo0.length ? a : { ...a, c: a.c.subtract(e) }), { fil: st.trim.color, c: e }];
    }
    const fr = frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [W, 0, h]), pr = art.filter(a => a.fil !== col).map(a => ({ fil: a.fil, p: a.c.extrude(INK + 1).translate([0, 0, -INK]).transform(fr) }));
    const Z = m => m.transform(frame([1, 0, 0], [0, 1, 0], [0, 0, -1], [0, 0, 2 * h])), X = m => m.transform(frame([-1, 0, 0], [0, 1, 0], [0, 0, 1], [2 * W, 0, 0]));
    out.ends = [one, Z(one), X(Z(one)), X(one)].map(q => { const ps = mergeFil(pr.map(a => ({ fil: a.fil, name: 'end art', m: q.intersect(a.p) })).filter(a => !a.m.isEmpty())); return [{ fil: col, name: 'end cover', m: pr.length ? q.subtract(Manifold.union(pr.map(a => a.p))) : q }, ...ps]; });
    return out;
  }
  // magnets of one rack, slid out through the edge they hold: {m, red} halves, red = the marked side
  function magGuide(st) {
    const fit = fitOf(st), { W } = dims(fit), h = SLIM.H, r = fit.magD * 0.75, t = fit.magH * 0.75, ins = fit.hide === 'inside', list = [];
    const add = (y, x, z, front) => { const key = y < L / 2, half = o => { const c = Manifold.cylinder(t, r, r, 40).translate([0, 0, o ? t : 0]); return front ? c.rotate([0, 90, 0]).translate([W + 9, y, z]) : c.translate([x, y, h + 9]); }; list.push({ m: half(1), red: key }, { m: half(0), red: !key }); };
    (ins ? [20, 74] : [74]).forEach(a => [a, L - a].forEach(y => { add(y, 4.6, 0, false); add(y, 0, 5, true); }));
    if (!ins) [5.1, L - 5.1].forEach(y => { add(y, W - 19, 0, false); add(y, 0, bandish(fit) ? h - 5.9 : 22, true); });
    return list;
  }
  const FAR = [3, 2, 1, 0]; // which quarter, turned around, lands on rack k at the other end
  const alongY = (c, ya, yb) => c.extrude(yb - ya).transform(frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [0, yb, 0]));
  // tile bucket: a straight six-sided tube, closed at y=0 and open at the far end. It slides out through the rack
  // ends, prints standing on its closed end, and stands in a cap during play
  function tubeShape(st) {
    const fit = fitOf(st), { W } = dims(fit), Q = SLIM, h = Q.H, z0 = Q.WALL + 0.3, X = z => Q.SWEEP + h - Q.WALL + 0.95 - (z - Q.WALL);
    const p = [[X(z0), z0], [X(h - 0.6), h - 0.6], [X(h - 0.6), h + 0.6], [X(z0), 2 * h - z0]];
    return cs([[...p, ...p.map(([x, z]) => [2 * W - x, z]).reverse()]], 'NonZero').offset(-3, 'Miter').offset(3, 'Round', 2, 48);
  }
  const inset = (c, d) => c.offset(-d, 'Round', 2, 48), ridge = st => { const c = tubeShape(st); return inset(c, 2.7).subtract(inset(c, 4.7)); };
  function bucket(st) {
    const c = tubeShape(st), a = 0.6, b = L - 0.6, groove = inset(c, 2.35).subtract(inset(c, 5.05));
    return alongY(c, a, b).subtract(alongY(inset(c, 2), a + 5, b + 1)).subtract(alongY(groove, a - 1, a + 3.4));
  }
  // end cap for the y=0 end. Art is on its outside face, which prints on the bed
  function endCap(st, art) {
    const fit = fitOf(st), { W, H: h } = dims(fit), fl = fit.magH + 1.6, inn = outline(fit).offset(st.band.gap, 'Round', 2, 64), out = inn.offset(BAND_T, 'Round', 2, 64);
    const f = frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [W, -fl, h]), steps = [[1.5, 0, 0.4], [1.0, 0.4, 0.8], [0.6, 0.8, 1.2], [0.25, 1.2, 1.6]].map(([d, a, b]) => alongY(out.offset(-d, 'Round', 2, 64), a - fl, b - fl + 0.01));
    let m = Manifold.union([...steps, alongY(out, 1.6 - fl, CAP_D)]).subtract(alongY(inn, 0, CAP_D + 1));
    if (st.insert.type === 'bucket') m = m.add(alongY(ridge(st), -0.1, 3.6)); // plugs the open end, keys into the closed one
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
    const { W, H: h } = dims(fit), R = RR(fit), c = R * (1 - Math.SQRT1_2);
    const q = fit.style === 'slim' ? [...Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1 + i / 48); return [R * (1 + Math.cos(a)), R * (1 + Math.sin(a))]; }), [2 * c, 0]] : [[0, 4], [4, 0]];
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
      if (l.grow) c = c.offset(l.grow, 'Round', 2, 16); // keeps thin letter strokes printable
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

  function borderShape(style, w, h, d) { // the border outline, moved in by d
    const b = CrossSection.square([w - 2 * d, h - 2 * d], true);
    if (style === 'round') { const q = Math.max(1, 9 - d); return CrossSection.square([w - 2 * d - 2 * q, h - 2 * d - 2 * q], true).offset(q, 'Round', 2, 64); }
    if (style === 'notch') { const k = CrossSection.circle(10 + d, 64); return b.subtract(CrossSection.union([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => k.translate([x * w / 2, y * h / 2])))); }
    return b;
  }
  // x runs along the box, y across it with the split between racks at y = 0
  function pattern(pat, w, h, art) {
    const s = pat.size, box = CrossSection.square([w, h], true), out = [], poly = (...p) => out.push(new CrossSection([p], 'NonZero')), both = c => c.add(c.mirror([0, 1]));
    if (pat.type === 'points') { // long triangles from both sides, like a backgammon board
      const n = 2 * Math.round(w / s / 2), b = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + b * i, up = [[x + .3, -h / 2], [x + b - .3, -h / 2], [x + b / 2 + .4, -h * .07], [x + b / 2 - .4, -h * .07]]; if (i % 2 === 0) poly(...up); else poly(...up.map(([a, c]) => [a, -c]).reverse()); }
      return CrossSection.union(out);
    }
    if (pat.type === 'diamond') { const ny = Math.max(1, Math.round(h / s / 1.7 / 2)) * 2, b = h / ny, nx = 2 * Math.round(w / (b * .72) / 2), a = w / nx; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) if (i % 2 === 0 && j % 2 === 0) { const x = -w / 2 + a * i, y = -h / 2 + b * j; poly([x + a - .12, y], [x, y + b - .16], [x - a + .12, y], [x, y - b + .16]); } }
    if (pat.type === 'herring') { const nb = 2 * Math.max(2, Math.round(h / (s * 1.6) / 2)), b = h / nb, t = s * .55, n = Math.ceil(w / t / 2) + 2; for (let j = 0; j < nb; j++) for (let i = -n; i <= n; i++) { const x = i * t * 2, y = -h / 2 + b * j, u = j % 2 ? 0 : b, v = b - u; out.push(new CrossSection([[[x + u, y], [x + u + t, y], [x + v + t, y + b], [x + v, y + b]]], 'NonZero')); } }
    if (pat.type === 'sun') { const small = Math.min(w, h) < 40, z = small ? 0.27 : 1, n = Math.max(small ? 16 : 12, 2 * Math.round((small ? 80 : 300) / s / 2)), hub = art ? 0 : 13 * z; for (let i = 0; i < n; i++) { const a0 = (i + .25) / n * 2 * Math.PI, a1 = (i + .75) / n * 2 * Math.PI; poly([Math.cos(a0) * 6 * z, Math.sin(a0) * 6 * z], [300 * Math.cos(a0), 300 * Math.sin(a0)], [300 * Math.cos(a1), 300 * Math.sin(a1)], [Math.cos(a1) * 6 * z, Math.sin(a1) * 6 * z]); } const c = CrossSection.union(out).intersect(box); return hub ? c.subtract(CrossSection.circle(hub + 3 * (small ? 0.35 : 1), 72)).add(CrossSection.circle(hub, 72)) : c; }
    if (pat.type === 'stripes') { const n = 2 * Math.max(1, Math.round(h / s / 2)) + 1, t = h / (2 * n - 1); for (let i = 0; i < n; i++) out.push(CrossSection.square([w, t], true).translate([0, -h / 2 + t / 2 + 2 * t * i])); }
    if (pat.type === 'frames') { const t = s * .32, g = s * .5; let d = 0, on = true; while (h - 2 * d > 2 * t + 2) { out.push(CrossSection.square([w - 2 * d, h - 2 * d], true).subtract(CrossSection.square([w - 2 * d - 2 * t, h - 2 * d - 2 * t], true))); d += t + g; } }
    if (pat.type === 'deco') { // overlapping fans that open away from the split
      const R = s * 1.05, dy = R * .62, nx = Math.ceil(w / R / 2) + 1, m = Math.ceil(h / 2 / dy) + 1; let c = empty(); const disk = (r, y, o) => CrossSection.union(Array.from({ length: 2 * nx + 1 }, (_, i) => CrossSection.circle(r, 64).translate([(i - nx) * 2 * R + o, y])));
      for (let j = m; j >= 0; j--) { const y = j * dy - R * .35, o = j % 2 ? R : 0, q = r => disk(r, y, o); c = c.subtract(q(R)).add(q(R - .6).subtract(q(R * .74))).add(q(R * .5).subtract(q(R * .28))); }
      return both(c.intersect(rectc(-w / 2, w / 2, 0, h / 2)));
    }
    if (pat.type === 'checker') { // whole squares only; corners pulled in a hair so they never share an edge
      const ny = Math.max(2, 2 * Math.round(h / s / 2)), cy = h / ny, nx = Math.max(2, 2 * Math.round(w / cy / 2)), cx = w / nx;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if ((i + j) % 2 === 0) out.push(CrossSection.square([cx - .1, cy - .1], true).translate([-w / 2 + cx * (i + .5), -h / 2 + cy * (j + .5)]));
      return CrossSection.union(out);
    }
    if (pat.type === 'chevron') { const k = h / 2 * .8, n = Math.ceil((w + k) / s / 2) + 1; for (let i = -n; i <= n; i++) { const x = i * s * 2 + k / 2; out.push(new CrossSection([[[x, 0], [x + s, 0], [x + s - k, h / 2], [x - k, h / 2]], [[x - k, -h / 2], [x + s - k, -h / 2], [x + s, 0], [x, 0]]], 'NonZero')); } }
    if (pat.type === 'diag') { const n = Math.ceil((w + h) / s / 2) + 1; for (let i = -n; i <= n; i++) { const x = i * s * 2; out.push(new CrossSection([[[x - h / 2, -h / 2], [x - h / 2 + s, -h / 2], [x + h / 2 + s, h / 2], [x + h / 2, h / 2]]], 'NonZero')); } }
    if (pat.type === 'hex') { const R = s / Math.sqrt(3), dx = s * 1.5 / Math.sqrt(3) * 1.16, dy = s * 1.16, n = Math.ceil(w / dx / 2) + 1, m = Math.ceil(h / dy / 2) + 1; for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const y = (j + (i & 1 ? .5 : 0)) * dy; if (Math.abs(i * dx) + R > w / 2 + .01 || Math.abs(y) + s / 2 > h / 2 + .01) continue; out.push(CrossSection.circle(R, 6).translate([i * dx, y])); } return out.length ? CrossSection.union(out) : empty(); }
    return CrossSection.union(out).intersect(box);
  }

  // one 19 mm racing stripe, centered on the seam. Turning it half a turn gives the same stripe, so every side piece is identical.
  function stripePat(pat, w) {
    const h = 19, out = [];
    if (pat.type === 'pin') return CrossSection.union([1, -1].map(q => CrossSection.square([w, 1.8], true).translate([0, q * 2.3])));
    if (pat.type === 'checker') { const cy = h / 2, nx = 2 * Math.round(w / cy / 2), cx = w / nx; for (let i = 0; i < nx; i++) out.push(CrossSection.square([cx - .1, cy], true).translate([-w / 2 + cx * (i + .5), (i % 2 ? .5 : -.5) * cy])); }
    else if (pat.type === 'diag') { const t = 9, n = Math.ceil((w + h) / t / 2) + 1; for (let i = -n; i <= n; i++) { const x = i * t * 2 - t / 2; out.push(new CrossSection([[[x - h / 2, -h / 2], [x - h / 2 + t, -h / 2], [x + h / 2 + t, h / 2], [x + h / 2, h / 2]]], 'NonZero')); } }
    else if (pat.type === 'chevron') { // points run outward from the middle, which is what keeps the half turn true
      const t = 8, k = h / 2; for (let x = w / 2 - t; x - k > (w > 180 ? 22 : 0); x -= 2 * t) out.push(...[1, -1].map(q => { const v = [[x - k, -k], [x + t - k, -k], [x + t, 0], [x + t - k, k], [x - k, k], [x, 0]].map(([a, b]) => [q * a, b]); return new CrossSection([q > 0 ? v : v.reverse()], 'NonZero'); }));
    }
    else { const R = 6.5, n = 2 * Math.floor((w - 4) / 17 / 2) + 1, d = (w - 4) / n; for (let i = 0; i < n; i++) out.push(CrossSection.circle(R, 6).translate([(i - (n - 1) / 2) * d, 0])); }
    return CrossSection.union(out).intersect(CrossSection.square([w, h], true));
  }
  const notch = () => CrossSection.circle(1, 64).scale([28, 10]); // keeps patterns off the finger notch

  // side and end designs for All inside: one flat drawing per wall, u along it and v up from the seam
  function wallArt(st, fit, where, art) {
    const { W } = dims(fit), h = SLIM.H, side = where === 'side', sT = st.sidePat ? st.sidePat.type : 'none', eT = st.endPat ? st.endPat.type : 'same', type = side ? sT : eT !== 'same' ? eT : sT === 'eye' ? 'edge' : sT;
    if (type === 'none') return empty();
    const pin = sT === 'pin' || (type === 'pin' && sT !== 'rim'), IN = pin ? 1.4 : 4, PW = pin ? 1.8 : 2, carry = !side && /^(pin|rim)$/.test(sT), eW = Math.min(3, Math.max(1.5, st.trim ? st.trim.w : 2.5)), sq = (w, t) => CrossSection.square([w, t], true), low = rectc(-300, 300, -100, 0), dbl = c => c.add(c.mirror([0, 1]));
    const rim = P => { const I = P.offset(-IN - 6, 'Round', 2, 96).offset(6, 'Round', 2, 96); return dbl(I.subtract(I.offset(-PW, 'Round', 2, 96))); };
    const pins = w => sq(w, PW).translate([0, IN + PW / 2]).add(sq(w, PW).translate([0, -IN - PW / 2])), el = d => CrossSection.circle(1, 96).scale([24 + d * 1.5, 6 + d]);
    if (side) {
      const top = Math.max(10.2, RR(fit)), half = L / 2 - 6, tall = 2 * (h - top), fr = d => sq(2 * half - 2 * d - 8, tall - 2 * d - 13).offset(4, 'Round', 2, 48);
      if (type === 'rim' || type === 'pin') return rim(low.subtract(el(0)));
      if (type === 'loop') return rim(rectc(-L / 2 + 2, L / 2 - 2, top - h, 0).subtract(el(0)));
      if (/^(edge|both|eye)$/.test(type)) { const f = fr(0).subtract(fr(eW)); return type === 'edge' ? f : type === 'eye' ? f.add(el(0).offset(6, 'Round', 2, 96).subtract(el(0).offset(4, 'Round', 2, 96))) : f.add(pins(2 * half - 2 * eW - 8).subtract(el(4))); }
      return pattern(st.sidePat, L - 34, 2 * h - 34).subtract(notch());
    }
    const O = outline(fit).translate([-W, -h]), box8 = O.offset(-14, 'Round', 2, 64).offset(8, 'Round', 2, 64), hole = art.isEmpty() ? empty() : art.hull(), clear = (c, g) => { if (art.isEmpty()) return c; const b = art.bounds(); return c.subtract(sq(b.max[0] - b.min[0] + g, 60).translate([(b.min[0] + b.max[0]) / 2, 0])); };
    if (type === 'rim') return rim(low.subtract(hole));
    if (type === 'loop') return rim(O.intersect(low).subtract(hole));
    if (type === 'pin') return clear(pins(2 * W + 4), 7);
    if (type === 'edge' || type === 'both') { if (carry) return rim(low.subtract(box8.offset(-IN - PW, 'Round', 2, 64))); const f = box8.subtract(box8.offset(-eW, 'Round', 2, 64)); return type === 'edge' ? f : f.add(clear(pins(2 * W - 24 - 2 * eW), 8)); }
    return pattern({ type, size: st.sidePat.size }, 2 * W - 24, 2 * h - 24).subtract(hole.isEmpty() ? hole : hole.offset(3, 'Round', 2, 48));
  }

  const LINES = /^(pin|rim|edge|loop|both|eye)$/;
  /* ---- decorated racks: parts in rack frame ---- */
  function rackParts(st, arts) {
    const fit = fitOf(st), slim = fit.style === 'slim', { W } = dims(fit), SIDES = sidesOf(dims(fit)), base = racks(fit), res = [];
    const layers = {};
    for (const side of ['top', 'bottom']) {
      const a = arts[side].slice();
      const o = slim ? Math.max(6, 2.2 + 2 * RR(fit) * (1 - Math.SQRT1_2)) : 6, e = fit.caps ? CAP_D + 4 : o, w = st.trim.w, bs = st.trim.style || 'line';
      const shape = d => borderShape(bs, L - 2 * e, 2 * W - 2 * o, d);
      const TW = seamOf(st), solid = fit.hide === 'inside', hw = solid ? L / 2 - o : L / 2 - 2, half = TW ? rectc(-hw + TW, hw - TW, TW, W - o - TW) : null, inner = TW ? half.add(half.mirror([0, 1])) : null;
      if (TW) { const keep = a.length ? sum(a).offset(2.5, 'Round', 2, 24) : empty(); a.push({ fil: st.trim.color, c: (solid ? rectc(-hw, hw, o - W, W - o).add(rectc(-L / 2 - 1, L / 2 + 1, -TW, TW)) : rectc(-hw - 1, hw + 1, o - W, W - o)).subtract(inner).subtract(keep) }); } // edge lines on both racks meet down the middle
      if (st.trim.on && !TW) { let ring = shape(0).subtract(shape(w)); if (bs === 'double') ring = ring.add(shape(w + 2).subtract(shape(w + 3.2))); a.push({ fil: st.trim.color, c: ring.subtract(sum(a)) }); }
      if (st.trim.mid && !TW) { const c = CrossSection.square([L - 2 * e, st.trim.midW || 14], true).subtract(sum(a)); a.push({ fil: st.trim.color, c }); } // covers the split between the two racks
      if (st.pat && st.pat.type !== 'none') { // all-over pattern inside the border, kept clear of the art and center stripe
        const q = st.trim.on ? w + (bs === 'double' ? 6.2 : 3) : 0, art = arts[side].length ? sum(arts[side]).offset(3, 'Round', 2, 24) : empty();
        let c = pattern(st.pat, L - 2 * (e + q), 2 * W - 2 * (o + q), !art.isEmpty()).intersect(shape(q)); if (TW) c = pattern(st.pat, 2 * (hw - TW - 2), 2 * (W - o - TW - 2), !art.isEmpty()).intersect(inner.offset(-2, 'Miter')); else if (st.trim.mid) c = c.subtract(CrossSection.square([L, (st.trim.midW || 14) + 6], true));
        c = c.subtract(art).offset(-0.35, 'Miter').offset(0.35, 'Miter'); const big = c.decompose().filter(q => q.area() > 30); c = big.length ? CrossSection.compose(big) : empty(); if (!c.isEmpty()) a.push({ fil: st.pat.color, c });
      }
      if (st.face && st.face.on) a.push({ fil: st.face.color, c: CrossSection.square([L + 4, 2 * W + 4], true).subtract(sum(a)) }); // a colored skin under everything else
      layers[side] = a;
    }
    const UP = fit.hide === 'inside' && seamOf(st) ? st.seam.up || 'color' : '', DEEP = 0.9; let endHole = null;
    const engr = {}, tidy = c => c.offset(-0.35, 'Miter').offset(0.35, 'Miter'); if (fit.lines) { // pressed in, so no color changes
      for (const side of ['front', 'back']) {
        if (LINES.test(st.sidePat.type)) arts = { ...arts, [side]: [] }; // lines and lettering would run into each other
        let t = empty(); if (arts[side].length) { const b = sum(arts[side]).bounds(), mid = (b.min[1] + b.max[1]) / 2, plain = !/^(pin|rim|edge|loop|both|eye)$/.test(st.sidePat.type), lo = plain && mid < -6 ? -60 : b.min[1] - 4, hi = plain && mid > 6 ? 60 : b.max[1] + 4, wide = plain ? L : b.max[0] - b.min[0] + 8; t = CrossSection.square([wide, hi - lo], true).translate([plain ? 0 : (b.min[0] + b.max[0]) / 2, (lo + hi) / 2]); } // lettering keeps its own clear space
        const c = tidy(wallArt(st, fit, 'side', empty()).subtract(t)); if (!c.isEmpty()) engr[side] = c;
      }
      const framedCap = st.art.cap.kind === 'mono' && (st.art.cap.mono.frame !== 'none' || st.art.cap.mono.style === 'seal');
      const { W, H: h } = dims(fit), logo = arts.cap && arts.cap.length ? sum(arts.cap) : empty(), VS = seamOf(st), e = logo.add(tidy(wallArt(st, fit, 'end', logo))).add(VS ? UP === 'insert' ? empty() : rectc(-VS, VS, -h - 1, h + 1).subtract(logo.isEmpty() ? logo : logo.hull().offset(framedCap ? 0.01 : 1.5, 'Round', 2, 48)) : empty()); // the upright seam is a pressed channel
      if (UP === 'color' && !logo.isEmpty()) endHole = framedCap ? logo.hull() : logo.hull().offset(1.5, 'Round', 2, 48); // the seam line stops at the letter
      if (!e.isEmpty()) { SIDES.end0 = { racks: [0, 1, 2, 3], f: frame([1, 0, 0], [0, 0, 1], [0, -1, 0], [W, 0, h]) }; SIDES.end1 = { racks: [0, 1, 2, 3], f: frame([-1, 0, 0], [0, 0, 1], [0, 1, 0], [W, L, h]) }; engr.end0 = engr.end1 = e; }
    }
    for (let k = 0; k < 4; k++) {
      const inv = invM(placeM(st, k)), slots = UP === 'insert' ? seamInserts(st, true) : null, b = slots ? base(k).subtract(slots) : base(k), parts = [], cuts = [], ghosts = []; let calm = null; b.volume();
      for (const [side, d] of Object.entries(SIDES)) {
        if (!d.racks.includes(k)) continue;
        const place = c => c.extrude(INK + 1).translate([0, 0, -INK]).transform(d.f).transform(inv);
        if (layers[side]) layers[side].forEach(a => {
          const p = place(a.c); cuts.push(p);
          if (a.fil !== st.racks[k]) { const q = b.intersect(p); if (!q.isEmpty()) parts.push({ fil: a.fil, m: q, name: side + ' art' }); } else cuts.pop();
        });
        else if (((arts[side] && arts[side].length) || engr[side]) && !(fit.hide && fit.hide !== 'inside')) {
          const own = arts[side] && arts[side].length ? sum(arts[side]) : empty(), c = engr[side] ? own.add(engr[side]) : own;
          if (UP === 'color' && /^end/.test(side)) { // real color on the upright ends
            const put = (q, a, z) => q.extrude(a + 1).translate([0, 0, -a]).transform(d.f).transform(inv), p = put(tidy(c), DEEP), q = b.intersect(p); cuts.push(p); if (!q.isEmpty()) parts.push({ fil: st.trim.color, m: q, name: 'end art' });
            if (endHole) { const n = put(endHole, DEEP); calm = calm ? calm.add(n) : n; }
          } else {
          cuts.push(place(c));
          const g = b.intersect(c.extrude(0.05).translate([0, 0, -INK - 0.04]).transform(d.f).transform(inv));
          if (!g.isEmpty()) ghosts.push(st.paint && st.paint !== 'none' ? { fil: st.paint, m: g, ghost: true, paint: true } : { fil: st.racks[k], m: g, ghost: true }); }
        }
      }
      const body = cuts.length ? b.subtract(Manifold.union(cuts)) : b;
      const BW = fit.hide === 'inside' ? seamOf(st) : 0; if (BW && st.trim.color !== st.racks[k]) { // the last layers of the tray are the seam line: one color change
        body.volume(); /* settle the shape before it is cut twice, or the second draw comes out empty */ const z = SLIM.H - BW, slab = (a, b) => box(-50, -50, a, 400, 600, b - a), line = calm ? slab(z, 200).subtract(calm) : slab(z, 200);
        res.push([{ fil: st.racks[k], m: body.subtract(line), name: 'rack' }, ...mergeFil([...parts, { fil: st.trim.color, m: body.intersect(line), name: 'seam line' }]), ...ghosts.flatMap(q => { if (q.paint) return [q]; q.m.volume(); return [{ ...q, m: q.m.intersect(slab(-50, z)) }, { ...q, fil: st.trim.color, m: q.m.intersect(slab(z, 200)) }].filter(x => !x.m.isEmpty()); })]); continue;
      }
      res.push([{ fil: st.racks[k], m: body, name: 'rack' }, ...mergeFil(parts), ...ghosts]);
    }
    return res;
  }
  // slim line-colored strips that slide into the upright seam corners of a tray. cut: the slots, else the strips themselves
  function seamInserts(st, cut) {
    const fit = fitOf(st), { W } = dims(fit), h = SLIM.H, w = seamOf(st), g = cut ? 0 : 0.1, up = c => c.extrude(h + 20).translate([0, 0, -10]);
    const one = up(cs([[[W - w + g, -5], [W + 5, -5], [W + 5, 3.4 - g], [W - w - 2.2 + g, 3.4 - g], [W - w - 2.2 + g, 2.2 + g], [W - w + g, 1.2 + g]]], 'NonZero')), two = Manifold.union([one, mirY(one)]);
    if (cut) return two; const b = racks(fit)(0); return [b.intersect(one), b.intersect(mirY(one))];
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
  const tileRim = (st, d) => { const k = st.fit.tileEdge, w = TW - 2 * d, h = TH - 2 * d; if (k === 'clip') { const q = Math.max(0.6, 3.6 - d * 0.6); return new CrossSection([[[w / 2, -h / 2 + q], [w / 2, h / 2 - q], [w / 2 - q, h / 2], [q - w / 2, h / 2], [-w / 2, h / 2 - q], [-w / 2, q - h / 2], [q - w / 2, -h / 2], [w / 2 - q, -h / 2]]], 'NonZero'); } return rrect(w, h, Math.max(0.5, (k === 'round' ? 5 : 2) - d)); };
  function blank(T, st) { const a = 0.4; return Manifold.hull([tileRim(st, a).extrude(T), tileRim(st, 0).extrude(T - 2 * a).translate([0, 0, a])]); }
  // suit shapes, drawn about 10 units tall
  const poly = p => cs([p], 'NonZero'), cir = (r, x = 0, y = 0) => CrossSection.circle(r, 48).translate([x, y]), star = (n, R, q) => poly(Array.from({ length: 2 * n }, (_, i) => { const a = Math.PI / 2 + i * Math.PI / n, d = i % 2 ? q : R; return [d * Math.cos(a), d * Math.sin(a)]; }));
  const heart = () => poly(Array.from({ length: 72 }, (_, i) => { const t = i / 72 * 2 * Math.PI; return [16 * Math.sin(t) ** 3 / 3.3, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 3.3]; }).reverse());
  const stem = () => poly([[-1.9, -5.6], [1.9, -5.6], [0.55, -1], [-0.55, -1]]);
  const SHAPE = {
    circle: () => cir(4.4), diamond: () => poly([[4.6, 0], [0, 5.6], [-4.6, 0], [0, -5.6]]), triangle: () => poly([[0, 5.2], [-5.3, -4], [5.3, -4]]), square: () => CrossSection.square([8, 8], true), star: () => star(5, 5.8, 2.7), heart, spade: () => heart().scale([1, -0.92]).translate([0, 0.5]).add(stem()), club: () => CrossSection.union([cir(2.5, 0, 2.7), cir(2.5, -2.5, -0.9), cir(2.5, 2.5, -0.9), cir(1.3, 0, 0.2), stem()]),
    hex: () => CrossSection.circle(5.2, 6).rotate(30), moon: () => cir(5).subtract(cir(4.3, 2.5, 1.1)), drop: () => cir(3.7, 0, -1.6).add(poly([[0, 6], [-3.35, 0.1], [3.35, 0.1]])), leaf: () => cir(7, 3.9, 0).intersect(cir(7, -3.9, 0)).rotate(-35), flower: () => CrossSection.union([0, 1, 2, 3, 4].map(i => cir(2.25, 3.1 * Math.sin(i * 1.2566), 3.1 * Math.cos(i * 1.2566))).concat(cir(2.4))), plus: () => CrossSection.square([3.4, 10], true).add(CrossSection.square([10, 3.4], true)),
    crown: () => poly([[-5, -3.8], [5, -3.8], [5.6, 3.6], [2.6, 0.4], [0, 5], [-2.6, 0.4], [-5.6, 3.6]]), bolt: () => poly([[1.6, 6], [-4, -0.8], [-0.6, -0.8], [-1.8, -6], [4, 1.3], [0.5, 1.3]]),
  };
  function suitShape(st, suit, size, custom) { // centered on its own bounding box, longest side = size
    let c = custom ? CrossSection.union(custom.map(l => cs(l.contours, l.rule))) : (SHAPE[(st.num.shapes || [])[suit]] || SHAPE[['circle', 'diamond', 'triangle', 'square'][suit]])(); const b = c.bounds(), k = size / Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1]); return c.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2]).scale([k, k]);
  }
  const shapePath = id => { const c = SHAPE[id](); return c.toPolygons().map(q => 'M' + q.map(([x, y]) => (x + 7).toFixed(1) + ' ' + (7 - y).toFixed(1)).join('L') + 'Z').join(''); };
  function glyphs(n, st, h, w, x, y) { const t = textContours(String(n), st.num.font), b = bounds(t), k = Math.min(h, w / b.w); return cs(t.map(r => r.map(([a, d]) => [(a - (b.x0 + b.x1) / 2) * k + x, (d - (b.y0 + b.y1) / 2) * h / b.h + y])), 'NonZero'); }
  function numeral(n, suit, st, custom) {
    const N = st.num, lay = N.lay || 'classic', ps = N.pipSize || 4.6, pip = (z, x, y) => suitShape(st, suit, z, custom).translate([x, y]), one = c => [{ fil: st.suits[suit], c }], line = (c, w) => c.subtract(c.offset(-w, 'Miter'));
    if (lay === 'card') { // like a playing card: number in two corners, big shape in the middle
      const h = Math.min(7, N.size * 0.68), w = n > 9 ? 7.4 : 5.4, x = -TW / 2 + 1.7 + w / 2, y = TH / 2 - 2 - h / 2; let g = glyphs(n, st, h, w, x, y); if (n === 6 || n === 9) g = g.add(CrossSection.square([3.6, 0.8], true).translate([x, y - h / 2 - 1.1])); return one(CrossSection.union([g, g.rotate(180), pip(Math.max(7, Math.min(10.5, ps * 1.9)), 0, 0)]));
    }
    if (lay === 'badge') { // the number is cut out of a big shape
      const big = pip(16.6, 0, 1.5), inside = big.offset(-0.8, 'Miter'), b = big.bounds(), fit1 = m => { for (let h = Math.min(9, N.size); h >= 4.4; h -= 0.4) for (const w of [11.5, 9.5, 8]) for (const q of [0.5, 0.42, 0.58, 0.35, 0.65]) { const g = glyphs(m, st, h, Math.min(h * 1.25, w), 0, b.min[1] + (b.max[1] - b.min[1]) * q); if (g.subtract(inside).area() < 0.02) return g; } return null; };
      const best = [10, 12, 13].every(fit1) && fit1(n); // the whole suit keeps one look
      if (best) return one(big.subtract(best).add(CrossSection.square([n === 6 || n === 9 ? 5 : 2, 0.9], true).translate([0, -TH / 2 + 3.4])));
    }
    if (lay === 'band') { const hh = 9.4, y0 = -TH / 2 + 1 + hh / 2, box = tileRim(st, 1).intersect(CrossSection.square([TW, hh], true).translate([0, y0])); return one(box.subtract(pip(Math.min(6.6, Math.max(4, ps * 1.25)), 0, y0)).add(glyphs(n, st, Math.min(13, N.size + 1), 15.6, 0, 5.2))); }
    const fr = lay === 'frame', h = fr ? Math.min(10.5, N.size) : N.size, y = fr ? Math.min(6.2, TH / 2 - 4.2 - h / 2) : Math.min(TH / 2 - 8, TH / 2 - 2.4 - h / 2); let c = glyphs(n, st, h, fr ? 13.6 : 16.4, 0, y);
    if (N.pips) c = c.add(pip(Math.min(ps, TH - 5 - h - (fr ? 4 : 1)), 0, -TH / 2 + (fr ? 7.4 : 6.5))); if (fr) c = c.add(line(tileRim(st, 1.3), 0.8)); return one(c);
  }
  function tileMaker(st, arts) {
    const T = st.fit.tileT, bl = blank(T, st), safe = tileRim(st, 0.8), two = st.tileBack && st.tileBack.on && st.tileBack.color !== st.tile, under = two ? st.tileBack.color : st.tile, mm = two ? Math.min(T - 1.4, st.tileBack.mm) : 0;
    let bk = arts.tback.map(a => ({ fil: a.fil, c: a.c.intersect(safe) })); const bp = st.backPat;
    if (bp && bp.type !== 'none') { // all-over pattern on the back, kept clear of the back art
      const own = bk.length ? CrossSection.union(bk.map(a => a.c)).offset(0.9, 'Round', 2, 24) : empty(), rim = bp.border ? tileRim(st, 1.2).subtract(tileRim(st, 2)) : empty(), q = bp.border ? 2.9 : 1.2; let c = pattern({ type: bp.type, size: bp.size }, TH - 2 * q, TW - 2 * q, !own.isEmpty()).rotate(90).intersect(tileRim(st, q)).subtract(own).offset(-0.22, 'Miter').offset(0.22, 'Miter'); const big = c.decompose().filter(x => x.area() > 0.9); c = big.length ? CrossSection.compose(big) : empty(); bk = [{ fil: bp.color, c: c.add(rim.subtract(own)) }, ...bk];
    }
    const back = bk.filter(a => !a.c.isEmpty() && a.fil !== under).map(a => ({ fil: a.fil, p: a.c.extrude(INK + 1).transform(frame([-1, 0, 0], [0, 1, 0], [0, 0, -1], [0, 0, INK])) }));
    const backParts = mergeFil(back.map(a => ({ fil: a.fil, name: 'back art', m: bl.intersect(a.p) })).filter(p => !p.m.isEmpty()));
    const body0 = back.length ? bl.subtract(Manifold.union(back.map(a => a.p))) : bl;
    return (n, suit) => { // n: 1..13, or 'j1' / 'j2'
      const f = (typeof n === 'string' ? arts[n].map(a => ({ fil: a.fil, c: a.c.intersect(safe) })) : numeral(n, suit, st, arts.suits && arts.suits[suit])).filter(a => a.fil !== st.tile);
      const pr = f.map(a => ({ fil: a.fil, p: a.c.extrude(INK + 1).translate([0, 0, T - INK]) }));
      const fp = pr.map(a => ({ fil: a.fil, name: 'front', m: bl.intersect(a.p) })).filter(p => !p.m.isEmpty());
      const body = pr.length ? body0.subtract(Manifold.union(pr.map(a => a.p))) : body0;
      if (!two) return [{ fil: st.tile, name: 'tile', m: body }, ...mergeFil([...fp, ...backParts])];
      const [hi, lo] = body.splitByPlane([0, 0, 1], mm); return mergeFil([{ fil: st.tile, name: 'tile front', m: hi }, { fil: under, name: 'tile back', m: lo }, ...fp, ...backParts]);
    };
  }

  /* ---- small test print: one strip from each kind of joint ---- */
  function testParts(st) {
    const fit = fitOf(st), r = racks(fit)(0);
    if (fit.hide) { // two mating corners, each with its cover
      const cov = hideCovers(st, []), { W } = dims(fit), ins = fit.hide === 'inside', b = ins ? box(-1, 9.5, 26, 17, 22, 20) : box(W - 40, -1, SLIM.H - 22, 40.5, 15.5, 30), low = ins ? 26 : SLIM.H - 22;
      const cv = ins ? cov.back.intersect(box(-5, 9.5, 20, 30, 21.6, 30)).transform(invM(backShift())) : cov.ends[0][0].m.intersect(box(W - 39.9, -1, low + 0.1, 41, 15, 30)).transform(standM(st));
      const near = r.intersect(b).translate([ins ? 1 : 40 - W, 1, -low]), far = mirY(r).intersect(b).translate([ins ? 1 : 40 - W, 1, -low]), zero = m => { const q = m.boundingBox(); return m.translate([-q.min[0], -q.min[1], -q.min[2]]); };
      const mir = m => zero(m.transform(frame([-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0])));
      const seam = []; if (ins && seamOf(st) && st.seam.up === 'insert') { // the two end corners that meet at the upright seam, each with a short strip. All one color, so the test needs no swaps
        const R = r.subtract(seamInserts(st, true)), c = box(W - 13, -1, SLIM.H - 20, 14, 10.5, 30), flat = frame([0, 0, -1], [0, 1, 0], [1, 0, 0], [0, 0, 0]), [s1, s2] = seamInserts(st).map(m => m.intersect(box(0, -1, SLIM.H - 20, 200, L + 2, 30)).transform(flat)), one = (name, m) => [{ fil: st.racks[0], name, m }];
        seam.push(one('end seam corner', zero(R.intersect(c))), one('end seam corner, mirrored', mir(mirY(R).intersect(c))), one('end seam strip', zero(s1)), one('end seam strip, mirrored', zero(s2)));
      }
      return [[{ fil: st.racks[0], name: 'key half corner', m: zero(near) }], [{ fil: st.racks[0], name: 'slot half corner', m: mir(far) }], [{ fil: st.hidden.color, name: 'cover', m: zero(cv) }], [{ fil: st.hidden.color, name: 'cover, mirrored', m: ins ? zero(cv) : mir(cv) }], ...seam];
    }
    if (fit.style === 'slim') { const cut = (y, n) => [{ fil: st.racks[0], name: n, m: r.intersect(box(-1, y, SLIM.H - 14, 27, 42, 30)).translate([0, -y, 14 - SLIM.H]) }]; const list = [cut(43, 'key half'), cut(L - 85, 'slot half')]; if (fit.caps) list.push([{ fil: st.racks[0], name: 'cap magnet hole', m: r.intersect(box(10, -1, 15, 20, 9.9, 24)).transform(frame([1, 0, 0], [0, 0, -1], [0, 1, 0], [-10, -15, 8.9])) }]); return list; }
    return [[{ fil: st.racks[0], name: 'keys side', m: r.intersect(box(-1, -1, H - 14, H + 9, 33, 30)).translate([0, 0, 14 - H]) }],
      [{ fil: st.racks[0], name: 'slots side', m: r.intersect(box(H - 14, -1, -1, 20, 33, H + 0.98)).transform(frame([0, 0, 1], [0, 1, 0], [-1, 0, 0], [H, 0, 14 - H])) }]];
  }

  // flat picture of a top design, for the picker: SVG path data in a 200 x 116 box
  const patThumb = type => { const c = type === 'none' ? empty() : pattern({ type, size: 16 }, 188, 104); return c.toPolygons().map(q => 'M' + q.map(([x, y]) => (x + 100).toFixed(1) + ' ' + (58 - y).toFixed(1)).join('L') + 'Z').join(''); };
  return { patThumb, shapePath, SHAPES: Object.keys(SHAPE), begin, end, keep, art, rackParts, seamInserts, insert, hideCovers, magGuide, FAR, backInv: () => invM(backShift()), band, endCap, capM, standM, outline, tileMaker, testParts, spinM, placeM, printM, frame, racks, Manifold, CrossSection, cs };
}

export const playM = (st, tier, j) => { // tile standing in a rack
  const fit = fitOf(st), slim = fit.style === 'slim', t = (slim ? slimTiers : tiers)(fit.tileT)[tier], S = slim ? Math.sin(SLIM.LEAN * Math.PI / 180) : SIN, C = Math.sqrt(1 - S * S);
  return [0, 1, 0, 0, -S, 0, C, 0, C, 0, S, 0, t.x + 0.25 * C - S * TH / 2, CAP + 0.9 + TW / 2 + j * 20.25, t.z + 0.25 * S + C * TH / 2, 1];
};
