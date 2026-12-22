// Writes a set of sample projects to open or slice in Bambu Studio after changing the engine.
// Run: node nametag/tools/make-samples.mjs <empty folder> [name] [second line]
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import Module from '../vendor/manifold.js'; import * as opentype from '../vendor/opentype.min.mjs';
import { createEngine } from '../engine/geometry.js';
import { DEFAULT, THEMES, clean } from '../engine/catalog.js';
import { makePlan } from '../engine/plan.js';
import { makeProject } from '../engine/threemf.js';
const [, , out = 'samples', name = 'ALEX', team = 'GARDEN'] = process.argv, root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => JSON.parse(fs.readFileSync(path.join(root, 'data', f)));
const engine = await createEngine({ Module, parseFont: b => opentype.parse(b), icons: read('icons.json'),
  loadFont: f => { const b = fs.readFileSync(path.join(root, 'data/fonts', f.file)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); } });
const printers = read('printers/index.json'), log = [];
fs.mkdirSync(out, { recursive: true });

async function save(file, id, list, { fit, ...opts } = {}) {
  const tags = [];
  for (const o of list) { const design = clean({ ...DEFAULT, ...o }); await engine.prepare(design); tags.push({ design, built: fit ? engine.fitTest(design) : engine.build(design) }); }
  const plan = makePlan(tags, printers.find(p => p.id === id), opts);
  fs.writeFileSync(path.join(out, file + '.3mf'), await makeProject(plan, read(`printers/${id}.json`), { title: file }));
  log.push({ file, tower: plan.tower, plates: plan.plates.map(p => ({ name: p.name, items: p.items.length, grams: +p.grams.toFixed(2), waste: +p.waste.toFixed(2), minutes: Math.round(p.minutes), changes: p.changes, pauses: p.pauses.map(q => q.z) })) });
}

const me = { name, team }, crew = ['SAM', 'PRIYA', 'LUIS', 'CHRISTINA', 'JORDAN', 'MEI', 'ALEXANDER', 'TOM', 'NADIA', 'BO'].map(n => ({ name: n, team }));
const six = o => crew.slice(0, 6).map(c => ({ ...c, ...o }));
for (const { id } of printers) {
  const opts = id === 'x2d' ? { spool: 'orange' } : {};
  await save(`one-${id}`, id, [me], opts);
  await save(`flush6-${id}`, id, six({ finish: 'flush' }), opts);
  await save(`onepiece6-${id}`, id, six({ build: 'solid' }), opts);
}
const x = { spool: 'orange' };
await save('fit-x2d', 'x2d', [me], { ...x, fit: true });
await save('crew10-x2d', 'x2d', crew, x); await save('crew10-a1mini', 'a1mini', crew);
await save('themes-x2d', 'x2d', THEMES.map(({ id, base, plate, text, font, icon }) => ({ ...me, theme: id, base, plate, text, font, icon })), x);
await save('mixed-x2d', 'x2d', [{ ...me, shape: 'contour' }, { ...me, mount: 'bar' }, { ...me, mount: 'flat' }, { ...me, size: 'l', count: 3 }, { ...me, accent: 'yellow' }], x);
await save('byhand-a1mini', 'a1mini', [me], { ams: false }); await save('byhand-onepiece-p1s', 'p1s', [{ ...me, build: 'solid' }], { ams: false });
fs.writeFileSync(path.join(out, 'expected.json'), JSON.stringify(log, null, 1));
console.log(`${log.length} files written to ${out}`);
