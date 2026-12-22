// Decides what goes on which plate so colors are never mixed without a reason.
//   Plate "Frames": frames and magnet backers, one color, no filament changes.
//   Plate "Names":  the clip-in faces. Raised lettering starts at one height, so a whole team needs one change.
import { MECH, filament, purge } from './catalog.js';

const GAP = 5;

function pack(objs, area) { // simple shelves, widest first, then centred on the plate
  const W = area.x1 - area.x0, H = area.y1 - area.y0, plates = [];
  const list = objs.map((o, i) => ({ ...o, i })).sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
  let cur = null;
  const open = () => { cur = { items: [], y: 0, shelf: null }; plates.push(cur); };
  for (const o of list) {
    if (!cur) open();
    const fits = s => s && s.x + o.w <= W && o.h <= s.h + 0.01;
    let s = cur.items.length ? cur.shelves.find(fits) : null;
    if (!s) {
      if (cur.items.length && cur.y + o.h > H) { open(); }
      cur.shelves ??= []; s = { x: 0, y: cur.y, h: o.h }; cur.shelves.push(s); cur.y += o.h + GAP;
    }
    cur.items.push({ ...o, x: s.x + o.w / 2, y: s.y + o.h / 2, shelf: s }); s.x += o.w + GAP;
  }
  for (const p of plates) {
    const top = Math.max(...p.items.map(i => i.y + i.h / 2));
    for (const i of p.items) { const used = i.shelf.x - GAP; i.x += area.x0 + (W - used) / 2; i.y = area.y0 + (H - top) / 2 + (top - i.y); }
  }
  return plates.map(p => p.items);
}

const bounds = parts => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) for (let k = 0; k < 3; k++) { const v = p.pos[i + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; } return b; };

// Moves parts so the group is centred on x, y and sits on the bed. flip = print face down.
function settle(parts, flip) {
  const q = parts.map(p => { const pos = new Float32Array(p.pos); if (flip) for (let i = 0; i < pos.length; i += 3) { pos[i + 1] *= -1; pos[i + 2] *= -1; } return { ...p, pos }; });
  const b = bounds(q), dx = (b[0] + b[3]) / 2, dy = (b[1] + b[4]) / 2, dz = b[2];
  for (const p of q) for (let i = 0; i < p.pos.length; i += 3) { p.pos[i] -= dx; p.pos[i + 1] -= dy; p.pos[i + 2] -= dz; }
  return { parts: q, w: b[3] - b[0], h: b[4] - b[1], t: b[5] - b[2] };
}

// Strip along the back of the bed that is kept free when a plate needs a prime tower.
export const TOWER = 48;

// The part of the bed that every nozzle in use can reach, less a margin.
function bedArea(printer, nozzles, tower) {
  const [w, d] = printer.bed, m = 8, r = nozzles.map(n => printer.reach?.[n - 1] || [0, w]);
  return { x0: Math.max(...r.map(q => q[0])) + m, x1: Math.min(...r.map(q => q[1])) - m, y0: printer.exclude?.length ? 30 : m, y1: d - 12 - (tower ? TOWER : 0) };
}

// tags: [{ design, built }]
export function makePlan(tags, printer, { ams = true, spool = '' } = {}) {
  const slots = []; // distinct filaments, in order of use
  const slot = id => { let i = slots.findIndex(s => s.id === id); if (i < 0) { slots.push(filament(id)); i = slots.length - 1; } return i + 1; };
  const frames = [], names = [], whole = [];
  const color = (d, c) => (c === 'accent' ? d.accent || d.text : d[c]);
  const label = (t, what) => `${(t.built.name || 'Tag').slice(0, 24)} ${what}`;
  for (const t of tags) {
    const d = t.design, by = r => t.built.parts.filter(p => p.role === r);
    const toObj = (parts, name, flip) => { const s = settle(parts, flip); return { name, w: s.w, h: s.h, t: s.t, parts: s.parts.map(p => ({ name: p.id, pos: p.pos, tri: p.tri, vol: p.vol, slot: slot(color(d, p.color)) })) }; };
    if (by('base').length) frames.push(toObj(by('base'), label(t, 'frame')));
    if (by('backer').length) frames.push(toObj(by('backer'), label(t, 'backer')));
    if (by('face').length) names.push({ ...toObj(by('face'), label(t, 'face'), d.finish === 'flush'), flush: d.finish === 'flush' });
    if (by('tag').length) whole.push({ ...toObj(by('tag'), label(t, 'tag')), pause: t.built.pauseAt, tiers: [t.built.z.floor, t.built.z.plateTop] });
  }
  const dual = !!printer.dual && ams, map = nozzleMap([...names, ...whole], slots, dual, spool);
  const byColor = (list, key) => { const m = new Map(); for (const o of list) { const k = key(o); if (!m.has(k)) m.set(k, []); m.get(k).push(o); } return [...m.values()]; };
  const lab = o => slots[o.parts[0].slot - 1].label;
  const layOut = tower => {
    const plates = [], plan = { plates, slots, printer, ams, dual, map };
    const push = (list, name, kind) => {
      const used = [...new Set(list.flatMap(o => o.parts.map(p => p.slot)))], area = bedArea(printer, [...new Set(used.map(s => map[s - 1]))], tower && used.length > 1);
      pack(list, area).forEach((items, i, all) => plates.push({ name: all.length > 1 ? `${name} ${i + 1}` : name, kind, items }));
    };
    for (const g of byColor(frames, o => o.parts[0].slot)) push(g, `Frames ${lab(g[0])}`, 'frames');
    // Faces share a plate only when they use the same colors in the same order.
    for (const g of byColor(names, o => o.parts.map(p => p.slot).join() + (o.flush ? 'f' : ''))) push(g, `Names ${lab(g[0])}`, 'names');
    for (const g of byColor(whole, o => o.parts.map(p => p.slot).join() + '|' + o.pause + '|' + o.tiers)) push(g, 'Tags', 'tags');
    for (const p of plates) Object.assign(p, colorWork(p, plan));
    plan.tower = plates.some(p => p.purges > 1); // one change per plate does not need a prime tower
    return plan;
  };
  const plan = layOut(false);
  return plan.tower ? layOut(true) : plan;
}

// Two-nozzle printers: one color lives on the right-hand nozzle (the external spool on an X2D) and the
// rest on the left (AMS), so changing between them pushes nothing out. The largest face color goes right.
function nozzleMap(objs, slots, dual, spool) {
  if (!dual) return slots.map(() => 1);
  let right = slots.findIndex(s => s.id === spool) + 1;
  if (!right) {
    const vol = new Map();
    for (const o of objs) if (new Set(o.parts.map(q => q.slot)).size > 1) { const b = o.parts.reduce((x, y) => (y.vol > x.vol ? y : x)); vol.set(b.slot, (vol.get(b.slot) || 0) + b.vol); }
    right = [...vol].sort((x, y) => y[1] - x[1])[0]?.[0] || 0;
  }
  return slots.map((_, i) => (i + 1 === right ? 2 : 1));
}

// Share of the solid volume that is really plastic, minutes per gram, and minutes to start a plate.
// Fitted to Bambu Studio 2.9 slices of these files at 0.2 mm.
const FILL = { frames: 0.76, names: 0.96, tags: 0.62 }, PACE = { frames: 1.77, names: 3, tags: 2.2 }, START = 5.5, DENSITY = 1.26e-3;

// Color changes, purge and pauses on one plate, worked out layer by layer from the part heights.
function colorWork(plate, { slots: all, map, ams }) {
  const L = MECH.layer, layers = new Map(); let top = 0, vol = 0;
  for (const o of plate.items) for (const p of o.parts) {
    let lo = 1e9, hi = -1e9; for (let i = 2; i < p.pos.length; i += 3) { if (p.pos[i] < lo) lo = p.pos[i]; if (p.pos[i] > hi) hi = p.pos[i]; }
    for (let n = Math.round(lo / L); n < Math.round(hi / L); n++) { if (!layers.has(n)) layers.set(n, new Set()); layers.get(n).add(p.slot); }
    top = Math.max(top, Math.round(hi / L)); vol += p.vol;
  }
  let cur = null, waste = 0, purges = 0; const at = [], inNozzle = {};
  for (let n = 0; n < top; n++) {
    const left = new Set(layers.get(n));
    const order = [...(left.delete(cur) ? [cur] : []), ...left]; // finish with the loaded color first
    for (const c of order) {
      if (c === cur) continue;
      if (cur) at.push({ z: +(n * L).toFixed(2), slot: c });
      const k = map[c - 1], was = inNozzle[k];
      if (was && was !== c) { purges++; waste += purge(all[was - 1].hex, all[c - 1].hex) * DENSITY; }
      inNozzle[k] = c; cur = c;
    }
  }
  const slots = [...new Set([...layers.values()].flatMap(s => [...s]))], simple = at.length === slots.length - 1; // each color used once, bottom to top
  const pauses = plate.items[0].pause ? [{ z: +(plate.items[0].pause + L).toFixed(2), why: 'magnets' }] : [];
  const byHand = !ams && simple && at.length > 0;
  if (byHand) { // no AMS: slice as one filament and pause where the next color starts
    for (const c of at) pauses.push({ z: +(c.z + L).toFixed(2), why: 'color', color: all[c.slot - 1].label });
    for (const o of plate.items) o.parts = o.parts.map(p => ({ ...p, slot: slots[0] }));
    purges = 0; waste = 0;
  }
  const grams = vol * DENSITY * FILL[plate.kind];
  return { slots, changes: at.length, purges, waste, pauses: pauses.sort((a, b) => a.z - b.z), needsAms: !ams && !simple, grams, minutes: START + grams * PACE[plate.kind] };
}
