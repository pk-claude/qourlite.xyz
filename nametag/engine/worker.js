// Runs the model engine off the main thread so typing never stutters.
import Module from '../vendor/manifold.js';
import { parse } from '../vendor/opentype.min.mjs';
import { createEngine } from './geometry.js';
import { shade } from './shade.js';
import { makePlan } from './plan.js';
import { makeProject, makeStlZip } from './threemf.js';

const file = async p => { const r = await fetch(new URL(p, import.meta.url)); if (!r.ok) throw new Error(`Could not load ${p}`); return r; };
const json = async p => (await file(p)).json();
const engine = Promise.all([json('../data/icons.json'), json('../data/surfaces.json')]).then(([icons, surfaces]) => createEngine({ Module, icons, surfaces, parseFont: b => parse(b), loadFont: async f => (await file('../data/fonts/' + f.file)).arrayBuffer() }));

const cache = new Map(); // finished tags; a new color rarely changes the shape, so the key holds only the colors that match
async function tag(d) {
  const key = JSON.stringify({ ...d, theme: 0, base: 0, plate: 0, edge: d.edge === d.text, text: 0, accent: !!d.accent && d.accent !== d.text });
  let b = cache.get(key);
  if (!b) { const e = await engine; await e.prepare(d); b = e.build(d); if (cache.size > 80) cache.delete(cache.keys().next().value); }
  else cache.delete(key);
  b.key = key; cache.set(key, b); return b;
}

const breathe = () => new Promise(r => setTimeout(r)); // lets a newer preview jump the queue
let latest = 0;
const ops = {
  async build({ d }) { // what the 3D views need: finished parts with their shading
    const { parts, ...b } = await tag(d); return { ...b, parts: parts.map(p => { const { id, role, color } = p; p.shaded ??= shade(p); return { id, role, color, ...p.shaded }; }) };
  },
  // tags = designs to print. want = 'plan' (numbers), 'view' (numbers and the parts on the first plate), '3mf' or 'stl'.
  async job({ tags, printer, opts, want, readme, title, fit, petg, quick }) { // quick = the small weight line, which never holds up or replaces the real plan
    const mine = quick ? 0 : ++latest, list = [];
    for (const d of tags) {
      if ((want === 'plan' || want === 'view') && mine && mine !== latest) return null;
      if (fit) { const e = await engine; await e.prepare(d); list.push({ design: d, built: e.fitTest(d), test: true }); } else list.push({ design: d, built: await tag(d) });
      await breathe();
    }
    const plan = makePlan(list, printer, opts);
    if (want === '3mf') return makeProject(plan, await json(`../data/printers/${printer.id}.json`), { title, petg: petg && (await json('../data/printers/petg.json'))[printer.id] });
    if (want === 'stl') return makeStlZip(plan, readme);
    return {
      checks: list.map(t => t.built.checks), sizes: list.map(t => t.built.size),
      slots: plan.slots, map: plan.map, dual: plan.dual, oneByOne: !!plan.oneByOne,
      plates: plan.plates.map(({ items, ...p }, i) => ({ ...p, items: items.map(({ x, y, w, h, t, name, parts }) => ({ x, y, w, h, t, name, slots: [...new Set(parts.map(q => q.slot))], ...(want === 'view' && !i ? { parts } : {}) })) })),
    };
  },
};

onmessage = async ({ data: { id, op, ...a } }) => {
  try { postMessage({ id, result: await ops[op](a) }); } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
