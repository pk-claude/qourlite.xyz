import { SIZES, LIMITS, BEFORE, SHAPES, FRAMES, LETTERS, SURFACES, TRIMS, LAYOUTS, FONTS, FILAMENTS, COLLECTIONS, THEMES, STYLE, MOUNTS, MAGNETS, DEFAULT, filament, clean, hold } from '../engine/catalog.js';
import { createStage } from './stage.js';
import { createShots } from './view.js';
import { COMPARE } from './things.js';
import { backOf, magnetOf, builds } from './sketch.js';
import { esc, list, spool, GOALS, score, line, rack, tradeoff, plan as planHtml, ideas, tips, totals } from './print.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const pretty = id => id.replace('x', ' x ') + ' mm';
const phone = () => innerWidth <= 860, still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- the model engine, in the background: one worker for the big preview, one for the small pictures ----------
function engine(onError) {
  const w = new Worker(new URL('../engine/worker.js', import.meta.url), { type: 'module' }), waiting = new Map(); let calls = 0;
  w.onmessage = ({ data }) => { const q = waiting.get(data.id); waiting.delete(data.id); if (data.error) q.no(new Error(data.error)); else q.yes(data.result); };
  w.onerror = onError; return (op, a) => new Promise((yes, no) => { const id = ++calls; waiting.set(id, { yes, no }); w.postMessage({ id, op, ...a }); });
}
const ask = engine(() => toast('The model builder could not start. Reload the page, or try a newer browser.')), sketch = engine(() => {});

// ---------- what the person has chosen ----------
const PERSON = ['name', 'team', 'num'], LOOK = Object.keys(DEFAULT).filter(k => !PERSON.includes(k) && k !== 'v');
const diff = o => Object.fromEntries(LOOK.filter(k => o[k] !== undefined && o[k] !== DEFAULT[k]).map(k => [k, o[k]]));
const fresh = () => ({ people: [{ name: DEFAULT.name, team: DEFAULT.team, num: '' }], look: Object.fromEntries(LOOK.map(k => [k, DEFAULT[k]])) });
let doc = fresh(), old76 = false, on = 0, tab = 'looks', drawer = '', view = 'front', built = null, shown = null, plan = null;
const page = { looks: 'orange', size: phone() ? 'card' : 'all', shape: 'shape', surface: 'Metal and tech', letters: 'style', icon: 'Crew', color: 'sets', magnets: 'mount' }, big = { looks: true };
let shop = { printer: '', ams: true, outside: true, spots: ['', '', '', '', ''], goal: 'waste', who: 'me', petg: false, have: [], mine: false };
const keepShop = () => store.set('shop', JSON.stringify(shop));
// own = what is different about one person: a whole look of their own, or only the change that made a long name fit.
const design = (i = on, from = doc) => clean({ ...from.look, ...from.people[i], ...(from.people[i].own || {}) });
const styleOf = () => doc.people[on].own || doc.look; // where a change of look is stored
const whole = o => LOOK.every(k => o[k] !== undefined), worn = () => ({ ...doc.look, ...doc.people[on].own }), apart = () => doc.people.filter(p => p.own && whole(p.own)).length;

const pack = d => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ v: 3, p: d.people.map(p => [p.name, p.team, p.num, ...(!p.own ? [] : whole(p.own) ? [diff(p.own)] : [p.own, 1])]), l: diff(d.look) })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unpack(code) {
  const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  if (!j.v) { // made before sizes could be typed in: keep the size it had
    const up = o => { const { size, ...rest } = o, b = BEFORE[size]; return b ? { ...rest, w: b[0], h: b[1] } : rest; }; j.l = up({ size: 'm', ...j.l }); for (const p of j.p) if (p[3]) p[3] = up(p[4] ? p[3] : { size: 'm', ...p[3] });
  }
  const style = o => { const c = clean({ ...DEFAULT, ...o }); return Object.fromEntries(LOOK.map(k => [k, c[k]])); };
  const look = style(j.l), part = o => { const c = clean({ ...look, ...o }); return Object.fromEntries(LOOK.filter(k => o[k] !== undefined).map(k => [k, c[k]])); };
  const people = (Array.isArray(j.p) ? j.p : []).slice(0, 60).filter(Array.isArray).map(([name, team, num, own, some]) => { const c = clean({ name, team: team ?? '', num: num ?? '' }); return { name: typeof name === 'string' ? c.name : '', team: c.team, num: c.num, ...(own ? { own: some ? part(own) : style(own) } : {}) }; });
  if (!people.length) throw new Error('empty');
  return { people, look, before: !j.v };
}
const shareUrl = () => location.origin + location.pathname + '#d=' + pack(doc);
const store = { get(k) { try { return localStorage.getItem('crewtag.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('crewtag.' + k, v); } catch { /* private window */ } } };

let printers = [], icons = [], find = '';
const STL = { id: 'stl', label: 'Another brand (STL files)', bed: [220, 220], dual: false };
const printer = () => printers.find(p => p.id === shop.printer) || (shop.printer === 'stl' ? STL : null);
const usual = () => printer() || printers.find(p => p.id === 'p1s'); // the score needs a printer before one is chosen
const opts = P => (P === STL ? { apart: true } : { ams: shop.ams, goal: shop.goal, outside: shop.outside, spots: shop.spots.map((s, i) => (i < 4 || P.dual && shop.outside ? s : '')) });

// ---------- live preview ----------
const stage = createStage($('#view'), $('#calls'), $('#sizes'));
const COLORS = ['base', 'plate', 'edge', 'text', 'accent'], SNAP = ['shape', 'frame', 'layout', 'build'], BACK = ['mount', 'magnet', 'md', 'mt', 'count', 'backer', 'fit'];
// Which move shows this change best.
function move(a, b) {
  const k = Object.keys(b).filter(q => a[q] !== b[q] && q !== 'theme'), only = list => k.every(q => list.includes(q));
  if (!k.length) return 'none'; if (only(['w', 'h'])) return 'grow'; if (only([...PERSON, 'upper'])) return 'rise'; if (only(COLORS)) return 'tint'; if (only(BACK)) return 'load';
  return k.filter(q => STYLE.includes(q)).length > 4 ? 'flip' : k.some(q => SNAP.includes(q)) ? 'snap' : 'wipe';
}
let busy = false, dirty = false;
async function preview() {
  if (busy) { dirty = true; return; }
  busy = true;
  try {
    do { dirty = false; const d = design(), b = await ask('build', { d }); if (!dirty) { stage.show(b, d, shown ? move(shown, d) : 'none'); built = b; shown = d; report(); replan(); if (tab === 'color' && !drawer) sync(); } } while (dirty);
  } catch (e) { console.error(e); toast('That design could not be built. Try another shape or font.'); }
  busy = false;
}
const light = id => { const h = filament(id).hex; return [1, 3, 5].reduce((a, i, k) => a + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k], 0); };
const two = d => d.letters === 'outline' || d.letters === 'block';
function clash(d) { // letters nobody could read
  if (two(d) ? d.edge === d.text && d.text !== d.plate : false) return { level: 'warn', code: 'twin', text: 'The outline and the letters are the same color, so the name runs together.' };
  if (d.text === d.plate && !(two(d) && d.edge !== d.plate)) return { level: 'warn', code: 'same', text: 'The letters and the face are the same color.' };
  return null;
}
function report() {
  const d = design(), s = built.size, c = built.checks.find(x => x.level === 'stop') || clash(d) || built.checks[0];
  $('#size').innerHTML = `<button type="button" data-tab="size" title="Change the size"><b>${Math.round(s.w)} x ${Math.round(s.h)} mm</b></button> ${inches(s.w)} x ${inches(s.h)} in, ${s.t.toFixed(1)} mm thick${d.mount === 'bar' ? ' plus the bar' : ''}`; sizer();
  $('#notes').innerHTML = c ? `<div class="note ${c.level}"><span>${esc(c.text)}</span>${FIXES[c.code] ? `<button type="button" data-act="fix" data-code="${c.code}">Fix it</button>` : ''}</div>` : old76 ? `<div class="note news"><span>New tags are larger now: ${DEFAULT.w} x ${DEFAULT.h} mm. This one is ${d.w} x ${d.h} mm.</span><button type="button" data-act="larger">Make it larger</button><button type="button" class="quiet" data-act="keep">Keep it</button></div>` : '';
}
const contrast = d => (light(d.plate) > 140 ? 'black' : 'white');
const grown = d => { const k = Math.min(1.25, LIMITS.w[1] / d.w, LIMITS.h[1] / d.h); return { w: Math.round(d.w * k), h: Math.round(d.h * k) }; };
const FIXES = {
  small: d => [{ font: 'oswald' }, grown(d), { iconPos: 'none' }, { ...grown(d), font: 'oswald' }, { ...grown(d), font: 'oswald', iconPos: 'none' }],
  thin: d => [{ letters: 'flat' }, { font: 'archivo' }, grown(d), { ...grown(d), font: 'archivo' }, { ...grown(d), font: 'archivo', iconPos: 'none' }],
  glyph: () => [{ font: 'montserrat' }, { font: 'archivo' }, { font: 'rubik' }], team: d => [grown(d), { ...grown(d), iconPos: 'none' }, { ...grown(d), layout: 'banner' }], digits: d => [grown(d)],
  magnet: d => [{ magnet: '10x2' }, { magnet: '8x3' }, grown(d)], three: () => [{ count: 2 }], bar: d => [{ w: Math.max(76, d.w), h: Math.max(32, d.h), shape: 'smooth' }],
  twin: d => [{ edge: contrast({ plate: d.text }) }], same: d => [{ text: contrast(d) }],
};
const SAY = { font: v => FONTS.find(f => f.id === v).label + ' font', w: (v, f) => `a larger tag, ${v} x ${f.h} mm`, iconPos: () => 'no icon', letters: v => LETTERS.find(l => l.id === v).label + ' letters', layout: () => 'a banner for the second line', magnet: v => pretty(v) + ' magnets', count: v => v + ' magnets', shape: () => 'a smooth outline', edge: v => filament(v).label + ' outline', text: v => filament(v).label + ' letters' };
async function fix(code) {
  const d = design(), all = (x, b) => [clash(x), ...b.checks].filter(Boolean), now = all(d, built).length, p = doc.people[on], n = doc.people.length;
  const lone = n > 1 && !p.own && ['small', 'thin', 'glyph', 'team', 'digits'].includes(code) && plan.checks.filter(c => c.some(x => x.code === code)).length <= n / 2; // one long name should not restyle the crew
  for (const f of FIXES[code](d)) {
    const x = clean({ ...d, ...f }), b = await ask('build', { d: x }), left = all(x, b);
    if (!left.some(c => c.code === code) && left.length < now) { change(() => { if (lone) p.own = {}; Object.assign(styleOf(), f); }); if (drawer) drawDrawer(); return toast(`Fixed${lone ? ` for ${d.name} only` : ''}: ${list(Object.keys(f).filter(k => f[k] !== d[k] && SAY[k]).map(k => SAY[k](f[k], f)))}.`); }
  }
  toast(code === 'team' ? 'Shorten the second line and it will print well.' : 'Try a shorter name, or a nickname.');
}

// ---------- changes, undo and redo ----------
const past = [], next = []; let lastKey = '', lastAt = 0;
function change(fn, key = '') { // key groups quick edits of one field into a single undo step
  const was = JSON.stringify({ doc, on }), now = Date.now(); if (!key || key !== lastKey || now - lastAt > 1500) { past.push(was); if (past.length > 100) past.shift(); } lastKey = key; lastAt = now; next.length = 0;
  fn(); after();
}
function after() {
  on = Math.min(on, doc.people.length - 1); old(true); const d = design(); styleOf().theme = THEMES.find(t => STYLE.every(k => t[k] === d[k]))?.id || '';
  history.replaceState(null, '', '#d=' + pack(doc)); store.set('last', pack(doc)); sync(); preview();
}
function travel(from, to) { if (!from.length) return; to.push(JSON.stringify({ doc, on })); ({ doc, on } = JSON.parse(from.pop())); lastKey = ''; after(); if (drawer) openDrawer(drawer); }
let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 5000); }

// ---------- small 3D pictures ----------
const shots = createShots(), eye = new IntersectionObserver(list => { for (const e of list) e.target.near = e.isIntersecting; pump(); }, { rootMargin: '80px' });
const LAY = Object.fromEntries(STYLE.map(k => [k, 1]));
function variant(kind, val) { // this tag with one thing changed
  const d = design(), o = { ...d, mount: 'flat', backer: false, build: 'clip', count: 2, magnet: '10x2', fit: 'normal' };
  if (kind === 'theme') { const t = THEMES.find(x => x.id === val); Object.assign(o, Object.fromEntries(Object.keys(LAY).map(k => [k, t[k]])), { theme: val }); }
  else if (kind === 'sets') { const t = THEMES.find(x => x.id === val); for (const k of COLORS) o[k] = t[k]; }
  else if (kind === 'size') { const s = SIZES.find(x => x.id === val); o.w = s.w; o.h = s.h; }
  else o[kind] = val;
  if (kind === 'iconPos' && !o.icon) o.icon = 'apron'; if (kind === 'layout' && val === 'banner' && !o.team) o.team = 'TEAM'; if (kind === 'layout' && val === 'panel' && o.iconPos === 'none') o.iconPos = 'left';
  return clean(o);
}
const CLOSE = { frame: { close: 0.42, spin: -0.42, tilt: 0.46, at: [0.62, 0.5] } }, widest = b => ({ close: SIZES.at(-1).w / b.size.w }), wait = ms => new Promise(r => setTimeout(r, ms));
let pumping = false;
async function pump() {
  if (pumping) return; pumping = true;
  for (;;) {
    const all = $$('canvas[data-shot]').filter(c => c.near), el = all.find(c => c.want !== c.done);
    if (!el) { if (await weigh(all)) continue; break; }
    const want = el.want, [kind, val] = el.dataset.shot.split(':'), d = JSON.parse(want);
    try { const b = await sketch('build', { d }); while (stage.busy()) await wait(60); if (!el.isConnected || el.want !== want) continue; shots.shot(b, d, el, kind === 'size' ? widest(b) : CLOSE[kind]); el.classList.add('on'); } catch (e) { console.error(kind, val, e); }
    el.done = want; await wait(0);
  }
  pumping = false;
}
async function weigh(all) { // once the pictures are done: what would each choice purge?
  const P = usual(); if (!P || shop.goal !== 'waste') return false; const o = opts(P), rule = JSON.stringify([P.id, o]), el = all.find(c => c.weighed !== c.want + rule && c.parentElement.querySelector('[data-shed]')); if (!el) return false;
  const key = el.want + rule; el.weighed = key; const d = JSON.parse(el.want);
  try { const { lost, moves } = await sketch('cost', { d, printer: P, opts: o }), t = el.parentElement?.querySelector('[data-shed]'); if (t) t.textContent = `${lost.toFixed(1)} g purged${moves ? `, load ${moves} spool${moves > 1 ? 's' : ''}` : ''}`; } catch (e) { console.error(e); }
  return true;
}
function freshen() { document.body.classList.toggle('easy', shop.goal !== 'waste'); for (const c of $$('canvas[data-shot]')) { c.want = JSON.stringify(variant(...c.dataset.shot.split(':'))); if (!c.watched) { c.watched = true; eye.observe(c); } } pump(); }

// A picture under the pointer comes alive and follows it.
let held = null;
async function pick(el) {
  if (still || held?.el === el || !el.done || el.done !== el.want) return; letGo(); const me = held = { el, want: el.want, at: { ...shots.REST }, to: { ...shots.REST } }, d = JSON.parse(el.done), look = CLOSE[el.dataset.shot.split(':')[0]];
  const b = await sketch('build', { d }); if (held !== me || el.want !== me.want) { if (held === me) held = null; return; } me.pose = shots.pose(b, d); const extra = look || (el.dataset.shot.startsWith('size') ? widest(b) : {}); if (look?.spin) { me.at = { ...me.at, ...look }; me.to = { ...me.at }; me.rest = me.at; }
  const turn = () => { const { at, to } = me; if (el.want !== me.want) { me.pose.free(); if (held === me) held = null; return; } at.spin += (to.spin - at.spin) * 0.16; at.tilt += (to.tilt - at.tilt) * 0.16; me.pose.draw(el, { ...extra, spin: at.spin, tilt: at.tilt }); if (me.over && Math.abs(at.spin - to.spin) + Math.abs(at.tilt - to.tilt) < 0.004) { me.pose.free(); return; } requestAnimationFrame(turn); };
  turn();
}
function letGo() { if (held) { held.over = true; held.to = { ...(held.rest || shots.REST) }; held = null; } }
document.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return; const card = e.target.closest?.('.card'), el = card?.querySelector('canvas.on'); if (!el) return letGo();
  if (held?.el !== el) pick(el); const b = card.getBoundingClientRect(); if (held?.el === el) held.to = { spin: ((e.clientX - b.left) / b.width - 0.5) * 1.5, tilt: ((e.clientY - b.top) / b.height - 0.5) * 0.9 + 0.08 };
});

// ---------- the deck ----------
const RAIL = [
  ['looks', 'Looks', '<path d="M3 6.5h8v5H3zM13 6.500h8v5h-8zM3 13.500h8v5H3z"/><path d="M13 13.500h8v5h-8z" fill="currentColor"/>'],
  ['size', 'Size', '<path d="M3.500 5h17M3.500 2.800v4.400M20.500 2.800v4.400M3.500 10.500h17v10h-17z"/><path d="M7.500 10.500v3.500M12 10.500v5M16.500 10.500v3.500" opacity=".6"/>'],
  ['shape', 'Shape', '<path d="M6.500 6h11L22 12l-4.500 6h-11L2 12z"/><path d="M8 9h8l2.200 3L16 15H8l-2.200-3z" opacity=".55"/>'],
  ['surface', 'Surface', '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M5 14l7-8M8.500 18 18 7M14.500 18l6-7"/>'],
  ['letters', 'Lettering', '<path d="M4 18 9.500 6h1L16 18M6 14h8M18 6v12M16 6h4M16 18h4"/>'],
  ['icon', 'Icon', '<path d="M13 3 5 13.500h6L10 21l8.500-11H12.500z"/>'],
  ['color', 'Color', '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2.600"/><path d="M12 3.500v5.900M12 14.600v5.900"/>'],
  ['magnets', 'Magnets', '<path d="M5 4v8a7 7 0 0 0 14 0V4h-4.500v8a2.500 2.500 0 0 1-5 0V4zM5 8.500h4.500M14.500 8.500H19"/>'],
  ['print', 'Print', '<path d="M7 9V4h10v5M9.500 9v3L12 14.500l2.500-2.500V9zM4 9h16M3 19.500h18M7 17h10"/>'],
].map(([id, label, path]) => [id, label, `<svg viewBox="0 0 24 24" aria-hidden="true">${path.replace(/(\d)00(?=\D)/g, '$1')}</svg>`]);
const press = (key, val, now, inner, cls = 'card') => `<button type="button" class="${cls}" data-set="${key}" data-val="${esc(val)}" aria-pressed="${String(now) === String(val)}">${inner}</button>`;
const seg = (key, now, list, cls = '') => `<div class="seg ${cls}" role="group">${list.map(([v, l]) => press(key, v, now, l, '')).join('')}</div>`;
const shed = '<small class="shed" data-shed>&nbsp;</small>'; // filled in with what this choice would purge
const shot = (kind, o, now, note = '', cost = false) => press(kind, o.id, now, `<canvas data-shot="${kind}:${o.id}" width="480" height="236"></canvas><span>${esc(o.label)}${note ? `<small>${esc(note)}</small>` : ''}${cost ? shed : ''}</span>`);
const strip = (inner, cls = '') => `<div class="cards ${cls}">${inner}<i class="reticle" aria-hidden="true"></i></div>`;
const words = (key, val, now, title, note, art = '') => press(key, val, now, `${art}<span>${title}<small>${note}</small></span>`, 'card text');
const divide = '<i class="divide" aria-hidden="true"></i><i class="reticle" data-nth="1" aria-hidden="true"></i>'; // two choices in one row, each with its own marker
const iconSvg = i => `<svg viewBox="-520 -520 1040 1040" aria-hidden="true"><path fill-rule="evenodd" d="${i.p.map(c => 'M' + c.map(([x, y]) => x + ' ' + -y).join('L') + 'Z').join('')}"/></svg>`;
const pullBar = h => `<span class="pull"><i aria-hidden="true">${[1, 2, 3, 4].map(n => `<b class="${n <= h.level ? 'on' : ''}"></b>`).join('')}</i>${h.text}</span>`;
const needs = t => [...new Set([t.base, t.plate, t.text, ...(two(t) || t.ink ? [t.edge] : []), ...(t.accent ? [t.accent] : [])])];
const SETS = THEMES.filter((t, i) => THEMES.findIndex(u => COLORS.every(k => u[k] === t[k])) === i);

const DECKS = {
  looks: d => {
    const mine = shop.mine && shop.have.length, all = THEMES.filter(t => (mine ? needs(t).every(c => shop.have.includes(c)) : t.group === page.looks));
    return { title: 'Looks', tabs: mine ? [] : COLLECTIONS.map(c => [c.id, c.label]), side: `<button type="button" class="plain" data-act="mine" aria-pressed="${!!mine}">Only my colors</button><button type="button" class="plain" data-act="surprise">Surprise me</button>`,
      body: all.length ? strip(all.map(t => `<button type="button" class="card" data-act="theme" data-id="${t.id}" aria-pressed="${d.theme === t.id}"><canvas data-shot="theme:${t.id}" width="480" height="236"></canvas><span>${esc(t.label)}${shed}</span></button>`).join('')) : `<div class="cards"><p class="empty">No look uses only the ${shop.have.length} color${shop.have.length > 1 ? 's' : ''} you ticked.<br><button type="button" class="link" data-act="spools">Change my colors</button></p></div>` };
  },
  size: d => ({ title: 'Size', label: 'Compare with', tabs: COMPARE.map(c => [c.id, c.label]),
    body: strip(`<div class="card info sizer">${[['w', 'Width'], ['h', 'Height']].map(([k, l]) => `<label>${l}</label><input type="range" data-dim="${k}" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" aria-label="${l}"><input class="in" type="number" inputmode="numeric" data-dim="${k}" min="${LIMITS[k][0]}" max="${LIMITS[k][1]}" aria-label="${l} in millimeters"><span class="unit">mm<small data-inch="${k}"></small></span>`).join('')}<label class="check"><input type="checkbox" data-check="lock" ${lock ? 'checked' : ''}><span>Keep proportions</span></label><p id="about"></p></div>` + '<i class="divide" aria-hidden="true"></i>' + SIZES.map(s => shot('size', s, SIZES.find(x => x.w === d.w && x.h === d.h)?.id, `${s.w} x ${s.h} mm`)).join(''), 'ruled') }),
  shape: d => ({ title: 'Shape', tabs: [['shape', 'Outline'], ['frame', 'Frame'], ['layout', 'Layout'], ['build', 'Build']],
    body: page.shape === 'build' ? strip(words('build', 'clip', d.build, 'Clip-in face', 'Frame and name print separately and snap together. Names can be swapped later.', builds(d, true)) + words('build', 'solid', d.build, 'One piece', `Nothing to put together.${d.mount === 'magnets' ? ' The printer pauses so you can drop the magnets in.' : ''}`, builds(d, false)))
      : page.shape === 'frame' ? strip(FRAMES.map(f => shot('frame', f, d.frame, f.note)).join('')) : strip((page.shape === 'layout' ? LAYOUTS : SHAPES).map(s => shot(page.shape, s, d[page.shape])).join('')) }),
  surface: d => ({ title: 'Surface', tabs: [...new Set(SURFACES.map(s => s.group))].map(g => [g, g]).concat([['trim', 'Edge detail']]), side: page.surface === 'trim' || d.surface === 'none' ? '' : seg('ink', d.ink, [[false, 'Molded in'], [true, 'Second color']]),
    body: strip(page.surface === 'trim' ? TRIMS.map(t => shot('trim', t, d.trim)).join('') : SURFACES.filter(s => s.group === page.surface || s.id === 'none').map(s => shot('surface', s, d.surface, '', d.ink)).join('')) }),
  letters: d => ({ title: 'Lettering', tabs: [['style', 'Style'], ...[...new Set(FONTS.map(f => f.group))].map(g => [g, g])], side: `<label class="check"><input type="checkbox" data-check="upper" ${d.upper ? 'checked' : ''}><span>Capital letters</span></label>`,
    body: strip(page.letters === 'style' ? LETTERS.map(l => shot('letters', l, d.letters, l.note, true)).join('') : FONTS.filter(f => f.group === page.letters).map(f => shot('font', f, d.font)).join('')) }),
  icon: d => {
    const q = find.trim().toLowerCase(), list = q ? icons.filter(i => (i.label + ' ' + i.group).toLowerCase().includes(q)) : icons.filter(i => i.group === page.icon), num = /^apron/.test(d.icon) && d.iconPos !== 'none';
    return { title: 'Icon', tabs: q ? [] : [...new Set(icons.map(i => i.group))].map(g => [g, g.split(' and ')[0]]).concat([['iconPos', 'Position']]), side: `${num ? `<input class="in find" data-in="num" maxlength="5" inputmode="numeric" placeholder="${phone() ? 'Number' : 'Number on apron'}" aria-label="Number on the apron, such as a store or bay" value="${esc(doc.people[on].num)}">` : ''}<input class="in find" id="find" type="search" placeholder="${phone() ? 'Search' : `Search ${icons.length} icons`}" aria-label="Search icons" value="${esc(find)}">`,
      body: !q && page.icon === 'iconPos' ? strip([['left', 'Left'], ['right', 'Right'], ['both', 'Both sides'], ['none', 'No icon']].map(([id, label]) => shot('iconPos', { id, label }, d.iconPos)).join('')) : list.length ? strip(list.map(i => `<button type="button" data-set="icon" data-val="${i.id}" aria-pressed="${d.icon === i.id && d.iconPos !== 'none'}" aria-label="${esc(i.label)}" title="${esc(i.label)}">${iconSvg(i)}</button>`).join(''), 'icons') : '<div class="cards"><p class="empty">No icon matches that word.</p></div>' };
  },
  color: d => {
    const has = k => !built || built.parts.some(p => p.color === k), names = { base: 'Frame', plate: 'Face', edge: 'Outline', text: 'Letters', accent: 'Icon' }, k = page.color, showIcon = d.iconPos !== 'none' && d.icon;
    const tabs = [['sets', 'Color sets'], ...COLORS.filter(c => (c === 'edge' ? has('edge') : c === 'accent' ? showIcon : true)).map(c => [c, names[c]]), ['have', 'My filament']];
    if (!tabs.some(t => t[0] === k)) page.color = 'sets';
    const body = page.color === 'sets' ? strip(SETS.map(t => press('sets', t.id, COLORS.every(c => t[c] === d[c]) ? t.id : '', `<canvas data-shot="sets:${t.id}" width="480" height="236"></canvas><span>${needs(t).map(c => filament(c).label).join(', ')}${shed}</span>`)).join(''))
      : page.color === 'have' ? `<div class="cards paint"><p class="now">${shop.have.length ? `<b>${shop.have.length} color${shop.have.length > 1 ? 's' : ''}</b> on your shelf. Looks can be limited to these.` : 'Tick the spools you own, then press <b>Only my colors</b> under Looks.'}</p><div class="spools">${FILAMENTS.map(f => spool(f, `data-have="${f.id}"`, shop.have.includes(f.id))).join('')}</div></div>`
        : `<div class="cards paint"><p class="now">${names[k]}: <b>${k === 'accent' && !d.accent ? 'same as the letters' : `${filament(d[k]).label}</b>, ${filament(d[k]).line}<b>`}</b>${k === 'accent' && d.accent ? '<button type="button" class="link" data-set="accent" data-val="">Same as the letters, less waste</button>' : ''}</p><div class="spools">${FILAMENTS.map(f => spool(f, `data-set="${k}" data-val="${f.id}"`, d[k] === f.id)).join('')}</div></div>`;
    return { title: 'Color', tabs, body };
  },
  magnets: d => {
    const n = doc.people.length, each = d.count * (d.backer ? 2 : 1), need = n * each, m = MAGNETS.find(x => x.id === d.magnet), mag = d.mount === 'magnets', info = h => `<div class="card info">${h}</div>`;
    const buy = mag ? `<h3>What to buy</h3><p>${need} magnets, ${m ? pretty(m.id) : `${d.md} x ${d.mt} mm`}, grade N35 or stronger. ${d.backer ? `That is ${each} per tag: ${d.count} in the tag and ${d.count} in the backer.` : `That is ${each} per tag. The backer you already have holds its own.`}${m?.sku ? ` Bambu Lab sells packs of 20 as ${m.sku}, so ${need > 20 ? Math.ceil(need / 20) + ' packs' : 'one pack'} will do.` : ''}</p>` : d.mount === 'bar' ? `<h3>What to buy</h3><p>${n > 1 ? n + ' magnetic badge holders' : 'One magnetic badge holder'}, about 45 x 13 mm, with a sticky back. Office supply shops sell them for name badges. The outline on the back of the tag shows where it goes.</p>` : '<h3>What to buy</h3><p>A stick-on bar pin, or strong double-sided tape. The outline on the back of the tag shows where it goes.</p>';
    const care = mag ? '<h3>Take care</h3><p>Keep small magnets away from children and pets. Swallowing two is a medical emergency. Anyone with a pacemaker or other implant should use a pin or tape instead.</p>' : d.mount === 'bar' ? '<h3>Take care</h3><p>Anyone with a pacemaker or other implant should use a pin or tape instead.</p>' : '';
    if (!mag) page.magnets = 'mount';
    const body = page.magnets === 'size' ? strip(MAGNETS.map(x => press('magnet', x.id, d.magnet, `${magnetOf(x.d, x.t)}<span>${pretty(x.id)}${x.best ? '<b class="badge">Best pick</b>' : ''}${pullBar(hold(x.d, x.t, d.count))}</span>`, 'card text')).join('') + words('magnet', 'custom', d.magnet, 'Another size', 'Type what you have', magnetOf(d.md, d.mt, true)) + (d.magnet === 'custom' ? info(`<h3>Your magnet, in mm</h3><div class="pair"><label>Diameter<input class="in" data-num="md" type="number" min="4" max="15" step="0.5" value="${d.md}"></label><label>Thickness<input class="in" data-num="mt" type="number" min="1" max="5" step="0.5" value="${d.mt}"></label></div><div id="pull">${pullBar(hold(d.md, d.mt, d.count))}</div>`) : info('<h3>How strong is that?</h3><p>Diameter x thickness. Strength is calculated for N35 magnets through one layer of shirt, not measured. A thick apron holds less. If you are buying some, 10 x 2 mm holds an apron and keeps the tag thin.</p>')))
      : page.magnets === 'count' ? strip(words('count', 2, d.count, 'Two magnets', 'Enough for shirts, polos and most aprons.', backOf({ ...d, count: 2 })) + words('count', 3, d.count, 'Three magnets', `For heavy aprons and vests. Needs a tag ${Math.ceil(d.md + 16.5)} mm high or more.`, backOf({ ...d, count: 3 })) + divide + words('backer', true, d.backer, 'Print the backer', 'A small bar that sits behind the shirt and holds the other magnets.', backOf(d, 'print')) + words('backer', false, d.backer, 'No backer', `Only if you already have one. Its magnets have to sit ${built?.spacing || 40} mm apart.`, backOf(d, 'none')))
        : strip(Object.values(MOUNTS).map(x => words('mount', x.id, d.mount, x.label, x.note + '.', backOf({ ...d, mount: x.id }))).join('') + info(buy) + (care ? info(care) : ''));
    return { title: 'Magnets', tabs: mag ? [['mount', 'Type'], ['size', 'Magnet size'], ['count', 'How many']] : [], body };
  },
};
const chevron = side => `<button type="button" class="arrow ${side} off" data-roll="${side === 'left' ? -1 : 1}" aria-label="Scroll ${side}" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`;
let drawn = ''; const sized = new ResizeObserver(() => { aim(); edges(); });
function drawDeck(anew) {
  const el = $('#deck'), D = DECKS[tab](design()), tall = phone() || !!big[tab], whom = doc.people.length < 2 ? '' : (doc.people[on].own ? `<small class="lone">${phone() ? 'this tag' : `only ${esc(design().name || 'this tag')}`}</small>` : `<small>${apart() ? `${doc.people.length - apart()} of ${doc.people.length} tags` : 'whole crew'}</small>`), bare = s => s.replace(/ aria-pressed="\w+"/g, '').replace(/ value="[^"]*"/g, ''), key = tab + page[tab] + tall + whom + bare(D.side || '') + bare(D.body) + D.tabs.map(String);
  if (anew || key !== drawn) {
    const a = document.activeElement, back = a && el.contains(a) ? (a.id ? '#' + a.id : ['page', 'set', 'have', 'act', 'in'].filter(k => a.dataset[k] !== undefined).map(k => `[data-${k}="${a.dataset[k]}"]` + (a.dataset.val !== undefined ? `[data-val="${a.dataset.val}"]` : ''))[0]) : null, at = drawn.startsWith(tab + page[tab]) ? $('.scroll') && [$('.scroll').scrollLeft, $('.scroll').scrollTop] : null;
    drawn = key; el.classList.toggle('big', tall);
    el.innerHTML = `<div class="head"><h2>${D.title}${whom}</h2><div class="tabs" role="group" aria-label="${D.label || D.title}">${D.label ? `<span>${D.label}</span>` : ''}${D.tabs.map(([id, l]) => `<button type="button" data-page="${esc(id)}" aria-pressed="${page[tab] === id}">${l}</button>`).join('')}</div><div class="side">${D.side || ''}${tab === 'size' ? '' : `<button type="button" class="plain fold" data-act="fold">${tall ? 'Show less' : 'Show more'}</button>`}</div></div><div class="reel">${chevron('left')}<div class="scroll" id="scroll">${D.body}</div>${chevron('right')}</div>`;
    $('#scroll').addEventListener('scroll', edges, { passive: true }); sized.disconnect(); sized.observe($('.cards'));
    if (at) [$('#scroll').scrollLeft, $('#scroll').scrollTop] = at; else { const p = $('#scroll [aria-pressed="true"]'); if (p && tab !== 'size') p.scrollIntoView({ block: 'nearest', inline: 'center' }); $('.tabs [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    if (back) el.querySelector(back)?.focus({ preventScroll: true });
  } else { // same options, only the choice moved
    const t = document.createElement('template'); t.innerHTML = D.body + (D.side || ''); const fromNew = [...t.content.querySelectorAll('[aria-pressed]')], live = [...$('#scroll').querySelectorAll('[aria-pressed]'), ...$('.side').querySelectorAll('[aria-pressed]:not(.fold)')]; live.forEach((b, i) => b.setAttribute('aria-pressed', fromNew[i]?.getAttribute('aria-pressed') ?? 'false'));
  }
  aim(); edges(); freshen(); sizer();
}
// The size card. Its numbers are filled in place, so a slider is never redrawn while it moves.
let lock = true, grip = null;
const inches = mm => (mm / 25.4).toFixed(1);
function sizer() {
  if (tab !== 'size' || !$('.sizer')) return; const d = design(), s = built?.size;
  for (const el of $$('.sizer [data-dim]')) { if (el.type === 'range' || el !== document.activeElement) el.value = d[el.dataset.dim]; if (el.type === 'range') { const { min, max } = el; el.style.setProperty('--at', (d[el.dataset.dim] - min) / (max - min)); } }
  for (const el of $$('.sizer [data-inch]')) el.textContent = inches(d[el.dataset.inch]) + ' in';
  $('#about').textContent = d.shape === 'contour' && s ? `The outline follows the name: ${Math.round(s.w)} x ${Math.round(s.h)} mm.` : plan?.P ? `${totals(plan).used.toFixed(0)} g of plastic` : '';
}
function resize(k, v) { // measured from where the change began, so nothing is lost to rounding on the way
  const d = design(); if (!grip || grip.k !== k || grip.lock !== lock || grip.now.w !== d.w || grip.now.h !== d.h) grip = { k, lock, from: { w: d.w, h: d.h } };
  const { from } = grip, other = k === 'w' ? 'h' : 'w', c = clean({ ...d, ...from, [k]: v, ...(lock ? { [other]: from[other] * v / from[k] } : {}) }); grip.now = c; old76 = false; if (c.w === d.w && c.h === d.h) return sizer();
  change(() => { Object.assign(styleOf(), { w: c.w, h: c.h }); }, 'size'); if (d.shape !== 'contour') stage.stretch(c.w, c.h);
}
const aim = () => $$('.reticle').forEach(r => mark(r, r.parentElement.querySelectorAll('[aria-pressed="true"]')[r.dataset.nth || 0]));
function mark(r, p) { r.classList.toggle('on', !!p); if (p) { r.style.width = p.offsetWidth + 'px'; r.style.height = p.offsetHeight + 'px'; r.style.transform = `translate(${p.offsetLeft}px, ${p.offsetTop}px)`; } }
function edges() { const s = $('#scroll'); if (!s) return; $('.arrow.left')?.classList.toggle('off', s.scrollLeft < 8); $('.arrow.right')?.classList.toggle('off', s.scrollLeft > s.scrollWidth - s.clientWidth - 8); }

// ---------- frame of the page ----------
function drawWho() {
  const p = doc.people[on], n = doc.people.length, el = $('#who'), a = document.activeElement;
  if (el.dataset.n === `${n}` && el.contains(a) && a.dataset.in) { el.querySelectorAll('[data-in]').forEach(i => { if (i !== a) i.value = p[i.dataset.in]; }); } else {
    el.dataset.n = n; el.classList.toggle('many', n > 1);
    el.innerHTML = `${n > 1 ? `<span class="pager"><button type="button" class="tool" data-act="prev" aria-label="Previous tag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 6l-6 6 6 6"/></svg></button><button type="button" class="count" id="count" data-act="crew">${on + 1} of ${n}</button><button type="button" class="tool" data-act="nextone" aria-label="Next tag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6l6 6-6 6"/></svg></button></span>` : ''}
    <input class="in name" data-in="name" maxlength="28" autocomplete="off" spellcheck="false" placeholder="Name" aria-label="Name" value="${esc(p.name)}"><input class="in team" data-in="team" maxlength="32" autocomplete="off" placeholder="Team or title" aria-label="Second line: team, department or title" value="${esc(p.team)}"><button type="button" class="plain" data-act="crew">Whole crew</button>`;
  }
  if ($('#count')) { $('#count').textContent = `${on + 1} of ${n}`; $('#count').setAttribute('aria-label', `Tag ${on + 1} of ${n}. Open the list`); }
}
function sync() {
  drawWho(); $('#undo').disabled = !past.length; $('#redo').disabled = !next.length;
  const now = drawer === 'print' ? 'print' : tab; $$('#rail button').forEach(b => { const me = b.dataset.tab === now; b.setAttribute('aria-current', me); if (me) { $('.mark-on').style.transform = `translateY(${b.offsetTop}px)`; $('.mark-on').style.height = b.offsetHeight + 'px'; } });
  const hide = drawer === 'print'; $('#deck').hidden = hide; if (!hide) drawDeck(); else drawn = '';
  frame();
}
function frame() { // how much of the room the deck and the drawer cover
  const H = $('.room').clientHeight, deck = drawer === 'print' ? 0 : phone() ? Math.round(H * 0.56) : big[tab] ? Math.min(Math.round(H * 0.64), $('.head').offsetHeight + $('.cards').offsetHeight + 26) : 252, side = drawer && !phone() ? 470 : 0;
  document.documentElement.style.setProperty('--deck', deck + 'px'); for (const id of ['#deck', '#foot']) $(id).style.right = side + 'px'; for (const id of ['#score', '#notes']) $(id).style.right = phone() ? '' : side + 22 + 'px';
  const free = $('.room').clientWidth - side; $('.room').classList.toggle('tight', !phone() && free < 900); $('.room').classList.toggle('slim', !phone() && free < 660); stage.inset(phone() ? 50 : 14, deck + (phone() ? 40 : side ? 96 : 46), side);
}
const lit = v => $('.room').classList.toggle('lit', !['front', 'back'].includes(v)); // dark parts laid flat need a lighter room behind them
function look(v) { view = v; const bed = v === 'bed' && bedReady(), as = v === 'bed' && !bed ? 'front' : v === 'scale' && page.size === 'worn' ? 'worn' : v; if (v === 'scale') stage.compare(page.size); lit(as); if (bed) stage.bed(plan, plan.P.bed); else stage.go(as); mark3d(); }
const mark3d = () => { const b = $('#views [data-view="bed"]'); $$('#views button').forEach(x => x.setAttribute('aria-pressed', x.dataset.view === (view === 'bed' && !b ? 'front' : view))); };
function open(id) {
  if (id === 'print') return openDrawer('print'); if (drawer === 'print') closeDrawer(true);
  tab = id; if (id === 'letters' && page.letters !== 'style') page.letters = FONTS.find(f => f.id === design().font).group; if (id === 'icon') { find = ''; page.icon = icons.find(i => i.id === design().icon)?.group || 'Crew'; } if (id === 'surface' && page.surface !== 'trim') page.surface = SURFACES.find(s => s.id === design().surface)?.group || page.surface; if (id === 'looks') page.looks = THEMES.find(t => t.id === design().theme)?.group || page.looks;
  sync(); look(home());
}

const home = () => ({ magnets: 'apart', size: 'scale' })[tab] || 'front'; // the view that suits what is being changed

// ---------- drawer: crew list and printing ----------
function openDrawer(id) { const top = drawer === id ? $('.page')?.scrollTop : 0; drawer = id; $('#drawer').hidden = false; drawDrawer(); $('.page').scrollTop = top || 0; sync(); if (id === 'print') { look('bed'); if (!plan || !plan.plates[0].items[0].parts) replan(); else if (!found) advise(planRun); } }
function closeDrawer(quiet) { const was = drawer; drawer = ''; $('#drawer').hidden = true; spot = null; $('#views [data-view="bed"]')?.remove(); if (was === 'print') look(home()); if (!quiet) sync(); }
const drawDrawer = () => { bedTab(); const el = $('#drawer'), a = document.activeElement, back = el.contains(a) && (a.id ? '#' + a.id : a.dataset.shop ? `[data-shop="${a.dataset.shop}"][data-val="${a.dataset.val}"]` : a.dataset.i && a.dataset.in ? `[data-in="${a.dataset.in}"][data-i="${a.dataset.i}"]` : null), typed = $('#paste')?.value, top = $('.page')?.scrollTop; const [body, foot] = drawer === 'crew' ? crewPage() : printPage(); el.innerHTML = `<button type="button" class="tool close" data-act="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="page">${body}</div><footer class="next">${foot}</footer>`; if (typed && $('#paste')) $('#paste').value = typed; if (top) $('.page').scrollTop = top; if (back) el.querySelector(back)?.focus({ preventScroll: true }); };

function crewPage() {
  const n = doc.people.length;
  return [`<h2>${n > 1 ? `${n} tags` : 'Whole crew'}</h2><p class="lede">${n > 1 ? `They print together${apart() ? `, and ${apart()} ha${apart() > 1 ? 've looks' : 's a look'} of ${apart() > 1 ? 'their' : 'its'} own` : ' and share one look'}. Select a row to see that tag.` : 'Paste a list once. Everyone gets the same look, and it all prints together.'}</p>
  <div class="block"><h3>${n > 1 ? 'Add more names' : 'Names'}</h3><textarea class="in" id="paste" placeholder="Sam, Garden\nPriya, Pro Desk\nLuis, Freight" aria-label="List of names"></textarea><p class="hint" style="margin-top:8px">One person per line: name, comma, second line. Two columns copied from Excel work too, and so do CrewTag links people send you.</p><div class="acts"><button type="button" class="plain" data-act="paste">Add these names</button></div></div>
  ${n > 1 || doc.people[0].own ? `<div class="crew">${doc.people.map((q, i) => `<div class="person ${i === on ? 'on' : ''}" data-row="${i}"><input class="in" data-in="name" data-i="${i}" maxlength="28" aria-label="Name ${i + 1}" placeholder="Name" value="${esc(q.name)}"><input class="in" data-in="team" data-i="${i}" maxlength="32" aria-label="Second line ${i + 1}" placeholder="Second line" value="${esc(q.team)}"><button type="button" class="x" data-act="drop" data-i="${i}" aria-label="Remove ${esc(q.name || 'this tag')}">&times;</button>${q.own ? `<p class="own">${whole(q.own) ? 'Has its own look.' : 'Adjusted so the name fits.'} <button type="button" class="link" data-act="same" data-i="${i}">Match the crew</button></p>` : n > 1 ? `<p class="own ask"><button type="button" class="link" data-act="own" data-i="${i}">Give this tag its own look</button></p>` : ''}</div>`).join('')}</div>
  <div class="acts"><button type="button" class="plain" data-act="add">Add a person</button><button type="button" class="plain" data-act="teamall">Same second line for all</button></div>` : ''}<p class="hint" style="margin-top:22px">Names stay in this browser and in the links you copy. Nothing is sent to a server.</p>`, n > 1 ? `<button type="button" class="main" data-tab="print">Print ${n} tags</button>` : ''];
}

const shopSeg = (key, now, l) => `<div class="seg fill" role="group">${l.map(([v, t]) => `<button type="button" data-shop="${key}" data-val="${v}" aria-pressed="${String(now) === String(v)}">${t}</button>`).join('')}</div>`;
const block = (h, inner, id = '') => `<div class="block"${id ? ` id="${id}"` : ''}>${h ? `<h3>${h}</h3>` : ''}${inner}</div>`;

function printPage() {
  const d = design(), P = printer(), n = doc.people.length, mine = plan?.P === P, halt = mine ? plan.checks.filter(c => c.some(x => x.level === 'stop')) : [], blank = halt.every(c => c.some(x => ['empty', 'script'].includes(x.code)));
  let out = `<h2>${n > 1 ? `Print ${n} tags` : 'Print it'}</h2><p class="lede">You get one file with everything laid out, colored and in the order that wastes least.</p>${block('', shopSeg('who', shop.who, [['me', 'I have a printer'], ['other', 'Someone prints it for me']]))}`;
  if (shop.who === 'other') return [out + '<div class="block"><h3>Send them this link</h3><p>It opens this exact design on their screen, ready to download. They can paste links from several people into one print.</p></div><p class="hint" style="margin-top:12px">Names travel inside the link itself. Nothing is stored on a server.</p>', `<button type="button" class="main" data-act="link">${navigator.share && phone() ? 'Send link' : 'Copy link'}</button>`];
  if (phone()) out += '<p class="care"><strong>On a phone?</strong> The Bambu Handy app cannot open this file. Send yourself the link, then download and print from a computer. <button type="button" class="link" data-act="link">Send link</button></p>';
  out += `<label class="field"><span>Your printer</span><select class="in" id="printer"><option value="">Choose a printer</option>${[...printers, STL].map(p => `<option value="${p.id}" ${p.id === shop.printer ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select></label>`;
  if (!P) return [out + '<p class="hint" style="margin-top:12px">Not sure? The model name is on the front or the back of the printer, and in Bambu Studio at the top left.</p>' + credits(), '<button type="button" class="main" data-act="download">Choose a printer first</button>'];
  if (P !== STL) out += block('Your spools', shopSeg('ams', shop.ams, [[true, 'AMS changes colors'], [false, 'By hand, one spool']]) + (shop.ams ? rack(P, shop, mine ? plan : null, spot) : '<p class="hint">The printer pauses and tells you which color to load. The plates come in the order that needs the fewest changes.</p>'))
    + block('What matters most?', shopSeg('goal', shop.goal, GOALS) + `<p class="hint">${mine ? tradeoff(plan) : '&nbsp;'}</p>`);
  out += block('The plan', mine ? planHtml(plan, P, doc.people.map(p => p.name), P === STL) : '<p class="wait">Laying out the plates</p>', 'plan');
  if (mine && P !== STL && shop.ams && shop.goal === 'waste') out += block('', tips(found, plan, shop, n), 'tips');
  if (P !== STL) out += block('Which plastic?', shopSeg('petg', shop.petg, [[false, 'PLA'], [true, 'PETG']]) + `<p class="hint">${shop.petg ? 'The file is set up for Bambu PETG HF. Pick your real colors in Bambu Studio, because PETG comes in fewer of them. The grams and minutes above are for PLA.' : 'PLA is the easy choice, but it softens at about 130 °F. Pick PETG if the tag will sit in a hot car.'}</p>`);
  return [out + howTo(d, P) + credits(), `${mine ? line(plan) : ''}<button type="button" class="main" data-act="download" ${halt.length || !mine ? 'disabled' : ''}>${halt.length ? (n > 1 ? `Fix ${halt.length} tag${halt.length > 1 ? 's' : ''} first` : blank ? 'Type a name first' : 'Fix the tag first') : P === STL ? 'Download STL files' : `Download print file${n > 1 ? ` for ${n} tags` : ''}`}</button>`];
}
function howTo(d, P) {
  const bambu = P !== STL, clip = d.build === 'clip', mag = d.mount === 'magnets', many = plan?.plates.length > 1, seat = shop.ams && plan?.where && !plan.over && plan.where.every(w => w.spot >= 0) ? list(plan.where.map((w, i) => `${esc(plan.slots[i].label)} ${w.spot === 4 ? 'on the outside spool' : 'in A' + (w.spot + 1)}`)) : '', show = (v, t) => `<button type="button" class="link" data-act="pose" data-v="${v}">${t}</button>`, li = (h, t) => `<li><div><strong>${h}</strong>${t}</div></li>`;
  const file = bambu ? li('Open the file', 'Double-click it. Bambu Studio opens with everything laid out. It is free from bambulab.com.') + (!shop.ams ? li('Load the first color', 'Each plate above starts with the first color in its list. Bambu Studio shows the plate in that one color, and that is fine.') : '') + li('Slice it', `${many ? 'Press Slice all.' : 'Press Slice plate.'} ${shop.ams ? 'The colors are already set, so leave the filament list as it is. ' : ''}No supports, no brim.`) + li('Print it', (many ? 'Print one plate at a time.' : 'Press Print plate.') + (shop.ams ? ` The window that opens shows a slot for every color. ${seat ? `They should read: ${seat}.` : 'Check that each slot holds that color.'} Click a slot to change it.` : '') + (!shop.ams ? ' When the printer pauses, load the color shown above and press resume.' : '') + (!clip && mag ? ' When it pauses for the magnets, press them in flat, then resume.' : ''))
    : li('Unzip the folder', 'Each plate has its own folder, and each color is its own STL file.') + li('Load the parts of one tag together', 'Your slicer will ask if they belong to one object. Say yes, then give each part its color.') + li('Print at 0.2 mm layers', 'PLA or PETG, two walls, no supports, no brim.');
  const rear = mag && d.backer ? li('Add the backer', `Hold the backer against the back of the tag and drop its magnets in. If one jumps out, turn it over. That is how you get the poles right every time. ${show('step4', 'Show me')}`) : d.mount === 'bar' ? li('Stick on the magnet bar', 'Line it up with the outline on the back.') : d.mount === 'flat' ? li('Stick on the pin or tape', 'Line it up with the outline on the back.') : '';
  const build = clip ? (mag ? li('Drop the magnets into the frame', `Any way up. Press until they sit flat. ${show('step1', 'Show me')}`) : '') + li('Tuck one end of the face under the lip', show('step2', 'Show me')) + li('Press the other end until it clicks', `The face traps the magnets, so the tag needs no glue. ${show('step3', 'Show me')}`) + rear + li('New name later?', 'Push a pen through the hole marked PUSH and the face pops out. Print only a new face.') : rear;
  return `<div class="block"><h3>Then what?</h3><ol class="how">${file}</ol></div>${build ? `<div class="block"><h3>Put it together</h3><ol class="how">${build}</ol></div>` : ''}
  ${clip ? `<div class="block"><h3>First time on this printer?</h3><p class="hint" style="margin-bottom:11px">Print the fit test first: one small frame, three faces marked Snug, Normal and Loose, and a strip with three magnet pockets. One color, about 20 minutes. Keep the face that clicks in and stays put, then choose it here.</p>${seg('fit', d.fit, [['snug', 'Snug'], ['normal', 'Normal'], ['loose', 'Loose']])}<div class="acts"><button type="button" class="plain" data-act="fit">Download fit test</button></div></div>` : ''}`;
}
const credits = () => '<p class="credits">Fan-made and not affiliated with any store or brand. Names stay in your browser. Icons from game-icons.net (CC BY 3.0) and drawn for CrewTag. <a href="credits.txt">Credits and licenses</a></p>';

// The plan for everyone's tags. It runs after every change, feeds the score, and fills the drawer when that is open.
let planRun = 0, found = null, spot = null; // found = ideas that save something, spot = the spool being changed
const old = v => $('#score').classList.toggle('old', v);
async function replan() {
  const run = ++planRun, P = usual(), bed = drawer === 'print' && shop.who === 'me' && P === printer() && doc.people.length <= (phone() ? 2 : 10); old(true);
  try {
    const p = await ask('plan', { tags: doc.people.map((_, i) => design(i)), printer: P, opts: opts(P), bed }); if (run !== planRun || !p) return;
    const was = plan; plan = { ...p, P }; found = null; showScore(was); if (drawer !== 'print') return; drawDrawer(); if (view === 'bed' || !was) look('bed'); advise(run);
  } catch (e) { console.error(e); toast('The plates could not be laid out. Reload and try again.'); }
}
const settle = (from, fn) => { const c = structuredClone(from); for (const s of [c.look, ...c.people.map(p => p.own).filter(o => o && whole(o))]) fn(s); return c; }; // a copy with every look changed
function apply(idea) { return idea.id === 'same' ? { look: styleOf() !== doc.look && whole(styleOf()) ? { ...styleOf() } : doc.look, people: doc.people.map(({ own, ...p }) => (own && !whole(own) ? { ...p, own } : p)) } : settle(doc, s => Object.assign(s, idea.patch)); }
async function advise(run) { // try each idea on the whole print and keep what saves at least a tenth of a gram
  const P = printer(); if (!P || P === STL || !shop.ams || shop.goal !== 'waste' || shop.who !== 'me') return;
  const fine = i => { const c = apply(i); return c.people.every((_, k) => !clash(design(k, c)) || clash(design(k))); }, few = doc.people.length > 12;
  const all = ideas(worn(), apart() > 0).filter(i => fine(i) && !(few && ['flat', 'mold'].includes(i.id)));
  const r = await ask('compare', { printer: P, ideas: all.map(i => { const c = apply(i); return { id: i.id, tags: c.people.map((_, k) => design(k, c)), opts: opts(P) }; }) }); if (run !== planRun || !r) return;
  const best = new Map(); for (const i of all) { const o = r.find(x => x.id === i.id), saves = plan.lost - o.lost; if (saves >= 0.1 && !(o.moves > plan.moves) && saves > (best.get(i.family)?.saves || 0)) best.set(i.family, { ...i, saves }); }
  found = [...best.values()].sort((a, b) => b.saves - a.saves).slice(0, 3); if (drawer === 'print' && $('#tips')) $('#tips').innerHTML = tips(found, plan, shop, doc.people.length);
}
let ticking = 0;
function showScore(was) {
  const el = $('#score'), P = plan.P, n = doc.people.length, from = [...el.querySelectorAll('[data-num]')].map(b => +b.dataset.num);
  el.innerHTML = score(plan, `${n > 1 ? n + ' tags' : '1 tag'}, ${printer() ? (P === STL ? 'any printer' : P.label + (shop.ams ? '' : ' by hand')) : 'if you use a P1S'}`) + '<em></em>'; old(false);
  const t = totals(plan), gone = was ? t.gone - totals(was).gone : 0; el.setAttribute('aria-label', `This print takes ${t.all.toFixed(1)} grams of plastic: ${t.used.toFixed(1)} in the tag${n > 1 ? 's' : ''} and ${t.gone.toFixed(1)} purged. See the plan`);
  if (Math.abs(gone) > 0.05 && shop.goal === 'waste') { const e = el.querySelector('em'); e.textContent = `${gone > 0 ? '+' : '\u2212'}${Math.abs(gone).toFixed(1)} g purged`; e.className = gone > 0 ? 'up' : 'down'; }
  const nums = [...el.querySelectorAll('[data-num]')], to = nums.map(b => +b.dataset.num), start = performance.now(), id = ++ticking; if (still || document.hidden || !from.length) return;
  const tick = now => { if (id !== ticking) return; const k = Math.min(1, (now - start) / 420), q = 1 - (1 - k) ** 3; nums.forEach((b, i) => { b.textContent = (from[i] + (to[i] - from[i]) * q).toFixed(1); }); if (k < 1) requestAnimationFrame(tick); }; tick(start);
}
const reshop = () => { keepShop(); old(true); replan(); freshen(); }; // the printer, its spools or the goal changed
const bedReady = () => printer() && plan?.P === printer() && plan.plates[0].items.every(i => i.parts);
function bedTab() { // the Printing view is offered only when there is a plate to show
  const b = $('#views [data-view="bed"]'), show = drawer === 'print' && shop.who === 'me' && bedReady();
  if (show && !b) $('#views').insertAdjacentHTML('beforeend', '<button type="button" data-view="bed">Printing</button>'); if (!show && b) b.remove(); mark3d();
}

// ---------- downloads ----------
function save(bytes, name, type) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([bytes], { type })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
const fileName = () => 'CrewTag-' + (doc.people.length > 1 ? doc.people.length + '-tags' : (design().name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'tag'));
async function download(fit) {
  const P = printer(); if (!P) { $('#printer')?.focus(); return toast('Choose a printer first.'); }
  const stl = P === STL, name = fit ? 'CrewTag-fit-test' : fileName(), b = $('.next .main'); if (b) { b.disabled = true; b.textContent = 'Building the file'; }
  try {
    const bytes = await ask('file', { tags: fit ? [design()] : doc.people.map((_, i) => design(i)), printer: P, opts: opts(P), stl, title: name, fit, petg: shop.petg, readme: README });
    save(bytes, name + (stl ? '.zip' : '.3mf'), stl ? 'application/zip' : 'model/3mf'); toast(`${name}${stl ? '.zip' : '.3mf'} is in your downloads folder.`);
  } catch (e) { console.error(e); toast('The file could not be built. Reload the page and try again.'); }
  if (drawer) drawDrawer();
}
const README = 'CrewTag name tags\r\n\r\nEach folder is one plate. Each color is its own STL file.\r\n1. Load all parts of one tag together and say yes when the slicer asks if they are one object.\r\n2. Give each part its color. The file name says which.\r\n3. Print at 0.2 mm layers in PLA or PETG, two walls, no supports, no brim.\r\n4. Drop the magnets into the frame, tuck one end of the face under the lip, press the other end until it clicks.\r\n5. Hold the backer against the back of the tag and drop its magnets in. If one jumps out, turn it over.\r\n\r\nKeep small magnets away from children, pets and medical implants.\r\n';

// ---------- lists ----------
function addList(text) {
  const add = []; let bad = 0, cut = 0;
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim(); if (!l) continue;
    const m = l.match(/#d=([\w-]+)/);
    if (m) { try { const g = unpack(m[1]); for (const p of g.people) add.push({ ...p, own: { ...g.look, ...p.own } }); } catch { bad++; } continue; }
    const c = (l.includes('\t') ? l.split('\t') : l.split(/[,;]/)).map(s => s.trim());
    if (!add.length && /^(first )?name$/i.test(c[0])) continue; // heading row from a spreadsheet
    const p = clean({ name: c[0], team: c[1] || '', num: /^\d{1,5}$/.test(c[2] || '') ? c[2] : '' }); if (c[0].length > 28) cut++; add.push({ name: p.name, team: p.team, num: p.num });
  }
  if (!add.length) return toast(bad ? 'That link is not complete. Ask for it again.' : 'Type or paste at least one name first.');
  const only = doc.people.length === 1 && !doc.people[0].own && ['', DEFAULT.name].includes(doc.people[0].name), room = 60 - (only ? 0 : doc.people.length), take = add.slice(0, room);
  $('#paste').value = '';
  change(() => { const at = only ? 0 : doc.people.length; if (only) doc.people = take; else doc.people.push(...take); on = at; }); openDrawer('crew');
  toast(add.length > room ? `Added ${take.length}. One print job holds up to 60 tags.` : `Added ${take.length} tag${take.length > 1 ? 's' : ''}.${bad ? ` ${bad} link${bad > 1 ? 's were' : ' was'} not complete.` : ''}${cut ? ` ${cut} name${cut > 1 ? 's were' : ' was'} cut to 28 letters.` : ''}`);
}

// ---------- clicks and typing ----------
const pickOne = a => a[Math.floor(Math.random() * a.length)];
async function surprise() { // shape, font and icon from one look, colors and lettering from another
  const mine = shop.mine && shop.have.length ? THEMES.filter(t => needs(t).every(c => shop.have.includes(c))) : [], pool = mine.length ? mine : THEMES;
  for (let i = 0; i < 6; i++) {
    const a = pickOne(THEMES), b = pickOne(pool), c = pickOne(THEMES), o = Object.fromEntries(STYLE.map(k => [k, a[k]])); for (const k of [...COLORS, 'letters', 'ink']) o[k] = b[k]; for (const k of ['icon', 'font', 'upper']) o[k] = c[k];
    const d = clean({ ...design(), ...o }), t = await ask('build', { d }); if (!t.checks.length && !clash(d) || i === 5) return change(() => Object.assign(styleOf(), o));
  }
}
function swap() { // the planner found a better color for the outside spool
  const f = plan.move?.right ? plan.slots[plan.move.right - 1].id : '', s = shop.spots, was = s[4]; if (!f) { shop.outside = false; return; }
  const at = s.indexOf(f); s[4] = f; if (at >= 0 && at < 4) s[at] = ''; const need = plan.slots.map(x => x.id); if (need.includes(was)) { const k = [0, 1, 2, 3].find(i => !s[i]) ?? [0, 1, 2, 3].find(i => !need.includes(s[i])); if (k !== undefined) s[k] = was; }
}
const step = by => { on = (on + by + doc.people.length) % doc.people.length; $('#who').dataset.n = ''; after(); if (drawer === 'crew') openDrawer('crew'); };
const acts = {
  async link() { const url = shareUrl(); if (navigator.share && phone()) { try { await navigator.share({ title: 'CrewTag', url }); } catch { /* closed */ } return; } try { await navigator.clipboard.writeText(url); toast('Link copied. It opens this exact design.'); } catch { const i = document.createElement('textarea'); i.value = url; document.body.append(i); i.select(); document.execCommand('copy'); i.remove(); toast('Link copied.'); } },
  undo: () => { $('#who').dataset.n = ''; travel(past, next); }, redo: () => { $('#who').dataset.n = ''; travel(next, past); },
  larger() { old76 = false; change(() => { for (const s of [doc.look, ...doc.people.map(p => p.own).filter(Boolean)]) if (s === doc.look || s.w) Object.assign(s, { w: DEFAULT.w, h: DEFAULT.h }); }); look('scale'); }, keep() { old76 = false; after(); },
  fix: b => fix(b.dataset.code), theme: b => { const t = THEMES.find(x => x.id === b.dataset.id); change(() => Object.assign(styleOf(), Object.fromEntries(STYLE.map(k => [k, t[k]])))); }, surprise,
  mine() { if (!shop.have.length) return acts.spools(); shop.mine = !shop.mine; keepShop(); drawDeck(); },
  spools() { page.color = 'have'; open('color'); }, fold() { big[tab] = !big[tab]; sync(); }, close: () => closeDrawer(),
  crew: () => (drawer === 'crew' ? closeDrawer() : (drawer === 'print' && closeDrawer(true), openDrawer('crew'))), prev: () => step(-1), nextone: () => step(1),
  add() { change(() => { doc.people.push({ name: '', team: doc.people[on].team, num: '' }); on = doc.people.length - 1; }); openDrawer('crew'); $(`#drawer [data-in="name"][data-i="${on}"]`)?.focus(); },
  drop(b) { const i = +b.dataset.i; change(() => { if (doc.people.length > 1) doc.people.splice(i, 1); if (on > i) on--; }); openDrawer('crew'); },
  own(b) { on = +b.dataset.i; change(() => { doc.people[on].own = { ...doc.look }; }); $('#who').dataset.n = ''; sync(); openDrawer('crew'); toast(`Looks and colors you pick now change ${design().name || 'this tag'} only.`); },
  same(b) { change(() => { delete doc.people[+b.dataset.i].own; }); openDrawer('crew'); }, teamall() { change(() => { const t = doc.people[on].team; doc.people.forEach(p => { p.team = t; }); }); openDrawer('crew'); toast('Same second line for everyone.'); },
  paste: () => addList($('#paste').value), pose(b) { stage.go(b.dataset.v); view = ''; lit(b.dataset.v); $$('#views button').forEach(x => x.setAttribute('aria-pressed', 'false')); if (phone()) closeDrawer(); },
  score: () => (drawer === 'print' ? $('#plan')?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' }) : open('print')),
  spot(b) { spot = spot === +b.dataset.i ? null : +b.dataset.i; drawDrawer(); }, load(b) { const id = b.dataset.id; shop.spots[spot] = id; if (id && !shop.have.includes(id)) shop.have.push(id); spot = null; drawDrawer(); reshop(); },
  swap() { swap(); drawDrawer(); reshop(); toast('Planned. Load the spools marked Load before you print.'); }, idea(b) { const i = found?.find(x => x.id === b.dataset.id); if (i) { change(() => { doc = apply(i); }); toast(`Done. That saves ${i.saves.toFixed(1)} g.`); } },
  visit(b) { closeDrawer(true); on = +b.dataset.i; $('#who').dataset.n = ''; after(); }, download: () => download(false), fit: () => download(true),
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
  if (s.view) return look(s.view);
  if (s.tab) { if (drawer === 'crew') closeDrawer(true); return open(s.tab); }
  if (s.page) { page[tab] = s.page; sync(); return tab === 'size' ? look('scale') : undefined; }
  if (s.roll) return $('#scroll').scrollBy({ left: s.roll * $('#scroll').clientWidth * 0.7, behavior: still ? 'auto' : 'smooth' });
  if (s.act) return acts[s.act]?.(b);
  if (s.have) { shop.have = shop.have.includes(s.have) ? shop.have.filter(x => x !== s.have) : [...shop.have, s.have]; keepShop(); return drawDeck(); }
  if (s.shop) { shop[s.shop] = ['who', 'goal'].includes(s.shop) ? s.val : s.val === 'true'; spot = null; if (s.shop === 'petg') keepShop(); else reshop(); return drawDrawer(); }
  if (s.set) {
    const k = s.set; change(() => {
      const o = styleOf(), v = s.val, bare = design().iconPos === 'none'; if (k === 'size') { old76 = false; const { w, h } = SIZES.find(x => x.id === v); return Object.assign(o, { w, h }); } if (k === 'sets') { const t = THEMES.find(x => x.id === v); for (const c of COLORS) o[c] = t[c]; return; }
      o[k] = k === 'count' ? +v : ['ink', 'backer'].includes(k) ? v === 'true' : v;
      if (bare && (k === 'icon' || k === 'layout' && v === 'panel')) o.iconPos = 'left';
      if (k === 'magnet' && v === 'custom') { const d = design(); o.md = d.md; o.mt = d.mt; }
    }); if (drawer) drawDrawer();
  }
});
document.addEventListener('input', e => {
  const t = e.target, s = t.dataset;
  if (s.in) { const i = s.i ? +s.i : on; change(() => { doc.people[i][s.in] = t.value; on = i; }, s.in + i); if (!s.i && drawer === 'crew') { const r = $(`#drawer [data-in="${s.in}"][data-i="${i}"]`); if (r) r.value = t.value; } return; }
  if (s.num) { const v = parseFloat(t.value); if (v > 0) { change(() => { styleOf()[s.num] = v; }, s.num); const d = design(); if ($('#pull')) $('#pull').innerHTML = pullBar(hold(d.md, d.mt, d.count)); } return; }
  if (s.dim) { const v = +t.value, [a, b] = LIMITS[s.dim]; if (v >= a && v <= b) resize(s.dim, v); return; } // a number still being typed waits until it makes sense
  if (t.id === 'find') { find = t.value; drawDeck(true); const f = $('#find'); f.focus(); f.setSelectionRange(find.length, find.length); }
});
document.addEventListener('change', e => {
  const t = e.target, s = t.dataset;
  if (s.check === 'lock') { lock = t.checked; return; }
  if (s.dim) { const v = parseFloat(t.value); if (v > 0) resize(s.dim, Math.min(LIMITS[s.dim][1], Math.max(LIMITS[s.dim][0], v))); t.value = design()[s.dim]; return; }
  if (s.check) return change(() => { styleOf()[s.check] = t.checked; });
  if (s.flag) { shop[s.flag] = t.checked; spot = null; drawDrawer(); return reshop(); }
  if (t.id === 'printer') { shop.printer = t.value; spot = null; drawDrawer(); reshop(); }
});
document.addEventListener('focusin', e => {
  const t = e.target, i = t.dataset?.i; if (t.dataset?.in === 'name' && t.value === DEFAULT.name) t.select();
  if (t.dataset?.in && i && +i !== on) { on = +i; $$('.person').forEach((p, j) => p.classList.toggle('on', j === on)); $('#who').dataset.n = ''; sync(); preview(); }
});
document.addEventListener('keydown', e => {
  const typing = e.target.matches?.('input, textarea, select'); if ((e.ctrlKey || e.metaKey) && !typing && e.key.toLowerCase() === 'z') { e.preventDefault(); (e.shiftKey ? acts.redo : acts.undo)(); }
  if (e.key === 'Escape' && drawer) closeDrawer(); if (e.key === 'Enter' && t0(e.target)) e.target.blur();
});
const t0 = t => t.dataset?.in && !t.dataset.i;
$('#deck').addEventListener('wheel', e => { const s = e.target.closest?.('.scroll'); if (s && !s.closest('.big') && Math.abs(e.deltaY) > Math.abs(e.deltaX) && s.scrollWidth > s.clientWidth && !e.target.closest('.info')) { e.preventDefault(); s.scrollLeft += e.deltaY; } }, { passive: false });
addEventListener('resize', () => { drawn = ''; sync(); });
addEventListener('hashchange', () => { const m = location.hash.match(/^#d=([\w-]+)/); if (m && m[1] !== pack(doc)) load(m[1]); });
const take = code => { const { before, ...d } = unpack(code); doc = d; old76 = before; };
function load(code) { try { take(code); on = 0; $('#who').dataset.n = ''; return true; } catch { toast('That link is not complete, so this is a fresh start.'); return false; } finally { if (printers.length) { sync(); preview(); } } }

// ---------- start ----------
try { const s = JSON.parse(store.get('shop') || 'null'); if (s) shop = { printer: String(s.printer || ''), ams: s.ams !== false, outside: s.outside !== false, spots: [0, 1, 2, 3, 4].map(i => { const f = Array.isArray(s.spots) ? s.spots[i] : i === 4 ? s.spool : ''; return FILAMENTS.some(x => x.id === f) ? f : ''; }), goal: GOALS.some(g => g[0] === s.goal) ? s.goal : 'waste', who: s.who === 'other' ? 'other' : 'me', petg: s.petg === true, have: (Array.isArray(s.have) ? s.have : []).filter(x => FILAMENTS.some(f => f.id === x)), mine: s.mine === true }; } catch { /* start clean */ }
const given = location.hash.match(/^#d=([\w-]+)/)?.[1], saved = store.get('last');
if (!(given && load(given)) && saved) { try { take(saved); } catch { /* start clean */ } }
const base = new URL('../data/', import.meta.url);
[icons, printers] = await Promise.all(['icons.json', 'printers/index.json'].map(async p => (await fetch(new URL(p, base))).json()));
$('#rail').innerHTML = '<i class="mark-on" aria-hidden="true"></i>' + RAIL.map(([id, label, svg]) => `<button type="button" data-tab="${id}">${svg}${label}</button>`).join('');
stage.jump('apart'); open('looks'); stage.jump('apart'); await preview(); $('#boot').remove(); setTimeout(() => look('front'), 450); // the tag snaps together as the page opens
document.fonts.ready.then(aim);
