// SVG text -> layers [{hex, contours, rule, clips}] in paint order, y up. Runs in the browser.
const NS = 'http://www.w3.org/2000/svg';

// min = fewest points a subpath needs (2 keeps plain lines, for strokes)
export function pathToContours(d, tol = 0.25, min = 3) {
  const tk = d.match(/[a-zA-Z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [];
  // arc flags may be glued to the next number ("a1 1 0 01.5.5"), so arcs are re-read from raw text
  const segs = d.match(/[a-zA-Z][^a-zA-Z]*(?:[eE][-+]?\d+[^a-zA-Z]*)*/g) || []; if (!tk.length) return [];
  const out = []; let cur = [0, 0], start = [0, 0], ring = null, pc = null, pq = null;
  const push = p => { if (!ring) ring = [start.slice()]; ring.push(p); cur = p; };
  const flush = closed => { if (ring && ring.length >= min) { ring.closed = !!closed; out.push(ring); } ring = null; };
  const cub = (a, b, c, e) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(e[0] - c[0], e[1] - c[1]);
    const n = Math.min(40, Math.max(3, Math.ceil(Math.sqrt(len / tol))));
    for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; push([0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * e[k])); }
  };
  for (const sg of segs) {
    const c0 = sg[0], C = c0.toUpperCase(), rel = c0 !== C; let a = [];
    if (C === 'A') { // rx ry rot flag flag x y
      const re = /\s*,?\s*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/y, fl = /\s*,?\s*([01])/y; let i = 1, k = 0;
      for (;;) { const r = (k % 7 === 3 || k % 7 === 4) ? fl : re; r.lastIndex = i; const m = r.exec(sg); if (!m) break; a.push(+m[1]); i = r.lastIndex; k++; }
    } else a = (sg.slice(1).match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || []).map(Number);
    if (C === 'Z') { if (ring) { cur = start.slice(); flush(true); } pc = pq = null; continue; }
    const N = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[C]; if (!N) continue;
    for (let i = 0; i + N <= a.length; i += N) {
      const v = a.slice(i, i + N), o = rel ? cur : [0, 0], P = j => [v[j] + o[0], v[j + 1] + o[1]], s0 = cur;
      if (C === 'M' && i === 0) { flush(); start = P(0); cur = start.slice(); ring = [cur]; pc = pq = null; continue; }
      if (C === 'M' || C === 'L') push(P(0)); else if (C === 'H') push([v[0] + o[0], cur[1]]); else if (C === 'V') push([cur[0], v[0] + o[1]]);
      if (C === 'C') { const b = P(0), c = P(2), e = P(4); cub(s0, b, c, e); pc = c; pq = null; continue; }
      if (C === 'S') { const b = pc ? [2 * s0[0] - pc[0], 2 * s0[1] - pc[1]] : s0, c = P(0), e = P(2); cub(s0, b, c, e); pc = c; pq = null; continue; }
      if (C === 'Q' || C === 'T') {
        const q = C === 'Q' ? P(0) : pq ? [2 * s0[0] - pq[0], 2 * s0[1] - pq[1]] : s0, e = C === 'Q' ? P(2) : P(0), m = (x, y) => [x[0] + (y[0] - x[0]) * 2 / 3, x[1] + (y[1] - x[1]) * 2 / 3];
        cub(s0, m(s0, q), m(e, q), e); pq = q; pc = null; continue;
      }
      if (C === 'A') {
        let [rx, ry, rot, la, sw] = v; const e = P(5); rx = Math.abs(rx); ry = Math.abs(ry);
        if (!rx || !ry) push(e); else {
          const f = rot * Math.PI / 180, cf = Math.cos(f), sf = Math.sin(f), dx = (s0[0] - e[0]) / 2, dy = (s0[1] - e[1]) / 2, x1 = cf * dx + sf * dy, y1 = -sf * dx + cf * dy;
          const l = x1 * x1 / rx / rx + y1 * y1 / ry / ry; if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
          const den = rx * rx * y1 * y1 + ry * ry * x1 * x1; if (!den) continue;
          const k = (la === sw ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den)), cx1 = k * rx * y1 / ry, cy1 = -k * ry * x1 / rx;
          const cx = cf * cx1 - sf * cy1 + (s0[0] + e[0]) / 2, cy = sf * cx1 + cf * cy1 + (s0[1] + e[1]) / 2;
          const t1 = Math.atan2((y1 - cy1) / ry, (x1 - cx1) / rx); let dt = Math.atan2((-y1 - cy1) / ry, (-x1 - cx1) / rx) - t1;
          if (sw && dt < 0) dt += 2 * Math.PI; if (!sw && dt > 0) dt -= 2 * Math.PI;
          const n = Math.max(4, Math.ceil(Math.abs(dt) / (Math.PI / 24)));
          for (let q = 1; q <= n; q++) { const t = t1 + dt * q / n, X = rx * Math.cos(t), Y = ry * Math.sin(t); push(q === n ? e : [cf * X - sf * Y + cx, sf * X + cf * Y + cy]); }
        }
      }
      pc = pq = null;
    }
    if (C === 'M' && a.length < 2) continue;
  }
  flush(); return out;
}

function shapePath(el) {
  const g = n => parseFloat(el.getAttribute(n)) || 0, t = el.tagName.toLowerCase();
  if (t === 'path') return el.getAttribute('d') || '';
  if (t === 'polygon') return 'M' + (el.getAttribute('points') || '') + 'Z';
  if (t === 'polyline') return 'M' + (el.getAttribute('points') || '');
  if (t === 'line') return `M${g('x1')} ${g('y1')}L${g('x2')} ${g('y2')}`;
  if (t === 'circle' || t === 'ellipse') {
    const rx = t === 'circle' ? g('r') : g('rx'), ry = t === 'circle' ? g('r') : g('ry'), x = g('cx'), y = g('cy');
    return rx && ry ? `M${x - rx} ${y}A${rx} ${ry} 0 1 0 ${x + rx} ${y}A${rx} ${ry} 0 1 0 ${x - rx} ${y}Z` : '';
  }
  if (t === 'rect') {
    const x = g('x'), y = g('y'), w = g('width'), h = g('height'); if (!w || !h) return '';
    let rx = el.hasAttribute('rx') ? g('rx') : g('ry'), ry = el.hasAttribute('ry') ? g('ry') : rx; rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
    if (!rx || !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`;
    return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
  }
  return '';
}
// open or closed line -> outline pieces, all wound the same way so NonZero merges them
function strokeContours(lines, closed, w) {
  const h = w / 2, out = [], disc = (p) => out.push(Array.from({ length: 20 }, (_, i) => [p[0] + h * Math.cos(i * Math.PI / 10), p[1] + h * Math.sin(i * Math.PI / 10)]));
  lines.forEach((r, k) => {
    const pts = closed[k] ? [...r, r[0]] : r;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-6) continue;
      const nx = dy / l * h, ny = -dx / l * h; out.push([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]);
    }
    pts.forEach(disc);
  });
  return out;
}
const hexOf = c => { const m = String(c).match(/[\d.]+/g); if (!m || m.length < 3) return null; return '#' + m.slice(0, 3).map(v => Math.round(+v).toString(16).padStart(2, '0')).join(''); };

export function parseSVG(text) {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml'), root = doc.documentElement, warn = [];
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.querySelector('parsererror')) throw new Error('That is not a valid SVG file.');
  const total = doc.querySelectorAll('*'); if (total.length > 6000) throw new Error('That SVG has too many pieces (over 6,000). Simplify it first.');
  const pics = doc.querySelectorAll('image').length, texts = doc.querySelectorAll('text').length;
  doc.querySelectorAll('script,foreignObject,image,animate,animateTransform,animateMotion,set,iframe,audio,video').forEach(e => e.remove());
  doc.querySelectorAll('*').forEach(e => [...e.attributes].forEach(a => { if (/^on/i.test(a.name) || (/href$/i.test(a.name) && !/^#/.test(a.value.trim()))) e.removeAttribute(a.name); }));
  for (let pass = 0; pass < 4; pass++) { // expand <use>
    const us = [...doc.querySelectorAll('use')]; if (!us.length || us.length > 800) break;
    us.forEach(u => {
      const id = (u.getAttribute('href') || u.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '').slice(1), t = id && doc.getElementById(id);
      if (!t || t.contains(u)) { u.remove(); return; }
      const g = doc.createElementNS(NS, 'g'); [...u.attributes].forEach(a => { if (!/^(x|y|width|height|id)$|href$/i.test(a.name)) g.setAttribute(a.name, a.value); });
      g.setAttribute('transform', `${u.getAttribute('transform') || ''} translate(${parseFloat(u.getAttribute('x')) || 0} ${parseFloat(u.getAttribute('y')) || 0})`);
      const c = t.cloneNode(true); c.removeAttribute('id');
      if (c.tagName.toLowerCase() === 'symbol') while (c.firstChild) g.appendChild(c.firstChild); else g.appendChild(c);
      u.replaceWith(g);
    });
  }
  const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-9999px;top:0;width:400px;height:400px;overflow:hidden';
  const sh = host.attachShadow({ mode: 'open' }), imp = document.importNode(root, true); // shadow root keeps the file's own <style> away from this page
  imp.setAttribute('width', '400'); imp.setAttribute('height', '400'); sh.appendChild(imp); document.body.appendChild(host);
  try {
    const layers = [], vb = imp.viewBox && imp.viewBox.baseVal, ref = vb && vb.width ? Math.max(vb.width, vb.height) : 400;
    const mat = (el, r) => { const m = el.getCTM() || { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }; return r.map(q => q.map(([x, y]) => [m.a * x + m.c * y + m.e, -(m.b * x + m.d * y + m.f)])); };
    const SEL = 'path,polygon,polyline,line,rect,circle,ellipse', tol = ref / 1500;
    const paint = v => { if (!v || v === 'none') return null; const u = v.match(/url\(["']?#([^"')]+)/); if (!u) return hexOf(v); const s = imp.querySelector('#' + CSS.escape(u[1])); const st = s && s.querySelector('stop'); warn.push('Gradients are printed as one flat color.'); return st ? hexOf(getComputedStyle(st).stopColor) : '#808080'; };
    imp.querySelectorAll(SEL).forEach(el => {
      if (el.closest('defs,clipPath,mask,symbol,pattern,marker')) return;
      const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden') return;
      let op = 1; const clips = [];
      for (let e = el; e && e !== imp.parentNode; e = e.parentElement) {
        op *= parseFloat(getComputedStyle(e).opacity || 1);
        if (getComputedStyle(e).display === 'none') return;
        const cp = (getComputedStyle(e).clipPath || '').match(/#([^"')]+)/) || (e.getAttribute('clip-path') || '').match(/#([^"')]+)/), c = cp && imp.querySelector('#' + CSS.escape(cp[1]));
        if (c) { const box = []; c.querySelectorAll(SEL).forEach(x => { const tmp = document.createElementNS(NS, 'g'); if (x.getAttribute('transform')) tmp.setAttribute('transform', x.getAttribute('transform')); el.parentNode.insertBefore(tmp, el); box.push(...mat(tmp, pathToContours(shapePath(x), tol)).map(ccw)); tmp.remove(); }); if (box.length) clips.push(box); }
        if (e === imp) break;
      }
      if (op < 0.1) return;
      const d = shapePath(el); if (!d) return;
      const rings = pathToContours(d, tol), f = paint(st.fill), s = paint(st.stroke), sw = parseFloat(st.strokeWidth) || 0;
      if (f && parseFloat(st.fillOpacity) > 0.1 && el.tagName.toLowerCase() !== 'line' && rings.length) layers.push({ hex: f, contours: mat(el, rings), rule: st.fillRule === 'evenodd' ? 'EvenOdd' : 'NonZero', clips });
      if (s && sw > 0 && parseFloat(st.strokeOpacity) > 0.1) {
        const lines = pathToContours(d, tol, 2);
        const q = strokeContours(lines, lines.map(l => l.closed), sw); if (q.length) layers.push({ hex: s, contours: mat(el, q).map(ccw), rule: 'NonZero', clips });
      }
    });
    if (!layers.length) throw new Error(pics ? 'That SVG only holds a photo, not shapes. Trace it to vectors first.' : texts ? 'That SVG only holds live text. Convert the text to outlines first, or use Text here.' : 'No printable shapes were found in that SVG.');
    if (pics) warn.push('A photo inside the SVG was skipped.'); if (texts) warn.push('Live text was skipped. Convert it to outlines to print it.'); if (imp.querySelector('mask')) warn.push('Masks are ignored.');
    return { layers, warn: [...new Set(warn)] };
  } finally { host.remove(); }
}
const ccw = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a < 0 ? r.slice().reverse() : r; };
