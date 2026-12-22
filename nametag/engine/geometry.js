// Turns a design (see DEFAULT in catalog.js) into printable solids.
// Coordinates are the finished tag lying on its back: x across, y up the tag, z out of the front.
import { SIZES, MECH as M, FONTS, SMALL_FONT, NUMBER_FONT, fontById } from './catalog.js';

const SEG = 64; // facets on a full circle
const up = v => Math.round(v / M.layer - 1e-6 + 0.4999) * M.layer; // next whole layer

export async function createEngine({ Module, wasmUrl, parseFont, loadFont, icons }) {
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
    for (const o of [C.prototype, C]) {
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
  const off = (c, r) => (Math.abs(r) < 1e-6 ? c : c.offset(r, 'Round', 2, SEG));
  const smooth = (c, r) => off(off(off(c, -r), 2 * r), -r);
  const empty = () => reg(new CS([]));
  const size2 = c => { const b = c.bounds(); return { x0: b.min[0], y0: b.min[1], x1: b.max[0], y1: b.max[1], w: b.max[0] - b.min[0], h: b.max[1] - b.min[1] }; };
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

  // ---------- outlines ----------
  function outline(shape, w, h) {
    const a = w / 2, b = h / 2;
    if (shape === 'pill') return off(rect(-a + b, -0.01, a - b, 0.01), b - 0.01);
    if (shape === 'plaque') { const c = h * 0.19; return smooth(poly([[-a + c, -b], [a - c, -b], [a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c]]), 0.8); }
    if (shape === 'ticket') {
      const r = h * 0.17; let c = rect(-a, -b, a, b);
      for (const [x, y] of [[-a, -b], [a, -b], [a, b], [-a, b]]) c = c.subtract(circle(r, x, y));
      return smooth(c, 0.7);
    }
    if (shape === 'barrel') {
      const rise = h * 0.1, y = b - rise, R = (a * a + rise * rise) / (2 * rise), P = [], n = 40;
      const arc = s => { for (let i = 0; i <= n; i++) { const x = s * (a - 2 * a * i / n); P.push([x, s * (y + Math.sqrt(R * R - x * x) - (R - rise))]); } };
      arc(1); arc(-1);
      return smooth(poly(P), 3);
    }
    const r = Math.min(5, h * 0.18);
    return off(rect(-a + r, -b + r, a - r, b - r), r);
  }

  const inside = (art, region) => art.subtract(region).area() < 0.02;

  // ---------- layout: what goes on the face ----------
  function layout(d) {
    const notes = [];
    const cased = s => (d.upper ? String(s || '').toLocaleUpperCase() : String(s || '')).trim();
    const nameT = textShape(cased(d.name) || ' ', d.font, d.font === 'lobster' ? 0 : 0.03);
    const teamT = textShape(cased(d.team), SMALL_FONT, 0.1);
    const missing = [...new Set([...nameT.missing, ...teamT.missing])];
    if (missing.length) notes.push({ level: 'warn', code: 'glyph', text: `This font has no "${missing.join(' ')}". Pick another font to print it.` });
    const hasName = !nameT.cs.isEmpty(), hasTeam = !teamT.cs.isEmpty();
    const icon = d.iconPos === 'none' || !d.icon ? null : iconShape(d.icon, d.num);
    const contour = d.shape === 'contour', S = SIZES[d.size] || SIZES.m;
    const banner = d.layout === 'banner' && hasTeam && !contour;

    let outer = null, open = null;
    const rim = M.rim;
    if (!contour) { outer = outline(d.shape, S.w, S.h); open = off(outer, -rim); }
    const o = open ? size2(open) : { w: S.w, h: S.h };
    const border = d.border && !contour;
    const pad = border ? 2.9 : 1.6;
    const bandH = banner ? o.h * 0.31 : 0;
    const box = { w: o.w - 2 * pad, h: o.h - (banner ? pad + bandH + 1.4 : 2 * pad), y: banner ? (bandH + 1.4 - pad) / 2 : 0 };
    const region = contour ? null : off(open, -pad + 0.05);

    // A name with a space may sit on one line or two, whichever prints bigger.
    const track = d.font === 'lobster' ? 0 : 0.03, words = cased(d.name).split(/\s+/).filter(Boolean);
    const options = [nameT.cs];
    if (words.length > 1) {
      let best = null;
      for (let i = 1; i < words.length; i++) {
        const l = [words.slice(0, i).join(' '), words.slice(i).join(' ')].map(t => textShape(t, d.font, track).cs), b = l.map(size2), w = Math.max(b[0].w, b[1].w);
        if (!best || w < best.w) best = { w, cs: l[0].translate([-(b[0].x0 + b[0].w / 2), 1.32]).add(l[1].translate([-(b[1].x0 + b[1].w / 2), 0])) };
      }
      options.push(best.cs);
    }
    const tb = hasTeam ? size2(teamT.cs) : null;
    const ib = icon ? size2(icon) : null;
    const twoLine = hasTeam && !banner;
    const both = icon && d.iconPos === 'both';
    const maxW = contour ? { s: 66, m: 76, l: 92 }[d.size] || 76 : box.w;
    const maxH = contour ? { s: 17, m: 22, l: 29 }[d.size] || 22 : box.h;

    const arrange = (k, nameCs, share) => {
      const nb = hasName ? size2(nameCs) : { w: 1, h: 1, x0: 0, y0: 0 };
      const H = maxH * k, W = maxW * k, sides = both ? 2 : 1;
      const iw = icon ? Math.min(W * share, Math.min(H, 26) * ib.w / ib.h) : 0;
      const ih = icon ? iw * ib.h / ib.w : 0;
      const gapI = icon ? Math.max(2, W * 0.035) : 0;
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
          q = t; if (!icon || t.ih <= Math.max(t.bh * (both ? 1.02 : 1.12), twoLine ? 0 : Math.min(t.H * 0.95, t.bh * 1.7))) break;
        }
        if (!best || q.ns > best.ns * 1.05) best = q;
      }
      const { nb, iw, ih, gapI, ns, nh, ts, gapT, th, bw, bh, total } = best;
      const x0 = -total / 2, left = icon && d.iconPos !== 'right';
      const cx = x0 + (left ? iw + gapI : 0) + bw / 2, top = box.y + bh / 2;
      const letters = [];
      if (hasName) letters.push(best.nameCs.scale([ns, ns]).translate([cx - (nb.x0 + nb.w / 2) * ns, top - nh - nb.y0 * ns]));
      if (twoLine) letters.push(teamT.cs.scale([ts, ts]).translate([cx - (tb.x0 + tb.w / 2) * ts, top - bh - tb.y0 * ts]));
      const ics = [];
      if (icon) {
        const ic = icon.scale([ih / ib.h, ih / ib.h]);
        if (left) ics.push(ic.translate([x0 + iw / 2, box.y]));
        if (d.iconPos === 'right' || both) ics.push(ic.translate([-x0 - iw / 2, box.y]));
      }
      return { letters: letters.length ? CS.union(letters) : empty(), icons: ics.length ? CS.union(ics) : empty(), nLetters: letters.length, blocks: [...letters, ...ics.map(i => i.hull())], nameCap: ns, teamCap: ts, iconH: Math.max(iw, ih), bw };
    };

    let a = compose(1);
    if (!contour) for (let i = 0, k = 1; i < 30 && !inside(a.letters.add(a.icons), region); i++) { k *= 0.97; a = compose(k); }

    let extra = empty();
    if (border) extra = off(open, -1.1).subtract(off(open, -1.9));
    if (banner) {
      const inner = off(open, border ? -1.1 : -0.9), bb = size2(inner);
      let band = inner.intersect(rect(bb.x0, bb.y0, bb.x1, bb.y0 + bandH - 0.6));
      const bs = size2(band);
      const mid = band.intersect(rect(bs.x0, bs.y0 + bs.h * 0.45, bs.x1, bs.y0 + bs.h * 0.55)), ms = size2(mid);
      let ts = Math.min(bs.h * 0.52 / tb.h, (ms.w - 8) / tb.w), t = null;
      for (let i = 0; i < 30; i++, ts *= 0.96) {
        t = teamT.cs.scale([ts, ts]).translate([-(tb.x0 + tb.w / 2) * ts, bs.y0 + bs.h / 2 - (tb.y0 + tb.h / 2) * ts]);
        if (inside(t, off(band, -0.9))) break;
      }
      a.teamCap = ts;
      extra = extra.add(band.subtract(t));
    }

    if (contour) {
      // Hug the artwork, close the gaps between letters, and keep it one solid piece.
      const art = center(a.letters.add(a.icons)), s0 = size2(a.letters.add(a.icons));
      const shift = [-(s0.x0 + s0.x1) / 2, -(s0.y0 + s0.y1) / 2];
      a.letters = a.letters.translate(shift); a.icons = a.icons.translate(shift);
      // Straight blocks read cleaner than an outline of every letter; script fonts keep their own flow.
      const flowing = d.font === 'lobster' || d.font === 'marker';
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
      open = off(off(smooth(g, 2.4).add(keep), 3), -3).simplify(0.01);
      outer = off(open, rim);
    }

    const accent = d.accent && d.accent !== d.text && !a.icons.isEmpty();
    return { outer, open, rim, contour, letters: accent ? a.letters.add(extra) : a.letters.add(a.icons).add(extra), accent: accent ? a.icons : null, nameCap: a.nameCap, teamCap: hasTeam ? a.teamCap : null, iconH: icon ? a.iconH : null, digits: d.num && icon && /^apron/.test(d.icon) ? a.iconH * 0.235 : null, hasName, notes, name: cased(d.name) };
  }
  const letterBlocks = a => a.nLetters;
  const area = p => { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % n]; s += x * v - u * y; } return s / 2; };

  // ---------- 3D helpers ----------
  const ext = (c, z0, z1) => c.extrude(z1 - z0).translate([0, 0, z0]);
  const convex = c => c.numContour() === 1 && c.hull().area() - c.area() < 0.02;
  // 45 degree edge from z0 to z0 + h. The outline is c at one end and c offset by `inset` at the other.
  function chamfer(c, z0, h, atTop, inset) {
    const lo = atTop ? c : off(c, inset), hi = atTop ? off(c, inset) : c;
    if (convex(c)) { const e = 0.001; return [MF.hull([ext(lo, z0, z0 + e), ext(hi, z0 + h - e, z0 + h)])]; }
    const n = Math.round(h / 0.1), out = []; // other outlines: steps finer than a printed layer
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; out.push(ext(off(c, inset * (atTop ? t : 1 - t)), z0 + i * h / n, z0 + (i + 1) * h / n)); }
    return out;
  }
  function slab(c, z0, z1, bottom, top) {
    const parts = [ext(c, z0 + bottom, z1 - top)];
    if (bottom) parts.push(...chamfer(c, z0, bottom, false, -bottom));
    if (top) parts.push(...chamfer(c, z1 - top, top, true, -top));
    return MF.union(parts);
  }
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
    let sp = M.spacing;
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

  function heights(d) {
    const mag = d.mount === 'magnets';
    const recess = mag ? up(d.mt + M.magnetDepth) : 0;
    const floor = mag ? +(M.skin + recess).toFixed(3) : M.flatFloor;
    return { floor, recess, plateTop: +(floor + M.plate).toFixed(3), rimTop: +(floor + M.plate + M.rimAbove).toFixed(3), top: +(floor + M.plate + (d.finish === 'flush' ? M.rimAbove : Math.max(M.raise, M.rimAbove))).toFixed(3) };
  }

  function makeBase(d, L, z) {
    const { outer, open } = L, f = z.floor;
    let body = slab(outer, 0, z.rimTop, 0.4, 0.6);
    const cut = [];
    cut.push(ext(widen(open, M.lipOver), f, f + M.lipStart + 0.001));
    cut.push(slope(open, f + M.lipStart, M.lipOver));
    cut.push(ext(open, f + M.lipStart, z.rimTop + 0.1));
    cut.push(...chamfer(open, z.rimTop - 0.4, 0.4, true, 0.4), ext(off(open, 0.4), z.rimTop, z.rimTop + 0.1));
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
      const bw = 45.6, bh = 13.6; const g = outline('rounded', bw, bh); c = g.subtract(off(g, -0.5));
      c = c.subtract(circle(M.hole / 2 + 1.2, 0, hy, 32));
    }
    return c;
  }

  // The clip-in face. shell = full outline of the part before letters are taken out.
  function makePlate(d, L, z) {
    const gap = M.side[d.fit], oc = off(L.open, -gap), f = z.floor;
    const reach = gap + (size2(L.open).w < 52 ? M.tabShort : M.tab); // short faces bend less, so they reach less
    // The reach stops short of the corners, so the face only has to bend lengthwise to clip in.
    const h = size2(L.open).h / 2 - 2.6, full = oc.add(widen(oc, reach).intersect(rect(-200, -h, 200, h)));
    const bevel = slope(oc, f + M.band, reach).subtract(ext(rect(-200, h, 200, 200).add(rect(-200, -200, 200, -h)).subtract(oc), f, f + 5));
    const parts = [ext(off(full, -0.2), f, f + 0.2), ext(full, f + 0.2, f + M.band), bevel];
    const rest = f + M.band + reach; if (z.plateTop - rest > 1e-6) parts.push(ext(oc, rest, z.plateTop));
    let p = MF.union(parts);
    if (d.finish === 'flush') p = p.trimByPlane([0, 0, -1], -z.plateTop);
    return p;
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
    const b = mag ? +(M.skin + recess + 0.6).toFixed(3) : 1.6, p = +(b + 0.8).toFixed(3), t = +(p + M.raise).toFixed(3);
    let base = slab(L.outer, 0, b, 0.4, 0.4);
    if (mag) base = base.subtract(MF.union(magnetSpots(d, L).xs.map(x => magnetPocket(d, x, 0, M.skin, M.skin + recess))));
    return { base, plate: slab(off(L.open, 0.6), b, p, 0, 0.4), z: { floor: b, plateTop: p, rimTop: b, top: t, recess }, pauseAt: mag ? +(M.skin + recess).toFixed(3) : null };
  }

  const toMesh = m => { const g = m.getMesh(); const np = g.numProp, v = g.vertProperties; let pos = v; if (np !== 3) { pos = new Float32Array(v.length / np * 3); for (let i = 0, j = 0; i < v.length; i += np) { pos[j++] = v[i]; pos[j++] = v[i + 1]; pos[j++] = v[i + 2]; } } return { pos: new Float32Array(pos), tri: new Uint32Array(g.triVerts), vol: m.volume() }; };
  const pathOf = c => c.toPolygons().map(p => 'M' + p.map(v => v[0].toFixed(2) + ' ' + (-v[1]).toFixed(2)).join('L') + 'Z').join('');

  function check(d, L, z) {
    const out = [...L.notes], ink = L.accent ? L.letters.add(L.accent) : L.letters;
    if (!L.hasName) out.push({ level: 'warn', code: 'empty', text: 'Type a name to put on the tag.' });
    if (!ink.isEmpty()) {
      const kept = off(off(ink, -0.2), 0.2).intersect(ink).area(), lost = 1 - kept / ink.area();
      if (lost > 0.05) out.push({ level: 'warn', code: 'thin', text: 'Some strokes are too thin to print cleanly. Try a bolder font, a shorter line or a bigger tag.' });
    }
    if (L.hasName && L.nameCap < 5) out.push({ level: 'warn', code: 'small', text: 'The name is getting small. Remove the icon, or try the Condensed font or a Large tag.' });
    if (L.digits && L.digits < 2.7) out.push({ level: 'warn', code: 'digits', text: 'The number on the apron is very small. Use a Large tag or fewer digits.' });
    if (L.teamCap && L.teamCap < 2.6) out.push({ level: 'warn', code: 'team', text: 'The second line is very small. Shorten it so it prints cleanly.' });
    if (d.mount === 'magnets') {
      const sp = magnetSpots(d, L), safe = off(L.outer, -1.2);
      if (!sp.xs.every(x => inside(circle(d.md / 2 + M.magnetGap / 2, x, 0), safe))) out.push({ level: 'stop', code: 'magnet', text: 'This magnet is too big for the tag. Pick a smaller magnet or a larger size.' });
      const hy = d.md / 2 + 1 + M.hole; if (d.count === 3 && hy > size2(L.open).h / 2 - 0.5) out.push({ level: 'stop', code: 'three', text: 'Three magnets need a taller tag. Use two magnets or a Standard tag.' });
    } else if (size2(L.outer).w < 48) out.push({ level: 'warn', code: 'bar', text: 'The tag is shorter than a 45 mm magnet bar.' });
    return out;
  }

  // Full build. Returns plain arrays, safe to keep after the WebAssembly memory is freed.
  function build(d) {
    return scoped(() => {
      const L = layout(d); const parts = []; let z, pauseAt = null;
      const add = (id, role, color, solid, extra) => { if (solid && !solid.isEmpty()) parts.push({ id, role, color, ...toMesh(solid), ...extra }); };
      if (d.build === 'solid') {
        const o = makeOnePiece(d, L); z = o.z; pauseAt = o.pauseAt;
        add('base', 'tag', 'base', o.base); add('plate', 'tag', 'plate', o.plate);
        add('letters', 'tag', 'text', ext(L.letters, z.plateTop, z.top));
        if (L.accent) add('icon', 'tag', 'accent', ext(L.accent, z.plateTop, z.top));
      } else {
        z = heights(d);
        add('base', 'base', 'base', makeBase(d, L, z));
        let plate = makePlate(d, L, z);
        if (d.finish === 'flush') {
          const all = L.accent ? L.letters.add(L.accent) : L.letters, a = z.plateTop - M.inlay;
          plate = plate.subtract(ext(all, a, z.plateTop + 0.1));
          add('plate', 'face', 'plate', plate);
          add('letters', 'face', 'text', ext(L.letters, a, z.plateTop));
          if (L.accent) add('icon', 'face', 'accent', ext(L.accent, a, z.plateTop));
        } else {
          add('plate', 'face', 'plate', plate);
          add('letters', 'face', 'text', ext(L.letters, z.plateTop, z.plateTop + M.raise));
          if (L.accent) add('icon', 'face', 'accent', ext(L.accent, z.plateTop, z.plateTop + M.raise));
        }
      }
      const sp = d.mount === 'magnets' ? magnetSpots(d, L) : null;
      if (d.mount === 'magnets' && d.backer) add('backer', 'backer', 'base', makeBacker({ ...d, _sp: sp.sp }));
      const s = size2(L.outer);
      return { parts, z, pauseAt, magnets: sp ? sp.xs : [], spacing: sp ? sp.sp : 0, size: { w: s.w, h: s.h, t: z.top }, nameCap: L.nameCap, teamCap: L.teamCap, checks: check(d, L, z), name: L.name };
    });
  }

  // 2D picture of the face for thumbnails.
  function picture(d) {
    return scoped(() => {
      const L = layout(d), s = size2(L.outer);
      return { w: s.w, h: s.h, outer: pathOf(L.outer), open: pathOf(L.open), letters: pathOf(L.letters), accent: L.accent ? pathOf(L.accent) : '', nameCap: L.nameCap };
    });
  }

  // Five-minute test print: one small frame, its face, and one pocket for the chosen magnet.
  function fitTest(d) {
    const t = { ...d, name: 'FIT', team: '', num: '', icon: '', iconPos: 'none', shape: 'rounded', border: false, accent: '', build: 'clip', finish: 'raised', mount: 'magnets', count: 2 };
    return scoped(() => {
      const outer = outline('rounded', 44, 20), open = off(outer, -M.rim);
      const txt = center(textShape(d.fit.toUpperCase(), SMALL_FONT, 0.08).cs).scale([5, 5]);
      const L = { outer, open, letters: txt };
      const z = heights({ ...t, mount: 'flat' });
      const parts = [], add = (id, role, color, m) => parts.push({ id, role, color, ...toMesh(m) });
      let base = makeBase({ ...t, mount: 'flat' }, L, z);
      add('base', 'base', 'base', base);
      add('plate', 'face', 'plate', makePlate({ ...t, mount: 'flat' }, L, z));
      add('letters', 'face', 'text', ext(txt, z.plateTop, z.plateTop + M.raise));
      const r = d.md / 2 + 2.4, h = +(M.skin + up(d.mt + M.magnetDepth)).toFixed(3);
      add('backer', 'backer', 'base', slab(circle(r), 0, h, 0.4, 0.4).subtract(magnetPocket(d, 0, 0, M.skin, h + 0.1)));
      return { parts, z, pauseAt: null, magnets: [], size: { w: 44, h: 20, t: z.top }, checks: [], name: 'FIT TEST' };
    });
  }

  return { prepare, build, picture, fitTest, needFont, fonts, wasm, FONTS };
}
