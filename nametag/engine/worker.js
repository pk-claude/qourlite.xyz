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
const bare = parts => parts.map(p => { const { id, role, color } = p; p.shaded ??= shade(p); return { id, role, color, ...p.shaded }; });
const slim = o => ({ way: o.way, goal: o.goal, told: o.told, moves: o.moves, move: o.move, over: o.over, others: o.others, where: o.where, slots: o.slots, map: o.map, dual: o.dual, ams: o.ams, used: o.used, purge: o.purge, towers: o.towers, start: o.start, lost: o.lost, minutes: o.minutes });
const runs = { plan: 0, compare: 0 }, turn = kind => { const mine = ++runs[kind]; return () => runs[kind] !== mine; }; // an older run stops at its next breath
async function lay(tags, printer, opts, { stale = () => false, fit } = {}) {
  const list = [];
  for (const d of tags) {
    if (fit) { const e = await engine; await e.prepare(d); list.push({ design: d, built: e.fitTest(d), test: true }); } else list.push({ design: d, built: await tag(d) });
    await breathe(); if (stale()) return null;
  }
  return { list, plan: makePlan(list, printer, opts) };
}
const ops = {
  async build({ d }) { const { parts, ...b } = await tag(d); return { ...b, parts: bare(parts) }; }, // what the 3D views need: finished parts with their shading
  async cost({ d, printer, opts }) { const { lost, moves } = makePlan([{ design: d, built: await tag(d) }], printer, opts); return { lost, moves }; }, // what one tag would throw away
  // The whole print: numbers, steps and plates. bed = also the parts on the first plate, for the 3D view.
  async plan({ tags, printer, opts, bed }) {
    turn('compare'); const r = await lay(tags, printer, opts, { stale: turn('plan') }); if (!r) return null; const { list, plan } = r;
    return { ...slim(plan), checks: list.map(t => t.built.checks), plates: plan.plates.map(({ items, steps, ...p }, i) => ({ ...p, steps: steps.map(s => ({ ...s, what: [...s.what] })), items: items.map(({ x, y, w, h, t, name, slots, tiles, parts }) => ({ x, y, w, h, t, name, slots, tiles, ...(bed && !i ? { parts } : {}) })) })) };
  },
  // The same print with something changed, once for every idea. Tells what each one would save.
  async compare({ ideas, printer }) {
    const stale = turn('compare'), out = [];
    for (const { id, tags, opts } of ideas) { const r = await lay(tags, printer, opts, { stale }); if (!r) return null; out.push({ id, ...slim(r.plan) }); await breathe(); if (stale()) return null; }
    return out;
  },
  async file({ tags, printer, opts, stl, readme, title, fit, petg }) {
    const { plan } = await lay(tags, printer, opts, { fit }); if (stl) return makeStlZip(plan, readme);
    return makeProject(plan, await json(`../data/printers/${printer.id}.json`), { title, petg: petg && (await json('../data/printers/petg.json'))[printer.id] });
  },
};

onmessage = async ({ data: { id, op, ...a } }) => {
  try { postMessage({ id, result: await ops[op](a) }); } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
