// The print side of the page: the running score, the spools, the order of printing and the ideas that waste less.
// Everything here turns numbers from the planner into words and markup. Nothing here changes the design.
import { FILAMENTS, filament, clean } from '../engine/catalog.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));
export const mins = m => (m < 60 ? `${Math.max(5, Math.round(m))} min` : `${Math.floor(Math.round(m / 5) * 5 / 60)} h ${Math.round(m / 5) * 5 % 60} min`);
export const spool = (f, attr, isOn) => `<button type="button" class="sw ${f.kind}" style="--c:${f.hex}" ${attr} aria-pressed="${isOn}" aria-label="${esc(f.label)}, ${f.line}" title="${esc(f.label)}, ${f.line}"></button>`;
const gap = m => (m < 60 ? `${m} min` : mins(m)), one = v => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1)), sum = (a, f) => a.reduce((t, x) => t + f(x), 0);

// Rounds a column to tenths so that it still adds up to its own rounded total.
function foot(values) {
  const goal = Math.round(sum(values, v => v) * 10), low = values.map(v => Math.floor(v * 10 + 1e-6)), left = goal - sum(low, v => v);
  const order = values.map((v, i) => [v * 10 - low[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).map(q => q[1]); return low.map((v, i) => (v + order.includes(i)) / 10);
}
export const totals = p => { const used = Math.round(p.used * 10) / 10, gone = Math.round(p.lost * 10) / 10; return { used, gone, all: used + gone, share: Math.round(p.used / (p.used + p.lost) * 100) }; };
const colorsOf = p => { const m = new Map(); for (const q of p.plates) for (const s of q.steps) m.set(s.slot, (m.get(s.slot) || 0) + s.grams); return [...m]; };

// ---------- the running score ----------
export function score(p, note) {
  const t = totals(p);
  return `<span class="sum"><b data-num="${t.all.toFixed(1)}">${t.all.toFixed(1)}</b> g <small>${esc(note)}</small></span>
  <span class="meter">${colorsOf(p).map(([s, g]) => `<i style="--c:${p.slots[s - 1].hex};flex-grow:${g.toFixed(2)}"></i>`).join('')}<i class="gone" style="flex-grow:${Math.max(p.lost, 0.01).toFixed(2)}"></i></span>
  <span class="legs"><span><b data-num="${t.used.toFixed(1)}">${t.used.toFixed(1)}</b> g in the tag${p.checks.length > 1 ? 's' : ''}</span><span><b data-num="${t.gone.toFixed(1)}">${t.gone.toFixed(1)}</b> g purged</span></span>`;
}
export const line = p => { const t = totals(p); return `<p class="line"><b>${t.all.toFixed(1)} g</b> of plastic: ${t.used.toFixed(1)} g in the tag${p.checks.length > 1 ? 's' : ''}, ${t.gone.toFixed(1)} g purged</p>`; };

// ---------- the spools in the printer ----------
const SPOTS = ['A1', 'A2', 'A3', 'A4', 'Outside'];
export function rack(P, shop, plan, open) {
  const dual = P.dual && shop.outside, many = !plan || plan.over > 0 || plan.where?.some(w => w.spot < 0), told = shop.spots.some(Boolean);
  const cell = k => {
    const has = shop.spots[k] && filament(shop.spots[k]), i = many ? -1 : plan.where.findIndex(w => w.spot === k), want = i >= 0 ? plan.slots[i] : null, ready = has && want && has.id === want.id;
    const state = ready ? 'ready' : want ? 'put' : has ? 'idle' : 'free', f = want || has, text = ready ? esc(f.label) : want ? `Load ${esc(f.label)}` : has ? `${esc(f.label)}<br>not used` : told ? 'Free' : 'Empty';
    return `<button type="button" class="spot ${state}" data-act="spot" data-i="${k}" aria-expanded="${open === k}" aria-label="${SPOTS[k]}: ${text.replace('<br>', ', ')}. Change it"><b>${SPOTS[k]}</b><i class="disc ${f?.kind || ''}" style="--c:${f?.hex || 'transparent'}"></i><span>${text}</span></button>`;
  };
  const nozzle = n => (P.dual ? `<em>${n} nozzle</em>` : '');
  return `<div class="rack ${dual ? 'dual' : ''}"><div class="bay" role="group" aria-label="AMS">${[0, 1, 2, 3].map(cell).join('')}${nozzle('Left')}</div>${dual ? `<div class="bay" role="group" aria-label="Outside spool">${cell(4)}${nozzle('Right')}</div>` : ''}</div>
  ${open !== null ? `<div class="picker"><p><b>What is in ${open === 4 ? 'the outside holder' : SPOTS[open]}?</b> <button type="button" class="link" data-act="load" data-id="">${shop.spots[open] ? 'Clear it' : 'Empty, or not sure'}</button></p><div class="spools">${FILAMENTS.map(f => spool(f, `data-act="load" data-id="${f.id}"`, shop.spots[open] === f.id)).join('')}</div></div>` : ''}
  <p class="hint">${many && plan ? `This print needs ${plan.slots.length} colors. Each plate below lists the ones to load before it starts.` : told ? (plan?.moves ? 'The plan works around the spools you have in. Load the ones marked Load.' : 'Everything this print needs is already in. The plan works around it.') : 'A suggested place for every color. Tap a spool to say what is really in it, and the plan works around that.'}</p>
  ${P.dual ? `<label class="check"><input type="checkbox" data-flag="outside" ${shop.outside ? 'checked' : ''}><span>I can feed one color from an outside spool</span></label>` : '<p class="hint">On this printer an outside spool cannot be mixed with the AMS in one print, so every color goes in the AMS.</p>'}`;
}

// ---------- what matters most ----------
export const GOALS = [['waste', 'Least waste'], ['time', 'Fastest'], ['plates', 'Fewest plates']];
export function tradeoff(p) {
  const now = p.others[p.goal], step = (o, k, f) => Math.round(o[k] * f) - Math.round(now[k] * f);
  const rest = GOALS.map(([id, label]) => {
    const o = p.others[id], g = step(o, 'lost', 10), m = step(o, 'minutes', 1), bits = []; if (id === p.goal) return '';
    if (g) bits.push(`${(Math.abs(g) / 10).toFixed(1)} g ${g > 0 ? 'more' : 'less'} waste`); if (m) bits.push(`${gap(Math.abs(m))} ${m > 0 ? 'longer' : 'quicker'}`); if (o.plates !== now.plates) bits.push(`${o.plates} plate${o.plates > 1 ? 's' : ''}`);
    return bits.length ? `<b>${label}</b>: ${list(bits)}.${g > 0 && g < 5 && m <= -10 ? ' That much plastic costs less than a cent.' : ''}` : '';
  }).filter(Boolean);
  return rest.join(' ') || 'For this print all three give the same plan.';
}

// ---------- the order of printing ----------
const WORD = { base: 'frame', plate: 'face', edge: 'outline', letters: 'letters', icon: 'icon', backer: 'backer' };
const what = (s, kind) => list(s.what.map(w => (kind === 'tags' && w === 'base' ? 'body' : WORD[w] || w)));
const plateSvg = (q, slots, bed) => `<svg viewBox="0 0 ${bed[0]} ${bed[1]}" aria-hidden="true">${q.items.flatMap(o => (o.tiles || [{ x: 0, y: 0, w: o.w, h: o.h }]).map(t => ({ ...t, x: o.x + t.x, y: o.y + t.y, slots: o.slots }))).map(o => { const c = o.slots.map(s => slots[s - 1].hex), y = bed[1] - o.y - o.h / 2; return `<rect x="${o.x - o.w / 2}" y="${y}" width="${o.w}" height="${o.h}" rx="5" fill="${c[0]}" stroke="#7d8890" stroke-width="1.5"/>${c.length > 1 ? `<rect x="${o.x - o.w * 0.36}" y="${y + o.h * 0.36}" width="${o.w * 0.72}" height="${o.h * 0.28}" rx="3" fill="${c.at(-1)}"/>` : ''}`; }).join('')}</svg>`;
function ledger(q, p) {
  const used = foot([...q.steps.map(s => s.grams)]), gone = foot([q.start, ...(q.tower ? [q.tower] : []), ...q.steps.map(s => s.purge)]), off = q.tower ? 2 : 1, cell = v => `<td>${v ? v.toFixed(1) : ''}</td>`;
  const row = (dot, title, sub, a, b, cls = '') => `<tr class="${cls}"><th scope="row"><div>${dot}<span>${title}${sub ? `<small>${sub}</small>` : ''}</span></div></th>${cell(a)}${cell(b)}</tr>`;
  return `<table class="ledger"><thead><tr><th scope="col">In this order</th><th scope="col">In the tag${p.checks.length > 1 ? 's' : ''}</th><th scope="col">Purged</th></tr></thead><tbody>
  ${row('<i class="gone"></i>', 'Start-up', 'the nozzle primes itself', 0, gone[0])}
  ${q.steps.map((s, i) => row(`<i style="--c:${p.slots[s.slot - 1].hex}"></i>`, esc(p.slots[s.slot - 1].label), `${what(s, q.kind)}${p.dual ? `, ${s.nozzle === 2 ? 'right' : 'left'} nozzle` : ''}`, used[i], gone[i + off])).join('')}
  ${q.tower ? row('<i class="gone"></i>', 'Prime tower', 'colors change inside a layer', 0, gone[1]) : ''}</tbody>
  <tfoot>${row('', 'Total, grams', '', sum(used, v => v), sum(gone, v => v))}</tfoot></table>`;
}
const track = (q, p) => `<div class="track" aria-hidden="true"><i class="gone" style="flex-grow:${q.start}"></i>${q.steps.map(s => `${s.purge > 0.01 ? `<i class="gone" style="flex-grow:${s.purge.toFixed(2)}"></i>` : ''}<i style="--c:${p.slots[s.slot - 1].hex};flex-grow:${Math.max(0.1, s.grams).toFixed(2)}"></i>`).join('')}</div>`;
export function plan(p, P, names, stl) {
  const t = totals(p), bad = p.checks.map((c, i) => [c[0], i]).filter(c => c[0]), swaps = p.ams ? 0 : p.plates.filter((q, i) => i && q.steps[0].slot !== p.plates[i - 1].steps.at(-1).slot).length, changes = sum(p.plates, q => q.changes) + swaps, solo = p.plates.length === 1;
  return `${bad.length && p.checks.length > 1 ? `<p class="care"><strong>${bad.length} tag${bad.length > 1 ? 's need' : ' needs'} a look before printing.</strong> ${bad.slice(0, 4).map(([, i]) => `<button type="button" class="link" data-act="visit" data-i="${i}">${esc(names[i] || 'Blank tag')}</button>`).join(', ')}</p>` : ''}
  ${p.plates.some(q => q.needsAms) && !stl ? '<p class="care"><strong>This design needs an AMS.</strong> To change colors by hand, pick Clean or Chiseled letters and keep the icon the same color as the letters.</p>' : ''}
  ${p.over > 0 ? `<p class="care"><strong>${p.over + 4} colors at once is more than one AMS holds.</strong> Use fewer colors, or connect a second AMS.</p>` : ''}
  <div class="totals"><div><b>${t.all.toFixed(1)} g</b><span>plastic in all</span></div><div><b>${t.used.toFixed(1)} g</b><span>in the tag${p.checks.length > 1 ? 's' : ''}, ${t.share}%</span></div><div><b>${t.gone.toFixed(1)} g</b><span>purged, ${100 - t.share}%</span></div>
  <div><b>${mins(p.minutes)}</b><span>on the printer</span></div><div><b>$${((p.used + p.lost) * 0.02).toFixed(2)}</b><span>at $20 a kilo</span></div><div><b>${changes || 'No'}</b><span>${p.ams ? 'color change' : 'spool swap'}${changes === 1 ? '' : 's'}</span></div></div>
  <div class="plates">${p.plates.map((q, i) => { const lost = q.purge + q.tower + q.start, head = `<div class="plate">${plateSvg(q, p.slots, P.bed)}<div><h4>${solo ? '' : i + 1 + '. '}${esc(q.name)}</h4><p>${!solo ? `${mins(q.minutes)}, ${q.used.toFixed(1)} g and ${lost.toFixed(1)} g purged` : q.byObject ? 'One job. A part is finished before the next one starts.' : 'One plate, all parts side by side.'}</p>${track(q, p)}${solo && !q.pauses.length ? '' : `<p>${p.ams && !solo ? 'Colors: ' + list(q.slots.map(s => esc(p.slots[s - 1].label))) + '. ' : p.ams ? '' : `Start with ${esc(p.slots[q.steps[0].slot - 1].label)}. `}${q.pauses.length ? 'It pauses for you to ' + q.pauses.map(z => (z.why === 'magnets' ? 'press in the magnets' : 'load ' + esc(z.color))).join(', then ') + '.' : ''}</p>`}</div></div>`; return solo ? head + ledger(q, p) : `<details><summary>${head}</summary>${ledger(q, p)}</details>`; }).join('')}</div>
  <p class="hint">${stl ? 'The purge is what a Bambu printer would use. Yours may differ.' : `Estimates: the weight is usually within 5%, the time within 10%. Bambu Studio will show about ${(p.ams ? p.used + p.lost - p.start : p.used).toFixed(1)} g, because it leaves out the start-up${p.ams || !changes ? '' : ' and what you push out at a spool swap'}.`}</p>`;
}

// ---------- ideas that waste less ----------
// Every idea is a change to the look. The page plans the print again with each one and shows those that really save something.
const two = d => d.letters === 'outline' || d.letters === 'block', names = { base: 'frame', plate: 'face', edge: 'outline', text: 'letters' };
export function ideas(look, group) {
  const d = clean(look), out = [], add = (id, family, text, patch) => out.push({ id, family, text, patch }), near = (k, from) => { for (const f of from) if (d[f] !== d[k]) add(`${k}-${d[f]}`, k, `Make the ${names[k]} ${filament(d[f]).label}, like the ${names[f]}`, { [k]: d[f] }); };
  if (group) add('same', 'same', 'Give everyone the same look', null);
  if (d.accent && d.accent !== d.text && d.iconPos !== 'none') add('icon', 'icon', 'Print the icon in the color of the letters', { accent: '' });
  if (d.ink && d.surface !== 'none') add('mold', 'mold', 'Mold the pattern in, instead of printing it in a second color', { ink: false });
  if (two(d) || d.letters === 'inlay') add('flat', 'flat', `Use Clean letters${two(d) ? ', without an outline' : ''}`, { letters: 'flat' });
  if (two(d)) near('edge', ['base', 'plate']); near('base', ['plate', ...(two(d) ? ['edge'] : []), 'text']);
  return out;
}
export function tips(found, p, shop, count) {
  const row = (text, save, act) => `<li><p>${text}</p>${save ? `<b>&minus;${one(save)} g</b>` : ''}${act}</li>`, rows = [];
  if (p.move) { const f = p.move.right ? p.slots[p.move.right - 1] : null, was = shop.spots[4]; if (p.move.saves >= 0.1) rows.push(row(f ? `Put ${esc(f.label)} on the outside spool${was && p.slots.some(s => s.id === was) ? `, and ${esc(filament(was).label)} in the AMS` : ''}` : 'Feed every color from the AMS', p.move.saves, '<button type="button" class="plain" data-act="swap">Plan it</button>')); }
  for (const i of found || []) rows.push(row(esc(i.text), i.saves, `<button type="button" class="plain" data-act="idea" data-id="${esc(i.id)}">Do it</button>`));
  if (count === 1 && p.way === 'job' && p.purge > 0.05) rows.push(row(`Print a few tags at once: one job purges the same ${one(p.lost)} g for all of them together`, 0, '<button type="button" class="plain" data-act="crew">Add names</button>'));
  return `<h3>Waste less</h3>${rows.length ? `<ul class="tips">${rows.join('')}</ul>` : found ? '<p class="hint">This is about as lean as this design gets.</p>' : ''}${found ? '' : '<p class="wait">Trying other options</p>'}`;
}
