// Decides what prints when, so that as little plastic as possible is pushed out between colors.
//
// A group is everything with the same colors at the same heights: all frames of one color, or all faces of one look.
// Inside a group every color starts at its own height, so a whole team needs one or two color changes, however many tags there are.
// The groups can be laid out in three ways:
//   job     one group after the other on the same plate. A color is finished before the next one starts.
//   plates  every group on a plate of its own.
//   mixed   everything side by side. Colors swap inside the layers, which takes a prime tower and a lot of purging.
// Each way is tried in every order and with every color on the second nozzle. The goal decides which one wins.
import { MECH, filament, purge } from './catalog.js';

const GAP = 4, L = MECH.layer;

// Share of the solid volume that is really plastic, minutes per gram, minutes to start a plate, to change a color and to
// switch nozzles, and grams of prime tower per layer. Fitted to 130 plates sliced with Bambu Studio 2.9 at 0.2 mm.
// The skins of a frame are solid and its middle is sparse, so a thicker frame holds a smaller share.
// The pace is for a part that covers 1000 mm2. Larger parts have longer straight runs, so a gram takes less time (see stack).
const FILL = { frames: h => Math.min(0.78, 4.23 / h - 0.154), names: () => 0.949, tags: () => 0.543, tests: () => 0.95 }, PACE = { frames: 1.74, names: 2.46, tags: 1.87, tests: 2.2 };
const START = 6.2, CHANGE = 1.7, SWITCH = 0.5, TOWER_G = 0.08, DENSITY = 1.26e-3;

// What counts as better, in the steps the page shows: tenths of a gram and whole minutes. The rest only breaks ties.
const GOALS = {
  waste: p => Math.round(p.lost * 10) + p.minutes / 1e4,
  time: p => Math.round(p.minutes) + p.plates.length / 100 + p.lost / 1e4,
  plates: p => p.plates.length * 1e4 + Math.round(p.lost * 10) + p.minutes / 1e4,
};

const sum = (list, f) => list.reduce((a, x) => a + f(x), 0), uniq = list => [...new Set(list)];
const byKey = (list, key) => { const m = new Map(); for (const o of list) { const k = key(o); if (!m.has(k)) m.set(k, []); m.get(k).push(o); } return [...m.values()]; };
const orders = list => (list.length < 2 ? [list] : list.flatMap((x, i) => orders(list.filter((_, j) => j !== i)).map(o => [x, ...o])));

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

// The part of the bed that every nozzle in use can reach, less a margin. Some printers cut and wipe in the front left
// corner. A plate stays behind it; a single object may also stand beside it (see rows).
const CORNER = [20, 30];
function bedArea(printer, nozzles, tower) {
  const [w, d] = printer.bed, r = nozzles.map(n => printer.reach?.[n - 1] || [0, w]);
  return { x0: Math.max(...r.map(q => q[0])) + 5, x1: Math.min(...r.map(q => q[1])) - 5, y0: printer.exclude?.length ? CORNER[1] : 8, y1: d - 12 - (tower ? TOWER : 0) };
}

// Everything in one color of one group becomes one part, so a whole crew can be recolored with one click in Bambu Studio.
function merge(items, name) {
  const x0 = Math.min(...items.map(o => o.x - o.w / 2)), x1 = Math.max(...items.map(o => o.x + o.w / 2)), y0 = Math.min(...items.map(o => o.y - o.h / 2)), y1 = Math.max(...items.map(o => o.y + o.h / 2)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const all = items.flatMap(o => o.parts.map(p => ({ ...p, dx: o.x - cx, dy: o.y - cy })));
  const parts = byKey(all, p => p.name + p.slot).map(list => {
    const pos = new Float32Array(sum(list, p => p.pos.length)), tri = new Uint32Array(sum(list, p => p.tri.length)); let a = 0, b = 0;
    for (const p of list) { const at = a / 3; for (let i = 0; i < p.pos.length; i += 3) { pos[a++] = p.pos[i] + p.dx; pos[a++] = p.pos[i + 1] + p.dy; pos[a++] = p.pos[i + 2]; } for (const t of p.tri) tri[b++] = t + at; }
    return { ...list[0], pos, tri, vol: sum(list, p => p.vol) };
  });
  return { ...items[0], name, w: x1 - x0, h: y1 - y0, t: Math.max(...items.map(o => o.t)), parts, tiles: items.map(o => ({ x: o.x - cx, y: o.y - cy, w: o.w, h: o.h })) };
}

// Layers of a pile of objects: for every color its grams, its minutes and what it draws there.
const known = new WeakMap();
function stack(objs) {
  const key = objs.length > 1 ? objs : objs[0].parts, out = known.get(key) || []; if (out.length) return out; known.set(key, out);
  for (const o of objs) {
    const pace = PACE[o.kind] * (sum(o.parts, p => p.vol) / o.t / (o.tiles?.length || 1) / 1000) ** -0.19;
    for (const p of o.parts) for (let n = p.lo, g = p.vol * DENSITY * FILL[o.kind](o.t) / Math.max(1, p.hi - p.lo); n < p.hi; n++) {
      const layer = (out[n] ??= new Map()), c = layer.get(p.slot) || { g: 0, min: 0, what: new Set() }; c.g += g; c.min += g * pace; c.what.add(p.name); layer.set(p.slot, c);
    }
  }
  return out;
}

// Plays a plate through layer by layer. Every step is one stretch of one color, with what had to be purged before it.
// nozzle = what is loaded in each nozzle. It is handed on to the next plate only when a person changes the spools.
function play(piles, { slots, map, printer }, nozzle = {}) {
  const steps = []; let now = 0, shared = false, last = -1, minutes = START;
  for (const pile of piles) pile.forEach((layer, n) => {
    if (layer.size > 1) shared = true;
    for (const c of [...(layer.has(now) ? [now] : []), ...[...layer.keys()].filter(k => k !== now)]) { // finish with the loaded color first
      const { g, min, what } = layer.get(c), k = map[c - 1];
      if (c !== now) {
        const from = nozzle[k] && nozzle[k] !== c ? nozzle[k] : 0, out = from ? Math.max(0, purge(slots[from - 1].hex, slots[c - 1].hex) - (printer.keep || 0)) * DENSITY : 0;
        if (now || from) { minutes += from ? CHANGE : SWITCH; last = n; }
        steps.push({ slot: c, nozzle: k, from, purge: out, grams: 0, z: +(n * L).toFixed(2), what: new Set() }); nozzle[k] = c; now = c;
      }
      const s = steps.at(-1); s.grams += g; for (const w of what) s.what.add(w); minutes += min + (k === 2 ? g * (printer.slow || 0) : 0);
    }
  });
  return { steps, shared, last, minutes, used: sum(steps, s => s.grams), purge: sum(steps, s => s.purge), changes: steps.length - 1 };
}

// Adds up the plates of one layout.
function tally(plates, ctx) {
  const nozzle = {}; let tower = false;
  for (const p of plates) { Object.assign(p, play(p.byObject ? p.items.map(o => stack([o])) : [stack(p.items)], ctx, ctx.ams ? {} : nozzle)); if (p.shared) tower = true; }
  for (const p of plates) {
    p.slots = uniq(p.steps.map(s => s.slot)).sort((a, b) => a - b); p.tower = tower && p.slots.length > 1 ? (p.last + 1) * TOWER_G : 0;
    p.start = ctx.printer.start || 0.4; p.lost = p.purge + p.tower + p.start; p.colors = p.slots.filter(s => ctx.map[s - 1] === 1).length;
  }
  return { plates, tower, used: sum(plates, p => p.used), purge: sum(plates, p => p.purge), start: sum(plates, p => p.start), towers: sum(plates, p => p.tower), lost: sum(plates, p => p.lost), minutes: sum(plates, p => p.minutes) };
}

// One object behind the other, low ones in front. Bambu Studio refuses to print object by object when they stand closer than
// the print head is wide, unless every one of them is lower than the nozzle is long. Starts a new plate when the bed is full
// or the AMS runs out of slots.
function rows(list, reach, map, { clear: [radius, nozzle] = [75, 4], exclude }) {
  const spools = l => uniq(l.flatMap(o => o.slots)).filter(s => map[s - 1] === 1).length;
  const lay = l => {
    const line = [...l].sort((a, b) => a.t - b.t), { x1, y1 } = reach(l), beside = CORNER[0] + line[0].w / 2, y0 = exclude?.length && beside + line[0].w / 2 > x1 ? CORNER[1] : 8;
    const room = (y1 - y0 - sum(l, o => o.h)) / Math.max(1, l.length - 1), need = l.length < 2 ? 0 : l.some(o => o.t > nozzle) ? radius + 0.5 : 10; if (room < need) return null;
    const gap = l.length < 2 ? 0 : Math.min(room, radius + 8), at = new Map(); let y = y0 + (room - gap) * (l.length - 1) / 2;
    for (const o of line) { const a = reach([o]), mid = (a.x0 + a.x1) / 2; at.set(o, { x: exclude?.length && y < CORNER[1] ? Math.max(mid, beside) : mid, y: y + o.h / 2 }); y += o.h + gap; }
    return l.map(o => ({ ...o, ...at.get(o) }));
  };
  const plates = []; for (const o of list) { const all = [...(plates.at(-1) || []), o]; if (all.length > 1 && spools(all) <= 4 && lay(all)) plates.at(-1).push(o); else plates.push([o]); }
  return plates.map(l => lay(l) || l.map(o => { const a = reach([o]); return { ...o, x: (a.x0 + a.x1) / 2, y: (a.y0 + a.y1) / 2 }; }));
}

// Too many units to try every order: start with each one in turn and go on with whatever needs the fewest new spools.
function chains(units, slots) {
  const from = u => slots[u.parts.at(-1).slot - 1].hex, to = u => slots[u.parts[0].slot - 1].hex;
  return units.map(u => { const out = [u], left = units.filter(x => x !== u); while (left.length) { const have = new Set(out.slice(-3).flatMap(o => o.slots)), cost = x => x.slots.filter(s => !have.has(s)).length * 1000 + purge(from(out.at(-1)), to(x)); left.sort((a, b) => cost(a) - cost(b)); out.push(left.shift()); } return out; });
}

// Where each spool goes. spots = what is loaded now: four AMS slots, then the outside spool. '' = not known.
function place(slots, map, spots) {
  const at = slots.map(() => -1), taken = new Set(), take = (i, s) => { at[i] = s; taken.add(s); }, need = new Set(slots.map(s => s.id));
  slots.forEach((s, i) => { if (map[i] === 2) take(i, 4); else { const k = spots.findIndex((c, j) => j < 4 && c === s.id && !taken.has(j)); if (k >= 0) take(i, k); } });
  slots.forEach((s, i) => { if (at[i] < 0) { const free = [0, 1, 2, 3].filter(j => !taken.has(j)), k = free.find(j => !spots[j]) ?? free.find(j => !need.has(spots[j])) ?? free[0]; if (k !== undefined) take(i, k); } });
  return slots.map((s, i) => ({ spot: at[i], have: at[i] >= 0 && spots[at[i]] === s.id }));
}

// tags: [{ design, built }]. goal: 'waste', 'time' or 'plates'. outside = the second nozzle has its own spool.
// apart = every group on a plate of its own, for slicers that get plain STL files.
export function makePlan(tags, printer, { ams = true, goal = 'waste', spots = [], outside = true, apart = false } = {}) {
  const slots = []; // distinct filaments, in order of use
  const slot = id => { let i = slots.findIndex(s => s.id === id); if (i < 0) { slots.push(filament(id)); i = slots.length - 1; } return i + 1; };
  const frames = [], names = [], whole = [], test = tags.some(t => t.test);
  const color = (d, c) => (c === 'accent' ? d.accent || d.text : d[c]), label = (t, what) => `${(t.built.name || 'Tag').slice(0, 24)} ${what}`;
  for (const t of tags) {
    const d = t.design, flush = d.letters === 'inlay' && d.build === 'clip', by = r => t.built.parts.filter(p => p.role === r);
    const toObj = (kind, parts, name, flip) => {
      const s = settle(parts, flip); kind = test ? 'tests' : kind;
      const list = s.parts.map(p => { const b = bounds([p]); return { name: p.id, pos: p.pos, tri: p.tri, vol: p.vol, slot: slot(color(d, test ? 'base' : p.color)), lo: Math.round(b[2] / L), hi: Math.round(b[5] / L) }; }); // the fit test needs one color only
      return { kind, name, w: s.w, h: s.h, t: s.t, parts: list, slots: uniq(list.map(p => p.slot)) };
    };
    if (by('base').length) frames.push(toObj('frames', by('base'), label(t, 'frame')));
    if (by('backer').length) frames.push(toObj('frames', by('backer'), test ? 'Magnet test' : label(t, 'backer')));
    if (by('face').length) names.push({ ...toObj('names', by('face'), label(t, 'face'), flush), flush });
    if (test) for (const f of ['snug', 'normal', 'loose']) frames.push(toObj('frames', by('face ' + f), 'Face ' + f));
    if (by('tag').length) whole.push({ ...toObj('tags', by('tag'), label(t, 'tag')), pause: t.built.pauseAt, tiers: [t.built.z.floor, t.built.z.plateTop] });
  }
  const lab = o => slots[o.parts[0].slot - 1].label, sig = o => (test ? '' : o.parts.map(p => (o.slots.length > 1 ? p.slot + '@' + p.lo : p.slot)).join());
  const groups = [ // faces share a plate only when they use the same colors at the same heights
    ...byKey(frames, sig).map(objs => ({ objs, kind: 'frames', name: test ? 'Fit test' : `Frames ${lab(objs[0])}` })),
    ...byKey(names, o => sig(o) + (o.flush ? 'f' : '')).map(objs => ({ objs, kind: 'names', name: `Names ${lab(objs[0])}`, solo: objs[0].flush })),
    ...byKey(whole, o => [sig(o), o.pause, o.tiers].join('|')).map(objs => ({ objs, kind: 'tags', name: 'Tags', solo: true })),
  ];
  for (const same of byKey(groups, g => g.name)) if (same.length > 1) same.forEach((g, i) => { g.name += ' ' + String.fromCharCode(65 + i); }); // Names Orange A, Names Orange B
  const dual = !!printer.dual && ams, one = tags.length === 1, swaps = groups.some(g => stack(g.objs).some(l => l.size > 1)); // swaps = two colors in one layer, so a tower is needed whatever the order
  const reach = (list, map, tower) => bedArea(printer, uniq(list.flatMap(o => o.slots.map(s => map[s - 1]))), tower && uniq(list.flatMap(o => o.slots)).length > 1);
  const alone = (g, map) => { const all = pack(g.objs, reach(g.objs, map, swaps)); return all.map((items, i) => ({ name: all.length > 1 ? `${g.name} ${i + 1}` : g.name, kind: g.kind, items })); };

  function* layouts(map) { // every sensible way to print this
    const apiece = groups.map(g => alone(g, map));
    if (ams || groups.length > 5) yield ['plates', apiece.flat()]; else for (const o of orders(apiece)) yield ['plates', o.flat().map(p => ({ ...p }))]; // by hand the order of the plates matters too
    if (!ams || test || apart) return;
    if (!swaps) {
      const rest = groups.flatMap((g, i) => (g.solo ? apiece[i] : [])), open = groups.map((g, i) => [g, i]).filter(([g]) => !g.solo), grouped = open.flatMap(([, i]) => apiece[i].map(p => ({ ...(p.items.length > 1 ? merge(p.items, p.name) : p.items[0]), plate: p })));
      // One small tag prints part by part. The frame and backer of a big one become one part, which saves the room the print head needs between them.
      for (const units of one ? [open.flatMap(([g]) => g.objs), grouped] : [grouped]) if (units.length > 1) for (const o of units.length > 5 ? chains(units, slots) : orders(units)) yield ['job', [...rows(o, l => reach(l, map), map, printer).map(items => (items.length > 1 ? { name: one ? names[0].name.replace(/ face$/, '') : items.length === units.length && !rest.length ? `${tags.length} tags` : items.map(q => q.name).join(', '), kind: 'job', byObject: true, items } : items[0].plate || { name: items[0].name, kind: items[0].kind, items })), ...rest].map(p => ({ ...p }))];
    }
    if (!whole.length && groups.length > 1) { const all = groups.flatMap(g => g.objs), full = pack(all, reach(all, map, true)); yield ['mixed', full.map((items, i) => ({ name: full.length > 1 ? `Plate ${i + 1}` : 'Everything', kind: 'mixed', items }))]; }
  }

  const told = spots.some(Boolean), all = [];
  for (let right = 0; right <= (dual && outside ? slots.length : 0); right++) {
    const map = slots.map((_, i) => (i + 1 === right ? 2 : 1)), where = ams ? place(slots, map, spots) : null, moves = told && ams ? where.filter(w => !w.have).length : 0;
    for (const [way, plates] of layouts(map)) { const p = { way, map, where, moves, ...tally(plates, { slots, map, printer, ams }) }; p.over = Math.max(0, ...p.plates.map(q => q.colors - 4)); all.push(p); }
  }
  // What the printer can do comes first, then the spools as they sit now, then the goal.
  const best = (g, free) => all.reduce((a, b) => { const v = p => p.over * 1e7 + (free ? 0 : p.moves * 1e5) + GOALS[g](p); return v(b) < v(a) - 1e-9 ? b : a; });
  const win = best(goal), free = best(goal, true), brief = p => ({ lost: p.lost, minutes: p.minutes, plates: p.plates.length });
  const plan = { ...win, slots, printer, ams, dual, goal, told, oneByOne: win.plates.every(p => p.byObject), others: Object.fromEntries(Object.keys(GOALS).map(g => [g, brief(best(g))])), move: free.map.join() !== win.map.join() ? { right: free.map.indexOf(2) + 1, saves: win.lost - free.lost } : null };
  if (!ams) for (const p of plan.plates) if (!p.shared) byHand(p, slots);
  for (const p of plan.plates) { p.needsAms = !ams && p.shared; p.pauses = [...(p.pauses || []), ...(p.items[0].pause ? [{ z: +(p.items[0].pause + L).toFixed(2), why: 'magnets' }] : [])].sort((a, b) => a.z - b.z); }
  return plan;
}

// No AMS: slice the plate as one filament and pause where the next color starts.
function byHand(p, slots) {
  p.pauses = p.steps.slice(1).map(s => ({ z: +(s.z + L).toFixed(2), why: 'color', color: slots[s.slot - 1].label }));
  p.items = p.items.map(o => ({ ...o, parts: o.parts.map(q => ({ ...q, tint: q.slot, slot: p.slots[0] })) }));
}
