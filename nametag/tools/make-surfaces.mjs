// Draws the face patterns and writes data/surfaces.json. Run: node nametag/tools/make-surfaces.mjs
// Every pattern covers a 100 x 50 mm field around the middle of the tag, mirrored left to right. The engine and the
// MakerWorld file both cut it to the opening of the frame, so one drawing serves every shape and size.
// Points are stored in steps of 1/20 mm.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import Module from '../vendor/manifold.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), wasm = await Module(); wasm.setup();
const { CrossSection: CS } = wasm, W = 50, H = 25, { PI, sin, cos, hypot, atan2, floor, ceil, abs, max, min, sqrt } = Math;

// ---------- drawing kit ----------
const rand = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const poly = p => new CS([p], 'NonZero'), all = l => CS.union(l), field = () => box(0, 0, 2 * W, 2 * H);
const box = (x, y, w, h, a = 0) => { const c = cos(a), s = sin(a); return poly([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c])); };
const disc = (x, y, r, n = 0) => CS.circle(r, n || max(12, ceil(r * 14))).translate([x, y]);
const lens = (x, y, l, w, a, n = 6) => { const P = []; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const t = -1 + 2 * i / n; P.push([s * t * l / 2, -s * (1 - t * t) * w / 2]); } const c = cos(a), q = sin(a); return poly(P.map(([u, v]) => [x + u * c - v * q, y + u * q + v * c])); };
const line = (p, w, closed) => { const o = [], n = p.length; for (let i = 0; i < n - (closed ? 0 : 1); i++) { const [a, b] = [p[i], p[(i + 1) % n]], l = hypot(b[0] - a[0], b[1] - a[1]); if (l > 1e-6) o.push(box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l, w, atan2(b[1] - a[1], b[0] - a[0]))); o.push(disc(a[0], a[1], w / 2, 10)); } if (!closed) o.push(disc(p[n - 1][0], p[n - 1][1], w / 2, 10)); return all(o); };
const flipX = c => c.mirror([1, 0]), flipY = c => c.mirror([0, 1]), twoWay = c => c.add(flipX(c)), fourWay = c => { const t = twoWay(c); return t.add(flipY(t)); };
const star = (x, y, r, n = 5, k = 0.42, a = PI / 2) => poly(Array.from({ length: 2 * n }, (_, i) => { const q = a + i * PI / n, s = i % 2 ? r * k : r; return [x + s * cos(q), y + s * sin(q)]; }));
// Level lines of a height field, joined into strokes.
function levels(f, steps, w, res = 0.5, mirrored = true) {
  const nx = ceil((mirrored ? W : 2 * W) / res), ny = ceil(2 * H / res), x0 = mirrored ? 0 : -W, v = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(f(x0 + i * res, -H + j * res));
  const out = [];
  for (const L of steps) {
    const next = new Map(), key = (i, j, k) => `${i},${j},${k}`, seg = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = [v[j * (nx + 1) + i], v[j * (nx + 1) + i + 1], v[(j + 1) * (nx + 1) + i + 1], v[(j + 1) * (nx + 1) + i]].map(q => q - L), e = [];
      const at = (a, b, p, q, k) => { if ((a < 0) !== (b < 0)) { const t = a / (a - b); e.push([[x0 + (p[0] + (q[0] - p[0]) * t) * res, -H + (p[1] + (q[1] - p[1]) * t) * res], k]); } };
      at(c[0], c[1], [i, j], [i + 1, j], key(i, j, 'h')); at(c[1], c[2], [i + 1, j], [i + 1, j + 1], key(i + 1, j, 'v')); at(c[3], c[2], [i, j + 1], [i + 1, j + 1], key(i, j + 1, 'h')); at(c[0], c[3], [i, j], [i, j + 1], key(i, j, 'v'));
      for (let q = 0; q + 1 < e.length; q += 2) seg.push([e[q], e[q + 1]]);
    }
    for (const s of seg) for (const [a, b] of [s, [s[1], s[0]]]) { if (!next.has(a[1])) next.set(a[1], []); next.get(a[1]).push({ to: b, from: a, s }); }
    const used = new Set();
    for (const s of seg) { if (used.has(s)) continue; used.add(s); const run = [s[0], s[1]]; for (const end of [1, 0]) for (;;) { const tip = end ? run.at(-1) : run[0], n = next.get(tip[1])?.find(q => !used.has(q.s)); if (!n) break; used.add(n.s); if (end) run.push(n.to); else run.unshift(n.to); }
      const p = thin(run.map(r => r[0]), 0.06); if (p.length > 1 && p.reduce((a, q, i) => a + (i ? hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0) > 3) out.push(line(p, w)); }
  }
  const c = all(out); return mirrored ? twoWay(c) : c;
}
function thin(p, tol) { if (p.length < 3) return p; const a = p[0], b = p.at(-1), l = hypot(b[0] - a[0], b[1] - a[1]); let k = 0, m = tol; for (let i = 1; i < p.length - 1; i++) { const d = l > 1e-6 ? abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / l : hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > m) { m = d; k = i; } } return k ? [...thin(p.slice(0, k + 1), tol).slice(0, -1), ...thin(p.slice(k), tol)] : [a, b]; }
const noise = seed => { const r = rand(seed), w = Array.from({ length: 9 }, () => { const a = r() * PI, k = 0.09 + r() * 0.17; return [k * cos(a), k * sin(a), r() * 6.3, 0.6 + r() * 0.5]; }); return (x, y) => w.reduce((s, [a, b, p, g]) => s + g * sin(a * x + b * y + p), 0); };

// ---------- the patterns: raise = the drawing stands proud when it is not printed in its own color ----------
const S = {
  tread: ['Tread plate', 1, () => { const o = []; for (let i = -16; i <= 16; i++) for (let j = -10; j <= 10; j++) o.push(lens(i * 3.3, j * 3.3, 3.9, 1.35, (i + j) % 2 ? PI / 4 : -PI / 4, 4)); return all(o); }],
  hex: ['Honeycomb', 0, () => { const o = [], r = 2.75, dx = r * sqrt(3), dy = r * 1.5; for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) o.push(CS.circle(r - 0.36, 6).rotate(30).translate([(i + (j & 1 ? 0.5 : 0)) * dx, j * dy])); return field().subtract(all(o)); }],
  carbon: ['Carbon fiber', 1, () => { const o = [], p = 1.35; for (let i = 0; i <= 38; i++) for (let j = -20; j <= 20; j++) if ((((i + j) % 4) + 4) % 4 === 0) o.push(box((i + 0.5) * p, (j + 0.5) * p, p * 0.98, 2 * p * 0.94)); return twoWay(all(o)); }],
  brushed: ['Pinstripe', 0, () => all(Array.from({ length: 31 }, (_, i) => box(0, (i - 15) * 1.7, 2 * W, 0.55)))],
  speed: ['Speed lines', 0, () => { const r = rand(11), o = []; for (let i = -15; i <= 15; i++) { const y = i * 1.65, e = 4 + 16 * r() + 0.5 * abs(y); o.push(line([[W, y], [e, y]], 0.65)); if (r() > 0.45 && e > 9) o.push(line([[e - 2.2, y], [e - 2.2 - 1 - 3 * r(), y]], 0.65)); } return twoWay(all(o)); }],
  chevron: ['Chevrons', 0, () => { const o = []; for (let i = 0; i < 24; i++) o.push(line([[i * 3.1 - 14, -H], [i * 3.1 + 3.4, 0], [i * 3.1 - 14, H]], 0.95)); return twoWay(all(o).intersect(box(W / 2, 0, W, 2 * H))); }],
  grid: ['Blueprint', 0, () => { const o = []; for (let i = -12; i <= 12; i++) o.push(box(i * 4, 0, i % 3 ? 0.5 : 0.85, 2 * H)); for (let i = -6; i <= 6; i++) o.push(box(0, i * 4, 2 * W, i % 3 ? 0.5 : 0.85)); return all(o); }],
  circuit: ['Circuit', 0, () => {
    const T = [[[50, 2.2], [31, 2.2], [27.5, 5.7], [19, 5.7]], [[50, 4.6], [34, 4.6], [30.4, 8.2], [23, 8.2]], [[50, 7], [37, 7], [33.4, 10.6], [14, 10.6], [11.4, 8]], [[50, 9.4], [41, 9.4], [37.2, 13.2], [26, 13.2]], [[50, 12], [44, 12], [40.4, 15.6], [18, 15.6], [15.6, 13.2], [8, 13.2]], [[50, 14.6], [47, 14.6], [43.6, 18], [28, 18]], [[2.4, 25], [2.4, 14], [5, 11.4], [5, 6]], [[50, 0], [35.2, 0]], [[20, 25], [20, 20.6], [12, 20.6]], [[33, 25], [33, 21], [44, 21]]];
    return fourWay(all(T.flatMap(t => { const e = t.at(-1); return [line(t, 0.7), disc(e[0], e[1], 1.15)]; }))).subtract(fourWay(all(T.map(t => disc(...t.at(-1), 0.48)))));
  }],
  panels: ['Panel lines', 0, () => {
    const T = [[[50, 6], [38, 6], [35, 9], [35, 14], [32, 17], [32, 25]], [[35, 9], [24, 9], [21, 12], [21, 25]], [[50, 13.6], [42, 13.6], [40, 11.6], [40, 6]], [[42, 13.6], [42, 25]], [[21, 12], [12, 12], [10, 10], [0, 10]], [[10, 10], [10, 15], [13, 18], [13, 25]], [[50, 0], [43, 0], [41, 2], [41, 6]], [[28, 9], [28, 5.6], [24.6, 5.6]]];
    return fourWay(all([...T.map(t => line(t, 0.6)), ...[[37.6, 8.6], [45.6, 8.2], [45.6, 11.4], [32.6, 11.4], [23.6, 11.4], [18.4, 14.6], [4, 12.4], [29.4, 14.6], [38.6, 14.8], [45.6, 2.6], [7.4, 12.4]].map(p => disc(...p, 0.55)), ...[0, 1, 2].map(i => line([[24.4 + i * 1.5, 14], [24.4 + i * 1.5, 17]], 0.6)), ...[0, 1, 2].map(i => line([[2 + i * 1.5, 15], [2 + i * 1.5, 18]], 0.6))]));
  }],
  rays: ['Sunburst', 1, () => { const o = [], c = [0, -26], n = 38; for (let i = 0; i < n; i += 2) { const a = PI * (i + 0.5) / n, b = PI * (i + 1.5) / n; o.push(poly([[c[0] + 9 * cos(a), c[1] + 9 * sin(a)], [c[0] + 90 * cos(a), c[1] + 90 * sin(a)], [c[0] + 90 * cos(b), c[1] + 90 * sin(b)], [c[0] + 9 * cos(b), c[1] + 9 * sin(b)]])); } return twoWay(all(o).intersect(field())); }],
  topo: ['Contour map', 0, () => { const f = noise(12), g = (x, y) => (f(x, y) + f(-x, y)) * 0.72; return levels(g, Array.from({ length: 15 }, (_, i) => -4.6 + i * 0.66), 0.6); }],
  wood: ['Wood grain', 0, () => { const K = [[29, 7.6, 2.1], [12, -10.2, 1.5], [44, -7.4, 1.7]], q = (x, y, [a, b]) => ((abs(x) - a) / 2.4) ** 2 + (y - b) ** 2, f = (x, y) => y + 0.35 * cos(x * 0.13) + 0.25 * sin(x * 0.31 * (x < 0 ? -1 : 1) + y * 0.4) - K.reduce((s, k) => s + (y - k[1]) * k[2] ** 2 / max(q(x, y, k), k[2] ** 2), 0); const ring = (k, s) => Array.from({ length: 28 }, (_, i) => [k[0] + 2.4 * k[2] * s * cos(i * PI / 14), k[1] + k[2] * s * sin(i * PI / 14)]); let c = levels(f, Array.from({ length: 32 }, (_, i) => -26.4 + i * 1.7), 0.6); for (const k of K) c = c.subtract(twoWay(poly(ring(k, 1.02)))).add(twoWay(all([line(ring(k, 0.98), 0.6, true), poly(ring(k, 0.42))]))); return c; }],
  leaf: ['Foliage', 1, () => { const r = rand(3), o = [], v = []; for (let i = 0; i < 11; i++) for (let j = -5; j <= 5; j++) { const x = 2.7 + i * 4.7 + (j & 1 ? 2.35 : 0), y = j * 4.5, a = (r() - 0.5) * 1.2 + ((i + j) & 1 ? PI / 3 : -PI / 3), l = 5 + r(); o.push(lens(x, y, l, 2.7, a)); v.push(line([[x - 0.32 * l * cos(a), y - 0.32 * l * sin(a)], [x + 0.2 * l * cos(a), y + 0.2 * l * sin(a)]], 0.5)); } return twoWay(all(o).subtract(all(v)).intersect(box(W / 2 + 0.35, 0, W, 2 * H))); }],
  halftone: ['Halftone', 1, () => { const o = []; for (let i = 0; i <= 38; i++) for (let j = -18; j <= 18; j++) { const x = i * 1.45, y = j * 1.45; if ((i + j) & 1) continue; const t = min(1, max(0, (hypot(x * 0.8, y * 1.35) - 6) / 25)); if (t > 0.03) o.push(disc(x, y, 0.32 + 0.7 * t, 8)); } return twoWay(all(o)); }],
  brick: ['Brickwork', 0, () => { const o = []; for (let j = -7; j <= 7; j++) { o.push(box(0, j * 3.6 + 1.8, 2 * W, 0.6)); for (let i = -7; i <= 7; i++) o.push(box((i + (j & 1 ? 0.5 : 0)) * 8.4, j * 3.6, 0.6, 3.6)); } return all(o); }],
  knit: ['Holiday knit', 1, () => { const o = []; for (let i = 0; i <= 18; i++) for (let j = -10; j <= 10; j++) { const x = 1.4 + i * 2.8, y = j * 2.35; o.push(lens(x - 0.68, y, 2.9, 1.25, PI / 2 + 0.52), lens(x + 0.68, y, 2.9, 1.25, PI / 2 - 0.52)); } return twoWay(all(o)); }],
  confetti: ['Confetti', 1, () => { const r = rand(21), o = [], P = []; let n = 0; while (P.length < 58 && n++ < 4000) { const x = 1.5 + r() * 48, y = -24 + r() * 48; if (P.some(([a, b]) => hypot(a - x, b - y) < 4.3) || x < 2.4) continue; P.push([x, y]); const a = r() * PI, k = P.length % 5; if (k === 0) o.push(disc(x, y, 0.95)); else if (k === 1) o.push(CS.circle(1.5, 3).rotate(a * 57).translate([x, y])); else if (k === 2) o.push(line([-1.8, -0.6, 0.6, 1.8].map((t, i) => [x + t * cos(a) - (i % 2 ? 0.75 : -0.75) * sin(a), y + t * sin(a) + (i % 2 ? 0.75 : -0.75) * cos(a)]), 0.75)); else if (k === 3) o.push(box(x, y, 2.5, 0.8, a), box(x, y, 0.8, 2.5, a)); else o.push(disc(x, y, 1.35).subtract(disc(x, y, 0.62))); } return twoWay(all(o)); }],
  camo: ['Camo', 1, () => { const f = noise(17), g = noise(31), s = 1, o = [], F = (x, y) => max(f(x * 1.5, y * 1.9) - 1.3, -1.7 - g(x * 1.4, y * 1.8)); for (let i = 0; i < W / s; i++) for (let j = -H / s; j < H / s; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => [a * s, b * s]), P = []; q.forEach((a, k) => { const b = q[(k + 1) % 4], u = F(...a), v = F(...b); if (u > 0) P.push(a); if ((u > 0) !== (v > 0)) { const t = u / (u - v); P.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); if (P.length > 2) o.push(poly(P)); } return twoWay(all(o).offset(0.02, 'Miter').offset(-0.55, 'Round', 2, 16).offset(1, 'Round', 2, 16).offset(-0.45, 'Round', 2, 16)); }],
  stars: ['Starfield', 1, () => { const r = rand(8), o = [], P = []; let n = 0; while (P.length < 64 && n++ < 6000) { const x = 1.6 + r() * 47, y = -24 + r() * 48, s = [1.75, 1.15, 0.5, 0.42][P.length % 4]; if (P.some(([a, b, q]) => hypot(a - x, b - y) < 1.6 + q + s)) continue; P.push([x, y, s]); o.push(s > 1.5 ? star(x, y, s + 0.5, 4, 0.34, 0) : s > 1 ? star(x, y, s + 0.2, 5, 0.5) : disc(x, y, s)); } return twoWay(all(o)); }],
  waves: ['Waves', 0, () => { const r = 4.9, arc = (x, y, q) => Array.from({ length: 11 }, (_, t) => [x + q * cos(PI * t / 10), y + q * sin(PI * t / 10)]); let c = new CS([]); for (let j = 11; j >= -13; j--) { const xs = Array.from({ length: 13 }, (_, i) => (i - 6 + (j & 1 ? 0.5 : 0)) * 2 * r), y = j * r / 2; c = c.subtract(all(xs.map(x => disc(x, y, r - 0.05, 40)))).add(all(xs.flatMap(x => [r, r * 0.62, r * 0.26].map(q => line(arc(x, y, q), 0.6))))); } return c; }], // rows in front hide the ones behind
  hazard: ['Hazard stripes', 1, () => { const o = [], w = 3.6; for (let i = -10; i < 24; i++) o.push(poly([[i * 2 * w, -H], [i * 2 * w + w, -H], [i * 2 * w + w + 2 * H, H], [i * 2 * w + 2 * H, H]])); return twoWay(all(o).intersect(box(W / 2, 0, W, 2 * H))); }],
  vents: ['Vents', 0, () => { const o = []; for (let j = -12; j <= 12; j++) for (let i = -9; i <= 9; i++) { const x = (i + (j & 1 ? 0.5 : 0)) * 6, y = j * 2.1; o.push(line([[x - 1.75, y], [x + 1.75, y]], 0.95)); } return all(o); }],
  plaid: ['Flannel', 1, () => { const o = []; for (let i = -8; i <= 8; i++) o.push(box(i * 9, 0, 3, 2 * H), box(i * 9 + 4.5, 0, 0.6, 2 * H)); for (let i = -6; i <= 6; i++) o.push(box(0, i * 9, 2 * W, 3), box(0, i * 9 + 4.5, 2 * W, 0.6)); const cut = []; for (let i = -8; i <= 8; i++) for (let j = -6; j <= 6; j++) cut.push(box(i * 9, j * 9, 1.7, 1.7)); return all(o).subtract(all(cut)); }],
  drips: ['Paint drips', 1, () => { const L = [8.4, 12, 6.2, 10.2, 13, 7.4, 11.2, 5.6, 9.6, 12.4, 7], w = 2.5, g = 1.9, top = 14.2; let c = box(W / 2, top + 8, W + 2, 16); for (let i = 0; i < L.length; i++) { const x = i * (w + g); c = c.add(box(x, (L[i] + 20) / 2, w, 20 - L[i])).add(disc(x, L[i], w / 2 + 0.25, 24)).add(box(x + (w + g) / 2, top - g / 4, g, g / 2)).subtract(disc(x + (w + g) / 2, top - g / 2, g / 2, 20)); } return twoWay(c.intersect(box(W / 2 - 0.01, 0, W, 2 * H))); }],
};

const only = process.argv[2]; let out = {}, total = 0; const file = path.join(root, 'data/surfaces.json');
if (only) out = JSON.parse(fs.readFileSync(file));
for (const [id, [label, raise, draw]] of Object.entries(S)) {
  if (only && only !== id) continue;
  let c = draw().intersect(field()); c = c.offset(-0.18, 'Round', 2, 12).offset(0.18, 'Round', 2, 12).simplify(0.035);
  const p = c.toPolygons().map(r => r.map(([x, y]) => [Math.round(x * 20), Math.round(y * 20)])).filter(r => r.length > 2);
  out[id] = { label, raise: !!raise, p }; const n = JSON.stringify(p).length; total += n; console.log(id.padEnd(10), String(p.length).padStart(4), 'outlines', String(Math.round(n / 1024)).padStart(4), 'KB', Math.round(c.area() / 50) + '%');
}
fs.writeFileSync(file, JSON.stringify(out)); console.log('total', Math.round(total / 1024), 'KB');
