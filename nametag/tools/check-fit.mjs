// Fit and printability checks. Run: node nametag/tools/check-fit.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import Module from '../vendor/manifold.js'; import * as opentype from '../vendor/opentype.min.mjs';
import { createEngine } from '../engine/geometry.js';
import { DEFAULT, MECH, SHAPES, SIZES, FRAMES, LETTERS, SURFACES, TRIMS, FONTS, MAGNETS, THEMES, LIMITS, clean } from '../engine/catalog.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const engine = await createEngine({ Module, parseFont: b => opentype.parse(b), icons: JSON.parse(fs.readFileSync(path.join(root, 'data/icons.json'))), surfaces: JSON.parse(fs.readFileSync(path.join(root, 'data/surfaces.json'))),
  loadFont: f => { const b = fs.readFileSync(path.join(root, 'data/fonts', f.file)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } });
const { Manifold, Mesh } = engine.wasm;
const solid = p => new Manifold(new Mesh({ numProp: 3, vertProperties: p.pos, triVerts: p.tri }));
let bad = 0, n = 0; const say = (ok, name, msg) => { n++; if (!ok) { bad++; console.log('FAIL', name, msg); } };

// Area that a printer would have to lay down in mid-air: each layer minus what the layer below can carry.
// Gaps under 0.6 mm (the small PUSH letters) bridge on their own and are ignored.
function inAir(m, z0, z1) {
  let a = 0, below = m.slice(z0 + 0.1);
  for (let z = z0 + 0.3; z < z1; z += 0.2) { const here = m.slice(z); a = Math.max(a, here.subtract(below.offset(0.24, 'Round', 2, 32)).offset(-0.3, 'Round', 2, 32).offset(0.3, 'Round', 2, 32).area()); below = here; }
  return a;
}
const bow = (m, s, L, plate) => { const R = (L * L / 4 + s * s) / (2 * s); return m.refineToLength(4).warp(v => { const t = v[0] / R, r = R + v[2] - plate / 2; v[2] = r * Math.cos(t) - R; v[0] = r * Math.sin(t); }); };

const cases = [];
for (const { id, label, group, ...look } of THEMES) cases.push({ ...look, note: 'look ' + id });
for (const { id: shape } of SHAPES) for (const { w, h } of SIZES) cases.push({ shape, w, h });
for (const w of [LIMITS.w[0], 95, 96, 118, LIMITS.w[1]]) for (const h of [LIMITS.h[0], 36, LIMITS.h[1]]) cases.push({ w, h }, { w, h, surface: 'stars', letters: 'flat', team: '' });
for (const { id: frame } of FRAMES) for (const shape of ['smooth', 'deco', 'gear', 'hex']) cases.push({ frame, shape, fit: 'snug' });
for (const { id: letters } of LETTERS) for (const layout of ['classic', 'panel', 'banner']) cases.push({ letters, layout, team: 'PRO DESK' });
for (const { id: surface } of SURFACES) cases.push({ surface, ink: true }, { surface, letters: 'bevel', w: 70, h: 24, team: '' });
for (const { id: trim } of TRIMS) cases.push({ trim, shape: 'crest' });
for (const m of MAGNETS) cases.push({ magnet: m.id });
for (const f of FONTS) cases.push({ font: f.id, name: 'Jordan', upper: false });
cases.push({ count: 3 }, { mount: 'bar' }, { mount: 'flat' }, { letters: 'inlay', accent: 'black' }, { build: 'solid' }, { build: 'solid', shape: 'contour' }, { build: 'solid', surface: 'hex', letters: 'block' }, { fit: 'loose' }, { num: '0121' }, { shape: 'contour', name: 'Maximiliano' }, { shape: 'contour', name: 'Al', team: '', iconPos: 'none' });

const [si, sn] = (process.argv.find(a => /^\d+\/\d+$/.test(a)) || '1/1').split('/').map(Number); // run a share of the designs, e.g. 1/4
const mine = cases.filter((_, i) => i % sn === si - 1);
for (const c of mine) {
  const d = clean({ ...DEFAULT, ...c }), name = c.note || JSON.stringify(c); await engine.prepare(d); engine.scoped(() => { // frees the memory after every design
  const r = engine.build(d), P = Object.fromEntries(r.parts.map(p => [p.id, p]));
  for (const p of r.parts) { const m = solid(p); say(m.status() === 'NoError' || m.status() === 0 || m.status()?.value === 0, name, p.id + ' status ' + m.status()); say(m.volume() > 1, name, p.id + ' empty'); }
  const grid = v => Math.abs(v / MECH.layer - Math.round(v / MECH.layer)) < 0.01; // colors must change exactly between two layers
  for (const k of ['edge', 'letters', 'icon']) if (P[k]) { const b = solid(P[k]).boundingBox(); say(grid(b.min[2]) && grid(b.max[2]), name, `${k} off the layer grid: ${b.min[2]} to ${b.max[2]}`); }
  say(!r.checks.some(k => k.level === 'stop'), name, 'blocked: ' + r.checks.map(k => k.text).join(' '));
  if (d.build === 'solid') return;
  const base = solid(P.base), all = ['plate', 'edge', 'letters', 'icon'].filter(k => P[k]).map(k => solid(P[k])), face = Manifold.union(all), z = r.z;
  // 1. seated: only the soft pads may touch
  const touch = base.intersect(face), bb = touch.boundingBox();
  say(touch.volume() < 12 && (touch.isEmpty() || bb.max[2] <= z.floor + MECH.pad + 0.01), name, `seated overlap ${touch.volume().toFixed(2)} mm3 up to z ${bb.max[2].toFixed(2)} (floor ${z.floor})`);
  // 2. held: lifting it 0.6 mm without bending must hit both end lips
  const lift = base.intersect(face.translate([0, 0, MECH.pad + 0.6])), lb = lift.boundingBox();
  say(lift.volume() > 0.3 && lb.min[0] < -r.size.w / 4 && lb.max[0] > r.size.w / 4, name, `not held: ${lift.volume().toFixed(2)} mm3`);
  // 3. held even when pushed fully to one side
  for (const s of [-1, 1]) { const q = base.intersect(face.translate([s * 0.29, 0, MECH.pad + 0.6])); say(q.volume() > 0.1, name, 'slips out at one end'); }
  // 4. can be clipped in: find the smallest bow that passes the lips
  let need = null; const L = r.open;
  for (let s = 2; s <= 14 && need === null; s += 0.5) { const b = bow(face.translate([0, 0, -z.floor]), s, L, r.plate), drop = -b.boundingBox().min[2]; let ok = true; for (let h = 2.6; h >= -0.0; h -= 0.2) if (base.intersect(b.translate([0, 0, z.floor + drop + h])).volume() > 1) { ok = false; break; } if (ok) need = s; }
  const strain = need ? 100 * (r.plate / 2) / ((L * L / 4 + need * need) / (2 * need)) : 99;
  say(need !== null && strain < 1.5, name, `needs a ${need} mm bow, ${strain.toFixed(2)}% strain`);
  // 5. prints without supports
  const flush = d.letters === 'inlay', f2 = flush ? face.rotate([180, 0, 0]) : face, fb = f2.boundingBox();
  const ob = inAir(base, 0, z.rimTop), op = inAir(f2, fb.min[2], fb.max[2]), ok = P.backer ? inAir(solid(P.backer), 0, 6) : 0;
  say(ob < 0.6 && op < 0.6 && ok < 0.6, name, `prints in mid-air: base ${ob.toFixed(2)} face ${op.toFixed(2)} backer ${ok.toFixed(2)} mm2`);
  if (process.argv.includes('-v')) console.log(name.padEnd(36), `${r.size.w.toFixed(0)}x${r.size.h.toFixed(0)}x${r.size.t.toFixed(1)}`, 'bow', need, 'strain', strain.toFixed(2) + '%', 'in air', ob.toFixed(2), op.toFixed(2), 'cap', r.nameCap.toFixed(1), r.checks.map(k => k.code).join(','));
  });
}
console.log(`${mine.length} designs, ${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
