// Writes makerworld/crewtag.scad from the template and the catalog. Run: node nametag/tools/make-scad.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import * as opentype from '../vendor/opentype.min.mjs';
import Module from '../vendor/manifold.js'; import { createEngine } from '../engine/geometry.js';
import { MECH as M, SIZES, DEFAULT, WIDE, mech, zoom, SHAPES, FRAMES, LETTERS, SURFACES, TRIMS, LAYOUTS, FONTS, THEMES, MAGNETS, SMALL_FONT, NUMBER_FONT, fontById, filament } from '../engine/catalog.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), q = JSON.stringify;
const read = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f))), icons = read('icons.json'), surfaces = read('surfaces.json');
const engine = await createEngine({ Module, icons, surfaces }), CS = engine.wasm.CrossSection;

// Numbers travel as text, two letters each, because long lists of numbers make MakerWorld's editor freeze. unpack() in the template reads them.
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-', pack = list => q(list.map(v => { const n = Math.round(v) + 2048; if (!(n >= 0 && n < 4096)) throw new Error('Out of range ' + v); return ABC[n >> 6] + ABC[n & 63]; }).join(''));
const rings = r => `[${r.map(p => pack(p.flat()))}]`;
const font = id => { // widths per character code from 32 to 255
  const f = fontById(id), b = fs.readFileSync(path.join(root, 'data/fonts', f.file)), t = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), w = [];
  for (let c = 32; c < 256; c++) { const g = c > 126 && c < 160 ? null : t.charToGlyph(String.fromCharCode(c)); w.push(g && g.index ? Math.round(g.advanceWidth / t.unitsPerEm / f.cap * 1000) : 0); }
  const drop = c => +Math.max(0, -t.charToGlyph(c).getBoundingBox().y1 / t.unitsPerEm / f.cap - 0.03).toFixed(2);
  return `[${q(f.label)}, ${q(f.pmm)}, ${f.cap}, ${pack(w.map(v => v / 2))}, ${!!f.joined}, ${drop('J')}, ${drop('Q')}]`;
};
const thin = (p, tol) => { // drop points that move the outline by less than tol
  const far = (a, b, c) => { const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); return l ? Math.abs(dx * (a[1] - b[1]) - (a[0] - b[0]) * dy) / l : Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const run = (i, j) => { let k = 0, m = tol; for (let n = i + 1; n < j; n++) { const d = far(p[i], p[n], p[j]); if (d > m) { m = d; k = n; } } return k ? [...run(i, k), ...run(k, j)] : [p[i]]; };
  let h = 0; p.forEach((v, i) => { if (Math.hypot(v[0] - p[0][0], v[1] - p[0][1]) > Math.hypot(p[h][0] - p[0][0], p[h][1] - p[0][1])) h = i; });
  return h ? [...run(0, h), ...(p.push(p[0]), run(h, p.length - 1))] : p;
};
const area = p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2;
const picture = i => { const r = i.p.map(r => thin([...r], 2)).filter(r => r.length > 2 && Math.abs(area(r)) > 60); return `[${q(i.label)}, ${i.w / 1000}, ${i.h / 1000}, ${rings(r)}]`; };
// Right half of a mirrored outline, from the top middle to the bottom middle, in 1/40 mm.
const half = (c, tol = 0.5) => {
  const P = c.toPolygons().sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0], n = P.length, cross = [];
  P.forEach(([x, y], i) => { const [u, v] = P[(i + 1) % n]; if ((x > 0) !== (u > 0)) cross.push([i, y + (v - y) * x / (x - u)]); });
  const [top, low] = cross.sort((a, b) => b[1] - a[1]).filter((c, i, a) => i === 0 || i === a.length - 1), out = [[0, low[1]]]; // outlines run counterclockwise: bottom, right side, top
  for (let i = (low[0] + 1) % n; i !== (top[0] + 1) % n; i = (i + 1) % n) out.push(P[i]);
  out.push([0, top[1]]);
  const r = out.reverse().map(p => p.map(v => Math.round(v * 40))), far = (a, b, c) => { const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); return l ? Math.abs(dx * (a[1] - b[1]) - (a[0] - b[0]) * dy) / l : Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const run = (i, j) => { let k = 0, m = tol; for (let n = i + 1; n < j; n++) { const d = far(r[i], r[n], r[j]); if (d > m) { m = d; k = n; } } return k ? [...run(i, k), ...run(k, j)] : [r[i]]; };
  return pack([...run(0, r.length - 1), r.at(-1)].flat());
};
const card = (shape, { w, h }) => engine.scoped(() => { // drawn small, enlarged in the template
  const k = zoom(w, h), { body, outer } = engine.outline(shape, w / k, h / k), slim = (FRAMES[0].rim + mech(w).rim) / k, open = body.offset(-slim, 'Round', 2, 64), bolts = engine.boltSpots(open);
  return `[${body === outer ? '""' : half(outer)}, ${half(body)}, ${half(body.offset(-slim - 1.4, 'Round', 2, 64), 1.2)}, [${[bolts[0], bolts[2]].flat().map(v => +v.toFixed(2))}]]`;
});
const PROCEDURAL = ['tread', 'hex', 'carbon', 'brushed', 'chevron', 'grid', 'rays', 'halftone', 'brick', 'knit', 'hazard', 'vents', 'plaid', 'waves']; // drawn by formulas in the template
const drawn = (id, s) => engine.scoped(() => { // the other patterns travel as outlines, right half only
  const c = CS.evenOdd(s.p).intersect(new CS([[[-0.4, -560], [1100, -560], [1100, 560], [-0.4, 560]]])), out = c.decompose().map(p => {
    const r = p.toPolygons().map(q => thin(q.map(v => v.map(Math.round)), 1.6)).filter(q => q.length > 2); return r.length ? rings(r) : null;
  }).filter(Boolean);
  return `[${q(s.label)}, ${s.raise}, [${out}]]`;
});
const sized = s => `${s.label} ${s.w} x ${s.h} mm`, wide = mech(WIDE);
const labels = l => l.map(x => x.label).join(', '), labelOf = (l, id) => l.find(x => x.id === id).label, side = { left: 'Left', right: 'Right', both: 'Both' };
const iconLabel = id => icons.find(i => i.id === id).label;
const mag = m => `${m.d} x ${m.t} mm${m.best ? ' best pick' : ''}`;
const v = o => `[${[o.snug, o.normal, o.loose]}]`;
const fill = {
  DEFAULT_THEME: THEMES[0].label, SHAPES: labels(SHAPES), FRAMES: labels(FRAMES), SURFACES: labels(SURFACES), LETTERS: labels(LETTERS.filter(l => l.id !== 'inlay')), TRIMS: labels(TRIMS), LAYOUTS: labels(LAYOUTS), THEMES: THEMES.map(t => t.label).join(', '), FONTS: FONTS.map(f => f.label).join(', '), ICONS: icons.map(i => i.label).join(', '),
  SIZES: SIZES.map(sized).join(', '), DEFAULT_SIZE: sized(SIZES.find(s => s.w === DEFAULT.w)), SIZE_TABLE: SIZES.map(s => { const k = zoom(s.w, s.h); return `[${q(sized(s))}, ${s.w}, ${s.h}, ${k}, ${s.h / k < 30 ? '66, 17' : '76, 22'}]`; }).join(', '),
  MAGNETS: MAGNETS.map(mag).join(', '), MAGNET_TABLE: MAGNETS.map(m => `[${q(mag(m))}, ${m.d}, ${m.t}]`).join(', '),
  NUMBERS: `layer = ${M.layer}; skin = ${M.skin}; raise = ${M.raise}; edge_layer = ${M.edge}; over = ${M.over}; mold = ${M.mold}; rim_above = ${M.rimAbove};
lip_start = ${M.lipStart}; tab_short = ${M.tabShort}; band_most = ${M.band}; bump = ${M.pad}; hole = ${M.hole};
side = ${v(M.side)}; magnet_rib = ${v(M.magnetRib)}; // snug, normal, loose
magnet_gap = ${M.magnetGap}; magnet_depth = ${M.magnetDepth}; spacing_small = ${M.spacingSmall}; flat_floor = ${M.flatFloor};
// A long face bends more easily, so tags of ${WIDE} mm and up get a stiffer face, a deeper hold and magnets further apart: [narrow, wide]
broad_from = ${WIDE}; plates = ${q([M.plate, wide.plate])}; tabs = ${q([M.tab, wide.tab])}; lips = ${q([M.lipOver, wide.lipOver])}; spacings = ${q([M.spacing, wide.spacing])}; rims = ${q([M.rim, wide.rim])};`,
  THEME_TABLE: THEMES.map(t => `  [${[t.label, ...[t.base, t.plate, t.edge, t.text].map(c => filament(c).hex), labelOf(SHAPES, t.shape), labelOf(FRAMES, t.frame), labelOf(SURFACES, t.surface), t.ink, labelOf(LETTERS, t.letters), labelOf(TRIMS, t.trim), labelOf(LAYOUTS, t.layout), fontById(t.font).label, iconLabel(t.icon), side[t.iconPos], t.upper].map(s => q(s)).join(', ')}]`).join(',\n'),
  SHAPE_TABLE: SHAPES.filter(s => s.id !== 'contour').map(s => `  [${q(s.label)}, ${SIZES.map(z => card(s.id, z)).join(', ')}]`).join(',\n'), TRIAL_SHAPE: card('smooth', { w: 44, h: 20 }),
  FRAME_TABLE: FRAMES.map(f => `[${q(f.label)}, ${f.rim}]`).join(', '), TRIM_TABLE: TRIMS.map(t => `[${q(t.label)}, ${t.pad}]`).join(', '),
  DRAWN_TABLE: Object.entries(surfaces).filter(([id]) => !PROCEDURAL.includes(id)).map(([id, s]) => '  ' + drawn(id, s)).join(',\n'),
  FONT_TABLE: FONTS.map(f => '  ' + font(f.id)).join(',\n'), SMALL_FONT: font(SMALL_FONT), NUMBER_FONT: font(NUMBER_FONT),
  PICTURE_TABLE: icons.map(i => '  ' + picture(i)).join(',\n'), PREVIEW: '',
};
let s = fs.readFileSync(path.join(root, 'makerworld/crewtag.template.scad'), 'utf8');
for (const [k, t] of Object.entries(fill)) s = s.replaceAll(`/*${k}*/`, () => t);
const left = s.match(/\/\*[A-Z_]+\*\//); if (left) throw new Error('Unfilled ' + left[0]);
fs.writeFileSync(path.join(root, 'makerworld/crewtag.scad'), s); console.log('crewtag.scad', Math.round(s.length / 1024), 'KB');
