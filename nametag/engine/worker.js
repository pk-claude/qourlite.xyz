// Runs the model engine off the main thread so typing never stutters.
import Module from '../vendor/manifold.js';
import { parse } from '../vendor/opentype.min.mjs';
import { createEngine } from './geometry.js';
import { makePlan } from './plan.js';
import { makeProject, makeStlZip } from './threemf.js';

const file = async p => { const r = await fetch(new URL(p, import.meta.url)); if (!r.ok) throw new Error(`Could not load ${p}`); return r; };
const json = async p => (await file(p)).json();
const engine = json('../data/icons.json').then(icons => createEngine({ Module, icons, parseFont: b => parse(b), loadFont: async f => (await file('../data/fonts/' + f.file)).arrayBuffer() }));

const cache = new Map(); // finished tags; colors do not change the shape, so they are not part of the key
async function tag(d) {
  const key = JSON.stringify({ ...d, theme: 0, base: 0, plate: 0, text: 0, accent: !!d.accent && d.accent !== d.text });
  let b = cache.get(key);
  if (!b) { const e = await engine; await e.prepare(d); b = e.build(d); if (cache.size > 80) cache.delete(cache.keys().next().value); }
  else cache.delete(key);
  cache.set(key, b); return b;
}

const breathe = () => new Promise(r => setTimeout(r)); // lets a newer preview jump the queue
let latest = 0;
const ops = {
  build: ({ d }) => tag(d),
  async pics({ list }) {
    const e = await engine, out = [];
    for (const d of list) { await e.prepare(d); out.push(e.picture(d)); await breathe(); }
    return out;
  },
  // tags = designs to print. want = 'plan' (numbers only), '3mf' or 'stl'.
  async job({ tags, printer, opts, want, readme, title, fit }) {
    const mine = ++latest, list = [];
    for (const d of tags) {
      if (want === 'plan' && mine !== latest) return null;
      if (fit) { const e = await engine; await e.prepare(d); list.push({ design: d, built: e.fitTest(d) }); } else list.push({ design: d, built: await tag(d) });
      await breathe();
    }
    const plan = makePlan(list, printer, opts);
    if (want === '3mf') return makeProject(plan, await json(`../data/printers/${printer.id}.json`), { title });
    if (want === 'stl') return makeStlZip(plan, readme);
    return {
      checks: list.map(t => t.built.checks), sizes: list.map(t => t.built.size),
      slots: plan.slots, map: plan.map, dual: plan.dual,
      plates: plan.plates.map(({ items, ...p }) => ({ ...p, items: items.map(({ x, y, w, h, name, parts }) => ({ x, y, w, h, name, slots: [...new Set(parts.map(q => q.slot))] })) })),
    };
  },
};

onmessage = async ({ data: { id, op, ...a } }) => {
  try { postMessage({ id, result: await ops[op](a) }); } catch (e) { postMessage({ id, error: String(e?.message || e) }); }
};
