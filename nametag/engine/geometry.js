// Turns a design (see DEFAULT in catalog.js) into printable solids.
// Coordinates are the finished tag lying on its back: x across, y up the tag, z out of the front.
import { MECH as M, mech, zoom, FONTS, SMALL_FONT, NUMBER_FONT, fontById, frameById, trimById } from './catalog.js';

const SEG = 64; // facets on a full circle
const up = v => Math.round(v / M.layer - 1e-6 + 0.4999) * M.layer; // next whole layer

export async function createEngine({ Module, wasmUrl, parseFont, loadFont, icons, surfaces }) {
  const wasm = await Module(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
  wasm.setup();
  const { CrossSection: CS, Manifold: MF } = wasm;

  // WebAssembly objects are not garbage collected. Collect everything a build creates and free it at the end.
  let arena = null;
  const reg = r => {
    if (!arena || !r) return r;
    if (Array.isArray(r)) r.forEach(reg);
    else if (r instanceof CS || r instanceof MF) arena.add(r);
    return r;
  };
  for (const C of [CS, MF]) {
    for (const o of [C.prototype, Object.getPrototypeOf(C.prototype), C]) { // the library hands out a wrapper: the real methods sit one level up
      for (const k of Object.getOwnPropertyNames(o)) {
        const d = Object.getOwnPropertyDescriptor(o, k);
        if (!d || typeof d.value !== 'function' || !d.writable || ['constructor', 'delete', 'deleteLater', 'isDeleted', 'clone', 'isAliasOf'].includes(k)) continue;
        const f = d.value;
        o[k] = function (...a) { return reg(f.apply(this, a)); };
      }
    }
  }
  const scoped = fn => {
    const outer = arena; arena = new Set();
    try { return fn(); } finally {
      for (const o of arena) { try { if (!o.isDeleted || !o.isDeleted()) o.delete(); } catch { /* already gone */ } }
      arena = outer;
    }
  };

  const fonts = new Map();
  async function needFont(id) {
    if (!fonts.has(id)) {
      const p = Promise.resolve(loadFont(fontById(id))).then(b => parseFont(b));
      fonts.set(id, p);
      fonts.set(id, await p);
    }
    return fonts.get(id);
  }
  const prepare = d => Promise.all([d.font, SMALL_FONT, NUMBER_FONT].map(needFont));

  // ---------- 2D helpers ----------
  const poly = p => reg(new CS([p]));
  const rect = (x0, y0, x1, y1) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  const circle = (r, x = 0, y = 0, n = SEG) => CS.circle(r, n).translate([x, y]);
  const off = (c, r) => (Math.abs(r) < 1e-6 ? c : c.simplify(0.004).offset(r, 'Round', 2, SEG)); // points almost on top of each other make offsets drop whole pieces
  const smooth = (c, r) => off(off(off(c, -r), 2 * r), -r);
  const empty = () => reg(new CS([]));
  const size2 = c => { const b = c.bounds(); return { x0: b.min[0], y0: b.min[1], x1: b.max[0], y1: b.max[1], w: b.max[0] - b.min[0], h: b.max[1] - b.min[1] }; };
  const largest = c => { const l = c.decompose(); return l.length < 2 ? c : l.reduce((a, b) => (b.area() > a.area() ? b : a)); };
  const box = ([x, y, a], w, h) => rect(-w / 2, -h / 2, w / 2, h / 2).rotate(a * 180 / Math.PI).translate([x, y]);
  // Evenly spaced points along an outline, mirrored left to right: [x, y, direction].
  function walk(c, pitch, even = 4) {
    const P = largest(c).toPolygons().sort((a, b) => area(b) - area(a))[0], n = P.length; let k = -1, at = -1e9;
    for (let i = 0; i < n; i++) { const [x, y] = P[i], [u, v] = P[(i + 1) % n]; if ((x > 0) !== (u > 0)) { const q = y + (v - y) * x / (x - u); if (q > at) { at = q; k = i; } } }
    const R = [[0, at], ...P.slice(k + 1), ...P.slice(0, k + 1), [0, at]], D = [0]; for (let i = 1; i < R.length; i++) D.push(D[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1]));
    const N = Math.max(even, Math.round(D.at(-1) / pitch / even) * even), out = []; let j = 1;
    for (let i = 0; i < N; i++) { const t = (i + 0.5) * D.at(-1) / N; while (D[j] < t) j++; const f = (t - D[j - 1]) / (D[j] - D[j - 1] || 1), a = R[j - 1], b = R[j]; out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, Math.atan2(b[1] - a[1], b[0] - a[0])]); }
    return out;
  }
  const center = c => { const s = size2(c); return c.translate([-(s.x0 + s.x1) / 2, -(s.y0 + s.y1) / 2]); };
  // Stretch sideways by dx at both ends only: this is the shape of the tuck-under lips.
  const widen = (c, dx) => c.add(c.translate([dx, 0])).add(c.translate([-dx, 0])).add(c.translate([dx / 2, 0])).add(c.translate([-dx / 2, 0]));

  function flatten(path) {
    const out = []; let c = null, x = 0, y = 0;
    const add = (a, b) => { c.push([a, -b]); x = a; y = b; };
    const curve = (p1, p2, p3) => {
      const p0 = [x, y];
      const dd = Math.hypot(p0[0] - 2 * p1[0] + p2[0], p0[1] - 2 * p1[1] + p2[1]) + Math.hypot(p1[0] - 2 * p2[0] + p3[0], p1[1] - 2 * p2[1] + p3[1]);
      const n = Math.max(2, Math.min(16, Math.ceil(Math.sqrt(dd * 0.75 / 1.2)))); // glyphs are flattened at 1000 units per em
      for (let i = 1; i <= n; i++) {
        const t = i / n, u = 1 - t;
        const q = k => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k];
        c.push([q(0), -q(1)]);
      }
      x = p3[0]; y = p3[1];
    };
    for (const s of path.commands) {
      if (s.type === 'M') { c = []; out.push(c); add(s.x, s.y); }
      else if (s.type === 'L') add(s.x, s.y);
      else if (s.type === 'C') curve([s.x1, s.y1], [s.x2, s.y2], [s.x, s.y]);
      else if (s.type === 'Q') curve([x + 2 / 3 * (s.x1 - x), y + 2 / 3 * (s.y1 - y)], [s.x + 2 / 3 * (s.x1 - s.x), s.y + 2 / 3 * (s.y1 - s.y)], [s.x, s.y]);
    }
    return out.filter(p => p.length > 2);
  }

  // Text outline with capital height = 1, baseline at y = 0. track = extra gap between letters, in cap heights.
  function textShape(str, fontId, track = 0) {
    const f = fonts.get(fontId), em = 1000, cap = fontById(fontId).cap, k = 1 / (em * cap);
    const missing = []; const contours = []; let x = 0, prev = null;
    for (const ch of str) {
      const g = f.charToGlyph(ch);
      if ((!g || g.index === 0) && ch !== ' ') { missing.push(ch); continue; }
      if (prev) x += (f.getKerningValue(prev, g) || 0) * em / f.unitsPerEm;
      contours.push(...flatten(g.getPath(x, 0, em)));
      x += g.advanceWidth * em / f.unitsPerEm + track * em * cap; prev = g;
    }
    const cs = contours.length ? reg(CS.nonZero(contours)).scale([k, k]).simplify(0.0008) : empty();
    return { cs, missing };
  }

  const iconMap = new Map(icons.map(i => [i.id, i]));
  function iconShape(id, num) { // longest side = 1
    const blank = num && (id === 'apron' || id === 'apron-blank');
    const i = iconMap.get(blank ? 'apron-blank' : id); if (!i) return null;
    let c = reg(CS.evenOdd(i.p)).scale([0.001, 0.001]);
    if (blank) {
      const t = center(textShape(num, NUMBER_FONT, 0.08).cs), s = size2(t);
      const k = Math.min(0.235 / s.h, 0.6 / s.w);
      c = c.subtract(t.scale([k, k]).translate([0, -0.235]));
    }
    return c;
  }

  // Face patterns: drawn once in data/surfaces.json, then cut to the opening of every tag.
  const surfaceMap = new Map();
  function surfaceShape(id, open) { // drawn 100 x 50 mm, enlarged when the opening is longer than that
    if (!surfaces?.[id]) return null;
    if (!surfaceMap.has(id)) { const keep = arena; arena = null; surfaceMap.set(id, CS.evenOdd(surfaces[id].p).scale([0.05, 0.05])); arena = keep; }
    const c = surfaceMap.get(id), s = open ? size2(open) : { w: 0 }; return s.w <= 98 ? c : c.scale([s.w / 98, s.w / 98]);
  }

  // Leaves, stars and dots are left out whole when they would touch the artwork. Only the frame may crop them.
  const SCATTER = new Set(['leaf', 'stars', 'confetti', 'halftone', 'tread']);
  function scatter(id, drawing, inner, clear) {
    return CS.union([empty(), ...drawing.decompose().filter(c => c.intersect(clear).isEmpty()).map(c => [c.intersect(inner), c.area()]).filter(([c, a]) => c.area() > a * 0.45).map(q => q[0])]);
  }

  // ---------- outlines ----------
  // body = the plain outline that the opening follows. outer = body plus decoration such as gear teeth.
  function outline(shape, w, h) {
    const a = w / 2, b = h / 2, only = c => ({ body: c, outer: c }), mirrored = q => poly([...q, ...q.map(([x, y]) => [-x, y]).reverse()]), P = [];
    if (shape === 'pill') return only(off(rect(-a + b, -0.01, a - b, 0.01), b - 0.01));
    if (shape === 'cut') { const c = h * 0.19; return only(smooth(mirrored([[a - c, -b], [a, -b + c], [a, b - c], [a - c, b]]), 0.8)); }
    if (shape === 'console') { const c = h * 0.17, t = h * 0.055, u = a * 0.52; return only(smooth(mirrored([[u, -b], [u + t * 1.4, -b + t], [a - c, -b + t], [a, -b + t + c], [a, b - t - c], [a - c, b - t], [u + t * 1.4, b - t], [u, b]]), 0.8)); }
    if (shape === 'hex') { const c = h * 0.25; return only(smooth(mirrored([[a - c, -b], [a, 0], [a - c, b]]), 1.6)); }
    if (shape === 'deco') { const c = h * 0.1; return only(smooth(mirrored([[a - 2 * c, -b], [a - 2 * c, -b + c], [a - c, -b + c], [a - c, -b + 2 * c], [a, -b + 2 * c], [a, b - 2 * c], [a - c, b - 2 * c], [a - c, b - c], [a - 2 * c, b - c], [a - 2 * c, b]]), 0.7)); }
    if (shape === 'ticket') { const r = h * 0.17; let c = rect(-a, -b, a, b); for (const [x, y] of [[-a, -b], [a, -b], [a, b], [-a, b]]) c = c.subtract(circle(r, x, y)); return only(smooth(c, 0.7)); }
    if (shape === 'ribbon') { const c = h * 0.17; return only(smooth(mirrored([[a, -b], [a - c, 0], [a, b]]), 0.8)); }
    if (shape === 'roof') { const c = h * 0.16; return only(smooth(mirrored([[a - 1.5, -b], [a, -b + 1.5], [a, b - c], [0, b]]), 1.5)); }
    if (shape === 'crest') { // flat shoulders with a small peak, sides that sweep down to a soft point
      const t = h * 0.07, d = h * 0.24, n = 16;
      for (let i = 0; i <= n; i++) { const q = i / n; P.push([a * Math.sin(q * Math.PI / 2) ** 0.9, -b + d * (1 - Math.cos(q * Math.PI / 2)) ** 1.1]); }
      P.push([a, b - t * 2.1], [a - t * 2.1, b - t], [a * 0.3, b - t], [0, b]); return only(smooth(mirrored(P), 1.1));
    }
    if (shape === 'bowed') {
      const rise = h * 0.1, y = b - rise, R = (a * a + rise * rise) / (2 * rise), n = 40;
      const arc = s => { for (let i = 0; i <= n; i++) { const x = s * (a - 2 * a * i / n); P.push([x, s * (y + Math.sqrt(R * R - x * x) - (R - rise))]); } };
      arc(1); arc(-1); return only(smooth(poly(P), 3));
    }
    if (shape === 'gear') {
      const e = 1.3, body = soft(a - e, b - e, 0.2), t = walk(body, 5.2);
      return { body, outer: smooth(body.add(CS.union(t.map(p => box(p, 2.7, 2 * e)))), 0.35) };
    }
    if (shape === 'stamp') { const body = soft(a - 0.9, b - 0.9, 0.1), edge = off(body, 0.9); return { body, outer: smooth(edge.subtract(CS.union(walk(edge, 3.3).map(p => circle(0.95, p[0], p[1], 24)))), 0.3) }; }
    if (shape === 'bubble') { const e = h * 0.13, body = soft(a, b - e / 2, 0.34).translate([0, e / 2]); return { body, outer: smooth(body.add(mirrored([[0.6, -b], [4.6, -b + e + 0.5], [5.4, -b + e + 3], [0, -b + e + 3]])), 0.6) }; }
    return only(soft(a, b, 0.3));
  }
  // Rectangle whose corners ease in and out of the curve, softer than a plain radius.
  function soft(a, b, share) {
    const r = 2 * b * share, P = [], n = 18, k = 2 / 2.7;
    for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let i = 0; i <= n; i++) { const t = (sx * sy > 0 ? i : n - i) / n * Math.PI / 2; P.push([sx * (a - r + r * Math.cos(t) ** k), sy * (b - r + r * Math.sin(t) ** k)]); }
    return poly(P);
  }

  const inside = (art, region) => art.subtract(region).area() < 0.02;

  // Fine line work just inside the frame.
  function trimShape(id, open, h) {
    const ring = (a, b) => off(open, -a).subtract(off(open, -b)), s = size2(open);
    if (id === 'line') return ring(0.9, 1.5);
    if (id === 'double') return ring(0.8, 1.4).add(ring(2.0, 2.6));
    if (id === 'brackets') { const c = CS.union([1, -1].flatMap(x => [1, -1].map(y => rect(...(x > 0 ? [s.x1 - h * 0.3, 0] : [s.x0, 0]), ...(x > 0 ? [s.x1, 0] : [s.x0 + h * 0.3, 0])).add(rect(Math.min(x * s.x1, x * (s.x1 - h * 0.3)), Math.min(y * s.y1, y * (s.y1 - h * 0.24)), Math.max(x * s.x1, x * (s.x1 - h * 0.3)), Math.max(y * s.y1, y * (s.y1 - h * 0.24))))))); return ring(0.8, 1.7).intersect(c); }
    if (id === 'stitch') return CS.union(walk(off(open, -1.35), 3.4).map(p => off(box(p, 1.6, 0.1), 0.35)));
    if (id === 'beads') return CS.union(walk(off(open, -1.45), 2.5).map(p => circle(0.62, p[0], p[1], 20)));
    if (id === 'ticks') { const t = [], W = Math.ceil(s.w / 4); for (let i = -W; i <= W; i++) t.push(i % 5 ? rect(i * 2 - 0.27, s.y0, i * 2 + 0.27, s.y0 + 1.9) : rect(i * 2 - 0.35, s.y0, i * 2 + 0.35, s.y0 + 2.6)); const up = CS.union(t); return up.add(up.mirror([0, 1])).intersect(off(open, -0.6)).subtract(rect(s.x0, -s.h * 0.3, s.x1, s.h * 0.3)); }
    if (id === 'hazard') return ring(0.5, 2.5).intersect(surfaceShape('hazard').scale([0.55, 0.55]));
    if (id === 'bolts') { const hex = CS.circle(1.75, 6), slot = rect(-0.95, -0.3, 0.95, 0.3); return CS.union(boltSpots(open).map(([x, y], i) => hex.subtract(slot.rotate(i % 2 ? 60 : -60)).translate([x, y]))); }
    return null;
  }
  function boltSpots(open) {
    const p = off(open, -2.6).toPolygons()[0], far = (x, y) => p.reduce((a, q) => (x * q[0] * 0.8 + y * q[1] > x * a[0] * 0.8 + y * a[1] ? q : a)), q = [far(1, 1), far(1, -1)];
    return q.flatMap(([x, y]) => [[x, y], [-x, y]]);
  }

  // ---------- layout: what goes on the face ----------
  function layout(d) {
    const notes = [];
    const cased = s => (d.upper ? String(s || '').toLocaleUpperCase() : String(s || '')).trim();
    const joined = !!fontById(d.font).joined, track = joined ? 0 : d.letters === 'outline' ? 0.05 : d.letters === 'block' ? 0.08 : 0.03;
    const nameT = textShape(cased(d.name) || ' ', d.font, track);
    const teamT = textShape(cased(d.team), SMALL_FONT, 0.1);
    const hasName = !nameT.cs.isEmpty(), hasTeam = !teamT.cs.isEmpty();
    // What the font of the second line lacks, hardly any other font here has.
    const never = [...new Set([...(nameT.missing.length ? textShape(cased(d.name), SMALL_FONT, 0).missing : []), ...teamT.missing])];
    if (never.length) notes.push({ level: hasName ? 'warn' : 'stop', code: 'script', text: `Most fonts here have no "${never.join(' ')}". Latin letters always print.` });
    else if (nameT.missing.length) notes.push({ level: 'warn', code: 'glyph', text: `This font has no "${[...new Set(nameT.missing)].join(' ')}". Pick another font to print it.` });
    const icon = d.iconPos === 'none' || !d.icon ? null : iconShape(d.icon, d.num);
    const contour = d.shape === 'contour', k0 = zoom(d.w, d.h), S = { w: d.w / k0, h: d.h / k0 }; // everything below is drawn small and enlarged k0 times at the end
    const banner = d.layout === 'banner' && hasTeam && !contour, panel = d.layout === 'panel' && icon && !contour;
    const two = d.letters === 'outline' || d.letters === 'block'; // letters in two colors
    const grow = d.letters === 'outline' ? 0.75 : d.letters === 'block' ? 1.1 : 0; // room the second color takes around the letters

    let outer = null, open = null;
    const own = frameById(contour ? 'slim' : d.frame).rim; let m = mech(d.w), rim = (own + m.rim) / k0;
    if (!contour) { const q = outline(d.shape, S.w, S.h); outer = q.outer.simplify(0.012); open = off(q.body, -rim).simplify(0.012); }
    const o = open ? size2(open) : { w: S.w, h: S.h, x0: -S.w / 2, x1: S.w / 2, y0: -S.h / 2, y1: S.h / 2 };
    const trimId = contour ? 'none' : d.trim, trim = trimId === 'none' ? null : trimShape(trimId, open, S.h);
    const pad = trimById(trimId).pad + grow;
    const bandH = banner ? o.h * 0.31 : 0, mid = (o.y0 + o.y1) / 2;
    const room = { w: o.w - 2 * pad, h: o.h - (banner ? pad + bandH + 1.4 : 2 * pad), y: mid + (banner ? (bandH + 1.4 - pad) / 2 : 0) };
    let region = contour ? null : off(open, -pad + 0.05);
    if (trimId === 'bolts') region = region.subtract(CS.union(boltSpots(open).map(([x, y]) => circle(2.4 + grow, x, y))));

    // A name with a space or a hyphen may sit on one line or two, whichever prints bigger.
    const full = cased(d.name), options = [nameT.cs]; let split = null;
    for (const { index: i } of full.matchAll(/\s+|(?<=\S-)(?=\S)/g)) {
      const l = [full.slice(0, i), full.slice(i).trim()].map(t => textShape(t, d.font, track).cs), b = l.map(size2), w = Math.max(b[0].w, b[1].w); if (l.some(c => c.isEmpty())) continue;
      if (!split || w < split.w) split = { w, cs: l[0].translate([-(b[0].x0 + b[0].w / 2), 1.32]).add(l[1].translate([-(b[1].x0 + b[1].w / 2), 0])) };
    }
    if (split) options.push(split.cs);
    const tb = hasTeam ? size2(teamT.cs) : null;
    const ib = icon ? size2(icon) : null;
    const twoLine = hasTeam && !banner;
    const both = icon && d.iconPos === 'both';
    const maxW = contour ? S.w - 2 : room.w;
    const maxH = contour ? S.h * 0.7 : room.h;

    const arrange = (k, nameCs, share) => {
      const nb = hasName ? size2(nameCs) : { w: 1, h: 1, x0: 0, y0: 0 };
      const H = maxH * k, W = maxW * k, sides = both ? 2 : 1;
      const iw = icon ? Math.min(W * share, Math.min(H * (panel ? 0.92 : 1), 26) * ib.w / ib.h) : 0;
      const ih = icon ? iw * ib.h / ib.w : 0;
      const gapI = icon ? Math.max(2, W * 0.035) + grow + (panel ? 2.6 : 0) : 0;
      const avail = W - sides * (icon ? iw + gapI : 0);
      const lines = nameCs === options[0] ? 1 : 2;
      let gapT = 0, ts = 0, th = 0, tw = 0;
      const small = twoLine ? Math.max(H * 0.2, 2.9 * tb.h) : 0; // second line, never below a printable height
      const nh = Math.min(twoLine ? Math.min(H * (lines === 2 ? 0.7 : 0.62), H - small - 1.6) : H * (icon ? 0.86 : 0.8), avail / nb.w * nb.h);
      const ns = nh / nb.h, nw = nb.w * ns;
      if (twoLine) {
        ts = Math.min(small / tb.h, Math.max(ns * 0.52, 3.2), avail / tb.w); th = tb.h * ts; tw = tb.w * ts;
        gapT = Math.min(H * 0.15, Math.max(1.6, ns * 0.32));
      }
      const bw = Math.max(nw, tw), bh = nh + (twoLine ? gapT + th : 0);
      return { nb, nameCs, H, W, iw, ih, gapI, ns, nw, nh, ts, th, tw, gapT, bw, bh, total: bw + sides * (icon ? iw + gapI : 0) };
    };
    const compose = k => {
      // The icon matches the height of the text beside it, so neither one towers over the other.
      let best = null;
      const wantH = d.num && /^apron/.test(d.icon) ? 13.5 : 0; // digits on the apron need room to print
      for (const cs of options) {
        let q = null;
        for (let share = both ? 0.24 : 0.32; share >= 0.119; share -= 0.01) {
          const t = arrange(k, cs, share); if (q && t.ih < wantH) break;
          q = t; if (!icon || t.ih <= (panel ? t.H : Math.max(t.bh * (both ? 1.02 : 1.2), twoLine ? 0 : Math.min(t.H * 0.95, t.bh * 1.7)))) break;
        }
        if (!best || q.ns > best.ns * 1.05) best = q;
      }
      const { nb, iw, ih, gapI, ns, nh, ts, gapT, th, bw, bh, total } = best;
      const x0 = -total / 2, left = icon && d.iconPos !== 'right';
      const cx = x0 + (left ? iw + gapI : 0) + bw / 2, top = room.y + bh / 2;
      const letters = [];
      if (hasName) letters.push(best.nameCs.scale([ns, ns]).translate([cx - (nb.x0 + nb.w / 2) * ns, top - nh - nb.y0 * ns]));
      if (twoLine) letters.push(teamT.cs.scale([ts, ts]).translate([cx - (tb.x0 + tb.w / 2) * ts, top - bh - tb.y0 * ts]));
      const ics = [];
      if (icon) {
        const ic = icon.scale([ih / ib.h, ih / ib.h]);
        if (left) ics.push(ic.translate([x0 + iw / 2, room.y]));
        if (d.iconPos === 'right' || both) ics.push(ic.translate([-x0 - iw / 2, room.y]));
      }
      return { letters: letters.length ? CS.union(letters) : empty(), icons: ics.length ? CS.union(ics) : empty(), nLetters: letters.length, blocks: [...letters, ...ics.map(i => i.hull())], nameCap: ns, teamCap: ts, iconH: Math.max(iw, ih), bw, split: -x0 - iw - gapI / 2 + 0.3 };
    };

    let a = compose(1);
    if (!contour) for (let i = 0, k = 1; i < 30 && !inside(a.letters.add(a.icons), region); i++) { k *= 0.97; a = compose(k); }

    // Everything raised is sorted into two layers: `edge` (outlines, panels, printed patterns) and `ink` (letters, icon) on top of it.
    let edge = empty(), ink = a.letters, extra = empty(), panels = null;
    if (banner) {
      const inner = off(open, trim ? 0.9 - pad + grow : -0.7), bb = size2(inner);
      let band = inner.intersect(rect(bb.x0, bb.y0, bb.x1, bb.y0 + bandH - 0.6));
      const bs = size2(band), m0 = size2(band.intersect(rect(bs.x0, bs.y0 + bs.h * 0.45, bs.x1, bs.y0 + bs.h * 0.55)));
      let ts = Math.min(bs.h * 0.54 / tb.h, (m0.w - 8) / tb.w), t = null;
      for (let i = 0; i < 30; i++, ts *= 0.96) {
        t = teamT.cs.scale([ts, ts]).translate([-(tb.x0 + tb.w / 2) * ts, bs.y0 + bs.h / 2 - (tb.y0 + tb.h / 2) * ts]);
        if (inside(t, off(band, -0.9))) break;
      }
      a.teamCap = ts;
      if (two) { edge = edge.add(band); ink = ink.add(t); } else extra = extra.add(band.subtract(t));
    }
    if (panel) { // a slanted block of color behind the icon
      const inner = off(open, trim ? 0.9 - pad + grow : -0.7), lean = 0.16, x = a.split, y0 = o.y0 + (banner ? bandH + 0.9 : 0);
      panels = CS.union((both ? [1, -1] : d.iconPos === 'right' ? [1] : [-1]).map(s => { const q = [[s * (x - (room.y - y0) * lean), y0], [s * 200, y0], [s * 200, 200], [s * (x + (200 - room.y) * lean), 200]]; return inner.intersect(poly(s > 0 ? q : q.reverse())); }));
      if (two) edge = edge.add(panels); else { extra = extra.add(panels.subtract(a.icons)); a.icons = empty(); }
    }

    if (contour) {
      // Hug the artwork, close the gaps between letters, and keep it one solid piece.
      const art = center(a.letters.add(a.icons)), s0 = size2(a.letters.add(a.icons));
      const shift = [-(s0.x0 + s0.x1) / 2, -(s0.y0 + s0.y1) / 2];
      a.letters = ink = a.letters.translate(shift); a.icons = a.icons.translate(shift);
      // Straight blocks read cleaner than an outline of every letter; script fonts keep their own flow.
      const flowing = joined || d.font === 'marker';
      const hug = flowing ? art : CS.union(a.blocks.map((c, i) => { const q = size2(c); return (i < letterBlocks(a) ? rect(q.x0, q.y0, q.x1, q.y1) : c).translate(shift); }));
      let r = flowing ? 9 : 5, g;
      for (let i = 0; i < 10; i++, r += 1.5) {
        g = off(off(hug, 1.8 + r), -r);
        const rings = g.toPolygons().filter(p => area(p) > 0); g = CS.union(rings.map(p => reg(new CS([p]))));
        if (g.decompose().length === 1) break;
      }
      const s = size2(g);
      g = g.add(off(rect(-Math.min(s.w / 2 - 6, 26), -3.4, Math.min(s.w / 2 - 6, 26), 3.4), 2.5)); // room for magnets
      const keep = off(art, 1.6);
      open = off(off(off(smooth(g, 2.4).add(keep), 3), -3), grow).simplify(0.01);
      m = mech(size2(open).w * k0 + 4); rim = (own + m.rim) / k0; outer = off(open, rim);
    }

    const accent = d.accent && d.accent !== d.text && !a.icons.isEmpty();
    // Second color around the letters. Small holes close up, so the outline reads as one solid shape.
    const wrap = (c, r, close) => (c.isEmpty() ? c : off(off(c, r + close), -close));
    const drop = c => { let q = c; for (let i = 1; i <= 8; i++) q = q.add(c.translate([i * 0.14, -i * 0.14])); return q; };
    if (d.letters === 'outline') edge = edge.add(wrap(ink, 0.7, 0.5)).add(wrap(a.icons, 0.6, 0.9));
    if (d.letters === 'block') edge = edge.add(wrap(drop(ink), 0.35, 0.25)).add(wrap(drop(wrap(a.icons, 0.1, 0.9)), 0.35, 0.3));
    if (trim) { if (two) edge = edge.add(trim); else extra = extra.add(trim); }
    ink = ink.add(extra);
    // The pattern stops short of the artwork, which keeps the name easy to read. A pattern in the letters' own color stays further away.
    const art = edge.add(ink).add(a.icons), S1 = d.surface !== 'none' && surfaceShape(d.surface, open); let mold = null, print = null;
    if (S1) {
      const loose = SCATTER.has(d.surface), [far, back] = d.surface === 'drips' && !two ? [0.4, 0] : loose ? [1.7, 0] : d.ink && !two && d.edge === d.text ? [4.6, -3.2] : [2.4, -1.5], clear = off(off(art, far), back), inner = off(open, -0.7), clean = c => off(off(c, -0.22), 0.22);
      const field = inner.subtract(clear), drawn = loose ? scatter(d.surface, S1, inner, clear) : field.intersect(S1);
      if (d.ink) print = clean(drawn); else mold = clean(surfaces[d.surface].raise ? field.subtract(drawn) : drawn);
    }
    if (print) edge = edge.add(print);
    if (!edge.isEmpty()) edge = edge.add(ink).add(a.icons); // letters always have something to stand on
    if (!accent) ink = ink.add(a.icons);
    const full1 = c => (k0 === 1 ? c : c.scale([k0, k0]));
    return { outer: full1(outer), open: full1(open), m, k: k0, contour, frame: contour ? 'slim' : d.frame, ink: full1(ink), edge: edge.isEmpty() ? null : full1(edge.simplify(0.006)), mold: mold && !mold.isEmpty() ? full1(mold) : null, accent: accent ? full1(a.icons) : null, nameCap: a.nameCap * k0, teamCap: hasTeam ? a.teamCap * k0 : null, digits: d.num && icon && /^apron/.test(d.icon) ? a.iconH * 0.235 * k0 : null, hasName, notes, name: cased(d.name) };
  }
  const letterBlocks = a => a.nLetters;
  const area = p => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % n]; s += x * v - u * y; } return s / 2; };

  // ---------- 3D helpers ----------
  const ext = (c, z0, z1) => c.extrude(z1 - z0).translate([0, 0, z0]);
  const solid = (v, t) => reg(new MF(new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(v), triVerts: new Uint32Array(t) })));
  const ringsOf = c => c.simplify(0.004).toPolygons().filter(p => p.length > 2 && Math.abs(area(p)) > 1e-4);
  // Solid with sloped edges: levels = [[z, inset], ...] from the bottom up. Every corner is moved along its own bisector,
  // so slopes come out smooth on any outline. An outline too fine for the slope keeps straight sides.
  function stack(c, levels) {
    const rings = ringsOf(c); if (!rings.length) return MF.union([]);
    const dirs = rings.map(p => { const n = p.length, e = p.map((v, i) => { const w = p[(i + 1) % n], l = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1; return [(w[0] - v[0]) / l, (w[1] - v[1]) / l]; }); return e.map((e1, i) => { const e0 = e[(i + n - 1) % n], q = Math.max(0.25, 1 + e0[0] * e1[0] + e0[1] * e1[1]); return [-(e0[1] + e1[1]) / q, (e0[0] + e1[0]) / q]; }); });
    const most = levels.reduce((a, l) => (Math.abs(l[1]) > Math.abs(a) ? l[1] : a), 0);
    const keeps = (p, dir, t) => p.every((v, i) => { const j = (i + 1) % p.length, w = p[j], x = w[0] - v[0], y = w[1] - v[1]; return x * (x + (dir[j][0] - dir[i][0]) * t) + y * (y + (dir[j][1] - dir[i][1]) * t) > 0; });
    const scale = rings.map((p, r) => [1, 0.6, 0.35].find(k => keeps(p, dirs[r], most * k)) || 0);
    const V = [], F = [], n = rings.reduce((a, p) => a + p.length, 0);
    for (const [z, t] of levels) rings.forEach((p, r) => p.forEach((v, i) => V.push(v[0] + dirs[r][i][0] * t * scale[r], v[1] + dirs[r][i][1] * t * scale[r], z)));
    for (let k = 0; k + 1 < levels.length; k++) walls(F, rings, k * n, (k + 1) * n);
    const top = (levels.length - 1) * n; for (const [a, b, q] of wasm.triangulate(rings)) F.push(q, b, a, a + top, b + top, q + top);
    return solid(V, F);
  }
  function walls(F, rings, lo, hi) { let at = 0; for (const p of rings) { for (let i = 0; i < p.length; i++) { const a = at + i, b = at + (i + 1) % p.length; F.push(a + lo, b + lo, b + hi, a + lo, b + hi, a + hi); } at += p.length; } }
  // A flat block with a pattern sunk into its top. Built directly, because cutting hundreds of shapes one by one is slow.
  function sunk(c, holes, z0, zp, z1) {
    const A = ringsOf(c), B = ringsOf(holes), V = [], F = [], add = (r, z) => { const at = V.length / 3; for (const p of r) for (const v of p) V.push(v[0], v[1], z); return at; };
    const a0 = add(A, z0), a1 = add(A, z1), b0 = add(B, zp), b1 = add(B, z1), nA = a1 - a0;
    walls(F, A, a0, a1); { const W = []; walls(W, B, b0, b1); for (let i = 0; i < W.length; i += 3) F.push(W[i + 2], W[i + 1], W[i]); }
    for (const [a, b, q] of wasm.triangulate(A)) F.push(q + a0, b + a0, a + a0);
    for (const [a, b, q] of wasm.triangulate(B)) F.push(a + b0, b + b0, q + b0);
    const sizes = B.map(p => p.length), start = []; let k = 0; for (const n of sizes) { start.push(k); k += n; }
    const back = B.map(p => [...p].reverse()), id = v => { if (v < nA) return a1 + v; let q = v - nA, r = 0; while (q >= sizes[r]) q -= sizes[r++]; return b1 + start[r] + sizes[r] - 1 - q; };
    for (const [a, b, q] of wasm.triangulate([...A, ...back])) F.push(id(a), id(b), id(q));
    return solid(V, F);
  }
  const slab = (c, z0, z1, bottom, top) => stack(c, [[z0, bottom], ...(bottom ? [[z0 + bottom, 0]] : []), ...(top ? [[z1 - top, 0]] : []), [z1, top]]);
  const lifted = (c, z0, z1) => stack(c, [[z0, 0], [z1 - M.micro, 0], [z1, M.micro]]); // raised art with a tiny bevel on top
  // Shape whose ends slope inwards by dx over height dx (45 degrees).
  function slope(c, z0, dx, h = dx) {
    const sheared = s => c.extrude(h).transform([1, 0, 0, 0, 0, 1, 0, 0, -s * dx / h, 0, 1, 0, s * dx, 0, z0, 1]);
    const parts = [ext(c, z0, z0 + h)];
    for (const f of [1, -1, 0.5, -0.5]) parts.push(sheared(f));
    return MF.union(parts);
  }

  function magnetSpots(d, L) {
    const s = size2(L.open);
    const n = d.count === 3 ? 3 : 2;
    let sp = L.m.spacing;
    if (s.w < sp + d.md + 6) sp = M.spacingSmall;
    const xs = n === 3 ? [-sp / 2, 0, sp / 2] : [-sp / 2, sp / 2];
    return { xs, sp, y: 0 };
  }
  function magnetPocket(d, x, y, z0, z1) {
    const R = (d.md + M.magnetGap) / 2, ri = (d.md + M.magnetRib[d.fit]) / 2;
    let c = circle(R, x, y);
    for (let i = 0; i < 4; i++) { // four thin ribs grip the magnet
      const t = (i + 0.5) * Math.PI / 2, rr = 0.55;
      c = c.subtract(circle(rr, x + (ri + rr) * Math.cos(t), y + (ri + rr) * Math.sin(t), 24));
    }
    return ext(c, z0, z1);
  }

  function heights(d, m) {
    const mag = d.mount === 'magnets';
    const recess = mag ? up(d.mt + M.magnetDepth) : 0;
    const floor = mag ? +(M.skin + recess).toFixed(3) : M.flatFloor;
    const plateTop = +(floor + m.plate).toFixed(3);
    return { floor, recess, plateTop, rimTop: +(plateTop + M.rimAbove).toFixed(3) };
  }
  // Raised layers on a face whose top is at z: outline layer first, then letters. Returns [id, color, solid] and the highest point.
  function raise(d, L, z) {
    const lo = L.edge ? +(z + M.edge).toFixed(3) : z, hi = +(lo + (L.edge ? M.over : M.raise)).toFixed(3), out = [];
    if (L.edge) out.push(['edge', 'edge', lifted(L.edge, z, lo)]);
    const body = c => { // chiseled letters step in twice on the way up
      if (d.letters !== 'bevel') return lifted(c, lo, hi);
      const s = +(hi - 0.4).toFixed(3), step = (r, a, b) => { const q = off(off(c, -r - 0.18), 0.18); return q.isEmpty() ? [] : [lifted(q, a, b)]; };
      return MF.union([lifted(c, lo, s), ...step(0.3, s, s + 0.2), ...step(0.6, s + 0.2, hi)]);
    };
    if (!L.ink.isEmpty()) out.push(['letters', 'text', body(L.ink)]);
    if (L.accent) out.push(['icon', 'accent', lifted(L.accent, lo, hi)]);
    return { art: out, top: L.ink.isEmpty() && !L.accent ? lo : hi };
  }
  function frameBody(L, z) {
    const { outer, frame } = L, t = z.rimTop;
    if (frame === 'double') return slab(outer, 0, t - 0.8, 0.4, 0.3).add(slab(off(outer, -1.1), 1, t, 0, 0.35));
    if (frame === 'coin') return slab(outer, 0, t, 0.4, 0.4).subtract(MF.union(walk(outer, 1.5).map(p => ext(circle(0.42, p[0], p[1], 14), 0.8, t + 0.1))));
    if (frame === 'rugged') { const c = smooth(outer.subtract(CS.union(walk(outer, 7.4, 4).map(p => box(p, 2.4, 1.7)))), 0.25); return slab(c, 0, t, 0.4, 0.5); }
    return slab(outer, 0, t, 0.4, 0.7);
  }

  function makeBase(d, L, z) {
    const { open, m } = L, f = z.floor;
    let body = frameBody(L, z);
    const cut = [];
    cut.push(ext(widen(open, m.lipOver), f, f + M.lipStart + 0.001));
    cut.push(slope(open, f + M.lipStart, m.lipOver));
    cut.push(ext(open, f + M.lipStart, z.rimTop + 0.1));
    cut.push(stack(open, [[z.rimTop - 0.25, 0], [z.rimTop + 0.05, -0.3]]));
    if (d.mount === 'magnets') {
      const sp = magnetSpots(d, L);
      for (const x of sp.xs) cut.push(magnetPocket(d, x, sp.y, M.skin, f + 0.01));
    }
    const hy = d.mount === 'magnets' && d.count === 3 ? d.md / 2 + 1 + M.hole / 2 : 0;
    cut.push(ext(circle(M.hole / 2, 0, hy, 32), -0.1, f + 0.1));
    cut.push(ext(circle(M.hole / 2 + 0.2, 0, hy, 32), -0.1, 0.2));
    const back = backMarks(d, hy); if (back) cut.push(ext(back, -0.1, 0.4));
    body = body.subtract(MF.union(cut));
    // Soft pads: they bow the face a hair so it stays tight and never rattles.
    const px = 5.5, pads = rect(-px - 0.6, hy - 5, -px + 0.6, hy + 5).add(rect(px - 0.6, hy - 5, px + 0.6, hy + 5));
    const clash = d.mount === 'magnets' && d.count === 3;
    if (!clash) body = body.add(ext(pads, f - 0.2, f + M.pad));
    return body;
  }

  function backMarks(d, hy) {
    if (d.mount === 'magnets' && d.count === 3) return null;
    const t = textShape('PUSH', SMALL_FONT, 0.16).cs, s = size2(t), k = 2.9;
    const y = hy - M.hole / 2 - 1.9 - 2.9;
    let c = t.scale([k, k]).translate([-(s.x0 + s.w / 2) * k, y]);
    c = c.mirror([1, 0]); // reads correctly from the back
    if (d.mount !== 'magnets') { // faint frame showing where the bar or pin goes; it sits above the hole
      const bw = 45.6, bh = 13.6; const g = outline('smooth', bw, bh).outer; c = g.subtract(off(g, -0.5));
      c = c.subtract(circle(M.hole / 2 + 1.2, 0, hy, 32));
    }
    return c;
  }

  // The clip-in face. shell = full outline of the part before letters are taken out.
  function makePlate(d, L, z) {
    const gap = M.side[d.fit], oc = off(L.open, -gap).simplify(0.012), f = z.floor;
    const reach = gap + (size2(L.open).w < 52 ? M.tabShort : L.m.tab), band = Math.min(M.band, +(L.m.plate - reach).toFixed(3)); // short faces bend less, so they reach less
    // The reach stops short of the corners, so the face only has to bend lengthwise to clip in.
    const h = size2(L.open).h / 2 - 2.6 * (L.k || 1), full = oc.add(widen(oc, reach).intersect(rect(-200, -h, 200, h)));
    const bevel = slope(oc, f + band, reach).subtract(ext(rect(-200, h, 200, 200).add(rect(-200, -200, 200, -h)).subtract(oc), f, f + 5));
    const parts = [ext(off(full, -0.2), f, f + 0.2), ...(band > 0.2 ? [ext(full, f + 0.2, f + band)] : []), bevel];
    const rest = f + band + reach; if (z.plateTop - rest > 1e-6) parts.push(ext(oc, rest, z.plateTop));
    const p = MF.union(parts); if (!L.mold || d.letters === 'inlay') return p;
    return p.subtract(ext(off(oc, -0.5), f - 0.1, z.plateTop + 0.1)).add(sunk(off(oc, -0.3), L.mold, f, z.plateTop - M.mold, z.plateTop));
  }

  function makeBacker(d) {
    const mag = d.mount === 'magnets'; if (!mag) return null;
    const n = d.count === 3 ? 3 : 2, sp = d._sp || M.spacing, xs = n === 3 ? [-sp / 2, 0, sp / 2] : [-sp / 2, sp / 2];
    const r = d.md / 2 + 2.4, h = +(M.skin + up(d.mt + M.magnetDepth)).toFixed(3);
    const o = off(rect(-sp / 2, -0.01, sp / 2, 0.01), r - 0.01);
    let b = slab(o, 0, h, 0.4, 0.4);
    return b.subtract(MF.union(xs.map(x => magnetPocket(d, x, 0, M.skin, h + 0.1))));
  }

  // One-piece tag: three stepped tiers, one color each, magnets sealed in during a pause.
  function makeOnePiece(d, L) {
    const mag = d.mount === 'magnets', recess = mag ? up(d.mt + M.magnetDepth) : 0;
    const b = mag ? +(M.skin + recess + 0.6).toFixed(3) : 1.6, p = +(b + 0.8).toFixed(3);
    let base = slab(L.outer, 0, b, 0.4, 0.4);
    if (mag) base = base.subtract(MF.union(magnetSpots(d, L).xs.map(x => magnetPocket(d, x, 0, M.skin, M.skin + recess))));
    return { base, plate: L.mold ? sunk(off(L.open, 0.5), L.mold, b, p - M.mold, p) : slab(off(L.open, 0.5), b, p, 0, 0.3), z: { floor: b, plateTop: p, rimTop: b, recess }, pauseAt: mag ? +(M.skin + recess).toFixed(3) : null };
  }

  const toMesh = m => { const g = m.getMesh(); const np = g.numProp, v = g.vertProperties; let pos = v; if (np !== 3) { pos = new Float32Array(v.length / np * 3); for (let i = 0, j = 0; i < v.length; i += np) { pos[j++] = v[i]; pos[j++] = v[i + 1]; pos[j++] = v[i + 2]; } } return { pos: new Float32Array(pos), tri: new Uint32Array(g.triVerts), vol: m.volume() }; };
  const pathOf = c => c.toPolygons().map(p => 'M' + p.map(v => v[0].toFixed(2) + ' ' + (-v[1]).toFixed(2)).join('L') + 'Z').join('');

  function check(d, L, z) {
    const out = [...L.notes], ink = L.accent ? L.ink.add(L.accent) : L.ink;
    if (!L.hasName && !out.length) out.push({ level: 'stop', code: 'empty', text: 'Type a name to put on the tag.' });
    if (!ink.isEmpty()) {
      const kept = off(off(ink, -0.2), 0.2).intersect(ink).area(), lost = 1 - kept / ink.area();
      if (lost > 0.05) out.push({ level: 'warn', code: 'thin', text: 'Some strokes are too thin to print cleanly. Try a bolder font, a shorter line or a bigger tag.' });
    }
    if (L.hasName && L.nameCap < 4.2) out.push({ level: 'warn', code: 'small', text: 'The name is getting small. Remove the icon, or try the Condensed font or a larger tag.' });
    if (L.digits && L.digits < 2.7) out.push({ level: 'warn', code: 'digits', text: 'The number on the apron is very small. Use a larger tag or fewer digits.' });
    if (L.teamCap && L.teamCap < 2.6) out.push({ level: 'warn', code: 'team', text: 'The second line is very small. Shorten it so it prints cleanly.' });
    if (d.mount === 'magnets') {
      const sp = magnetSpots(d, L), safe = off(L.outer, -1.2);
      if (!sp.xs.every(x => inside(circle(d.md / 2 + M.magnetGap / 2, x, 0), safe))) out.push({ level: 'stop', code: 'magnet', text: 'This magnet is too big for the tag. Pick a smaller magnet or a larger tag.' });
      const hy = d.md / 2 + 1 + M.hole; if (d.count === 3 && hy > size2(L.open).h / 2 - 0.5) out.push({ level: 'stop', code: 'three', text: 'Three magnets need a taller tag. Use two magnets, or raise the height.' });
    } else if (size2(L.outer).w < 48) out.push({ level: 'warn', code: 'bar', text: 'The tag is shorter than a 45 mm magnet bar.' });
    return out;
  }

  // Full build. Returns plain arrays, safe to keep after the WebAssembly memory is freed.
  function build(d) {
    return scoped(() => {
      const L = layout(d); const parts = []; let z, pauseAt = null;
      const add = (id, role, color, solid, extra) => { if (solid && !solid.isEmpty()) parts.push({ id, role, color, ...toMesh(solid), ...extra }); };
      let art;
      if (d.build === 'solid') {
        const o = makeOnePiece(d, L); z = o.z; pauseAt = o.pauseAt; art = raise(d, L, z.plateTop);
        add('base', 'tag', 'base', o.base); add('plate', 'tag', 'plate', o.plate);
      } else {
        z = heights(d, L.m);
        add('base', 'base', 'base', makeBase(d, L, z));
        const plate = makePlate(d, L, z);
        if (d.letters === 'inlay') { // printed face down: every color starts on the bed, level with the face
          const all = L.accent ? L.ink.add(L.accent) : L.ink, a = z.plateTop - M.inlay;
          art = { top: z.rimTop, art: [['letters', 'text', ext(L.ink, a, z.plateTop)], ...(L.accent ? [['icon', 'accent', ext(L.accent, a, z.plateTop)]] : [])] };
          add('plate', 'face', 'plate', plate.subtract(ext(all, a, z.plateTop + 0.1)));
        } else { art = raise(d, L, z.plateTop); add('plate', 'face', 'plate', plate); }
      }
      z.top = Math.max(art.top, z.rimTop); for (const [id, color, solid] of art.art) add(id, d.build === 'solid' ? 'tag' : 'face', color, solid);
      const sp = d.mount === 'magnets' ? magnetSpots(d, L) : null;
      if (d.mount === 'magnets' && d.backer) add('backer', 'backer', 'base', makeBacker({ ...d, _sp: sp.sp }));
      const s = size2(L.outer);
      return { parts, z, pauseAt, magnets: sp ? sp.xs : [], spacing: sp ? sp.sp : 0, size: { w: s.w, h: s.h, t: z.top }, nameCap: L.nameCap, teamCap: L.teamCap, checks: check(d, L, z), name: L.name, plate: L.m.plate, open: size2(L.open).w };
    });
  }

  // Small test print: one mini frame, a face for each clip fit, and three pockets for the chosen magnet.
  function fitTest(d) {
    const t = { ...d, mount: 'flat' }, FITS = ['snug', 'normal', 'loose'];
    return scoped(() => {
      const outer = outline('smooth', 44, 20).outer, open = off(outer, -frameById('slim').rim), m = mech(44), z = heights(t, m), parts = [];
      const add = (id, role, color, m) => parts.push({ id, role, color, ...toMesh(m) }), word = f => center(textShape(f.toUpperCase(), SMALL_FONT, 0.08).cs);
      add('base', 'base', 'base', makeBase(t, { outer, open, m, frame: 'slim' }, z));
      for (const f of FITS) {
        const txt = word(f).scale([5, 5]);
        add('plate', 'face ' + f, 'plate', makePlate({ ...t, fit: f }, { open, m }, z)); add('letters', 'face ' + f, 'text', lifted(txt, z.plateTop, z.plateTop + M.raise));
      }
      const r = d.md / 2 + 2.4, h = +(M.skin + up(d.mt + M.magnetDepth)).toFixed(3), s = 2 * r + 1.6; // one, two and three dots: snug, normal, loose
      let strip = slab(off(rect(-s, -0.01, s, 0.01), r - 0.01), 0, h, 0.4, 0.4);
      FITS.forEach((f, i) => { const x = (i - 1) * s; strip = strip.subtract(magnetPocket({ ...d, fit: f }, x, 0, M.skin, h + 0.1)); for (let k = 0; k <= i; k++) strip = strip.subtract(ext(circle(0.5, x + s / 2, (k - i / 2) * 1.8, 16), h - 0.6, h + 0.1)); });
      add('backer', 'backer', 'base', strip);
      return { parts, z: { ...z, top: z.plateTop + M.raise }, pauseAt: null, magnets: [], size: { w: 44, h: 20, t: z.plateTop + M.raise }, checks: [], name: 'FIT TEST' };
    });
  }

  return { prepare, build, fitTest, scoped, wasm, outline, boltSpots };
}
