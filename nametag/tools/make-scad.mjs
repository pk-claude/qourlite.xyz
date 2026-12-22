// Writes makerworld/crewtag.scad from the template and the catalog. Run: node nametag/tools/make-scad.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import * as opentype from '../vendor/opentype.min.mjs';
import { MECH as M, FONTS, THEMES, MAGNETS, SMALL_FONT, NUMBER_FONT, fontById, filament } from '../engine/catalog.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), q = JSON.stringify;
const icons = JSON.parse(fs.readFileSync(path.join(root, 'data/icons.json')));

const font = id => { // widths per character code from 32 to 255
  const f = fontById(id), b = fs.readFileSync(path.join(root, 'data/fonts', f.file)), t = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), w = [];
  for (let c = 32; c < 256; c++) { const g = c > 126 && c < 160 ? null : t.charToGlyph(String.fromCharCode(c)); w.push(g && g.index ? Math.round(g.advanceWidth / t.unitsPerEm / f.cap * 1000) : 0); }
  return `[${q(f.label)}, ${q(f.pmm)}, ${f.cap}, [${w}]]`;
};
const thin = (p, tol) => { // drop points that move the outline by less than tol
  const far = (a, b, c) => { const dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); return l ? Math.abs(dx * (a[1] - b[1]) - (a[0] - b[0]) * dy) / l : Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const run = (i, j) => { let k = 0, m = tol; for (let n = i + 1; n < j; n++) { const d = far(p[i], p[n], p[j]); if (d > m) { m = d; k = n; } } return k ? [...run(i, k), ...run(k, j)] : [p[i]]; };
  let h = 0; p.forEach((v, i) => { if (Math.hypot(v[0] - p[0][0], v[1] - p[0][1]) > Math.hypot(p[h][0] - p[0][0], p[h][1] - p[0][1])) h = i; });
  return h ? [...run(0, h), ...(p.push(p[0]), run(h, p.length - 1))] : p;
};
const area = p => p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0) / 2;
const within = (pt, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > pt[1]) !== (p[j][1] > pt[1]) && pt[0] < (p[j][0] - p[i][0]) * (pt[1] - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const picture = i => {
  const rings = i.p.map(r => thin([...r], 1.6)).filter(r => r.length > 2 && Math.abs(area(r)) > 60), depth = rings.map((r, a) => rings.filter((o, b) => a !== b && within(r[0], o)).length);
  const solids = rings.map((r, a) => (depth[a] % 2 ? null : [r, ...rings.filter((o, b) => depth[b] === depth[a] + 1 && within(o[0], r))])).filter(Boolean); // outline + its holes
  return `[${q(i.label)}, ${i.w / 1000}, ${i.h / 1000}, [${solids.map(s => { let n = 0; return `[[${s.flat().map(p => `[${p}]`)}], [${s.map(r => `[${r.map(() => n++)}]`)}]]`; }).join(',')}]]`;
};
const iconLabel = id => icons.find(i => i.id === id).label;
const mag = m => `${m.d} x ${m.t} mm${m.best ? ' best pick' : ''}`;
const v = o => `[${[o.snug, o.normal, o.loose]}]`;
const fill = {
  DEFAULT_THEME: THEMES[0].label, THEMES: THEMES.map(t => t.label).join(', '), FONTS: FONTS.map(f => f.label).join(', '), ICONS: icons.map(i => i.label).join(', '),
  MAGNETS: MAGNETS.map(mag).join(', '), MAGNET_TABLE: MAGNETS.map(m => `[${q(mag(m))}, ${m.d}, ${m.t}]`).join(', '),
  NUMBERS: `layer = ${M.layer}; rim = ${M.rim}; skin = ${M.skin}; plate = ${M.plate}; raise = ${M.raise}; rim_above = ${M.rimAbove};
lip_over = ${M.lipOver}; lip_start = ${M.lipStart}; tab = ${M.tab}; tab_short = ${M.tabShort}; band = ${M.band}; pad = ${M.pad}; hole = ${M.hole};
side = ${v(M.side)}; magnet_rib = ${v(M.magnetRib)}; // snug, normal, loose
magnet_gap = ${M.magnetGap}; magnet_depth = ${M.magnetDepth}; spacing = ${M.spacing}; spacing_small = ${M.spacingSmall}; flat_floor = ${M.flatFloor};`,
  THEME_TABLE: THEMES.map(t => `  [${[t.label, filament(t.base).hex, filament(t.plate).hex, filament(t.text).hex, fontById(t.font).label, iconLabel(t.icon)].map(s => q(s)).join(', ')}]`).join(',\n'),
  FONT_TABLE: FONTS.map(f => '  ' + font(f.id)).join(',\n'), SMALL_FONT: font(SMALL_FONT), NUMBER_FONT: font(NUMBER_FONT),
  PICTURE_TABLE: icons.map(i => '  ' + picture(i)).join(',\n'), PREVIEW: '',
};
let s = fs.readFileSync(path.join(root, 'makerworld/crewtag.template.scad'), 'utf8');
for (const [k, t] of Object.entries(fill)) s = s.replaceAll(`/*${k}*/`, () => t);
const left = s.match(/\/\*[A-Z_]+\*\//); if (left) throw new Error('Unfilled ' + left[0]);
fs.writeFileSync(path.join(root, 'makerworld/crewtag.scad'), s); console.log('crewtag.scad', Math.round(s.length / 1024), 'KB');
