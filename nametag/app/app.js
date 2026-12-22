import { SIZES, SHAPES, LAYOUTS, FONTS, FILAMENTS, THEMES, MOUNTS, MAGNETS, DEFAULT, filament, clean, hold } from '../engine/catalog.js';
import { createStage } from './stage.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pretty = id => id.replace('x', ' x ') + ' mm';

// ---------- the model engine, in the background ----------
const worker = new Worker(new URL('../engine/worker.js', import.meta.url), { type: 'module' });
const waiting = new Map(); let calls = 0;
worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.error) w.no(new Error(data.error)); else w.yes(data.result); };
worker.onerror = () => toast('The model builder could not start. Reload the page, or try a newer browser.');
const ask = (op, a) => new Promise((yes, no) => { const id = ++calls; waiting.set(id, { yes, no }); worker.postMessage({ id, op, ...a }); });

// ---------- what the person has chosen ----------
const PERSON = ['name', 'team', 'num'], LOOK = Object.keys(DEFAULT).filter(k => !PERSON.includes(k) && k !== 'v');
const diff = o => Object.fromEntries(LOOK.filter(k => o[k] !== undefined && o[k] !== DEFAULT[k]).map(k => [k, o[k]]));
const look0 = () => Object.fromEntries(LOOK.map(k => [k, DEFAULT[k]]));
const fresh = () => ({ people: [{ name: DEFAULT.name, team: DEFAULT.team, num: '' }], look: look0() });
let doc = fresh(), on = 0, step = 0, view = 'front', built = null, plan = null, note = '';
let shop = { printer: '', ams: true, spool: '', who: 'me' };
const design = (i = on) => clean({ ...doc.look, ...doc.people[i], ...(doc.people[i].own || {}) });
const styleOf = () => doc.people[on].own || doc.look; // where a change of look is stored

const pack = d => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ p: d.people.map(p => [p.name, p.team, p.num, ...(p.own ? [diff(p.own)] : [])]), l: diff(d.look) })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function unpack(code) {
  const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
  const style = o => { const c = clean({ ...DEFAULT, ...o }); return Object.fromEntries(LOOK.map(k => [k, c[k]])); };
  const people = (Array.isArray(j.p) ? j.p : []).slice(0, 60).filter(Array.isArray).map(([name, team, num, own]) => { const c = clean({ name, team: team ?? '', num: num ?? '' }); return { name: typeof name === 'string' ? c.name : '', team: c.team, num: c.num, ...(own ? { own: style(own) } : {}) }; });
  if (!people.length) throw new Error('empty');
  return { people, look: style(j.l) };
}
const shareUrl = () => location.origin + location.pathname + '#d=' + pack(doc);
const store = { get(k) { try { return localStorage.getItem('crewtag.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('crewtag.' + k, v); } catch { /* private window */ } } };

let printers = [];
const STL = { id: 'stl', label: 'Another brand (STL files)', bed: [220, 220], dual: false };
const printer = () => printers.find(p => p.id === shop.printer) || (shop.printer === 'stl' ? STL : null);
const opts = () => ({ ams: shop.ams, spool: shop.spool });

// ---------- live preview ----------
const stage = createStage($('#view'));
let busy = false, dirty = false;
async function preview() {
  if (busy) { dirty = true; return; }
  busy = true;
  try {
    do { dirty = false; const d = design(), b = await ask('build', { d }); if (!dirty) { built = b; stage.show(b, d); report(); } } while (dirty);
  } catch (e) { console.error(e); toast('That design could not be built. Try another shape or font.'); }
  busy = false;
}
function report() {
  const s = built.size, bar = design().mount === 'bar' ? ' plus the bar' : '';
  $('#size').textContent = `${Math.round(s.w)} x ${Math.round(s.h)} x ${s.t.toFixed(1)} mm${bar}`;
  const c = built.checks.find(x => x.level === 'stop') || built.checks[0];
  $('#notes').innerHTML = c ? `<div class="note ${c.level}"><span>${esc(c.text)}</span>${FIXES[c.code] ? `<button type="button" data-act="fix" data-code="${c.code}">Fix it</button>` : ''}</div>` : '';
}
const FIXES = {
  small: [{ font: 'oswald' }, { size: 'l' }, { iconPos: 'none' }, { size: 'l', font: 'oswald' }, { size: 'l', font: 'oswald', iconPos: 'none' }],
  thin: [{ font: 'archivo' }, { size: 'l' }, { size: 'l', font: 'archivo' }, { size: 'l', font: 'archivo', iconPos: 'none' }],
  glyph: [{ font: 'montserrat' }, { font: 'archivo' }, { font: 'rubik' }], team: [{ size: 'l' }, { size: 'l', iconPos: 'none' }, { layout: 'banner', size: 'l' }], digits: [{ size: 'l' }],
  magnet: [{ magnet: '10x2' }, { magnet: '8x3' }, { size: 'l' }], three: [{ count: 2 }], bar: [{ size: 'm', shape: 'rounded' }],
};
async function fix(code) {
  const now = built.checks.length;
  for (const f of FIXES[code]) {
    const b = await ask('build', { d: clean({ ...design(), ...f }) });
    if (!b.checks.some(c => c.code === code) && b.checks.length < now) { change(() => Object.assign(styleOf(), f), true); return toast('Fixed. The look changed a little.'); }
  }
  toast(code === 'team' ? 'Shorten the second line and it will print well.' : 'Try a shorter name, or a nickname.');
}

// ---------- changes and undo ----------
let before = null;
function change(fn, undo) {
  if (undo) before = structuredClone({ doc, on });
  fn(); on = Math.min(on, doc.people.length - 1); plan = null;
  history.replaceState(null, '', '#d=' + pack(doc)); store.set('last', pack(doc));
  render(); preview();
}
let toastTimer;
function toast(text, undo = !!before) {
  $('#toast').innerHTML = `<span>${esc(text)}</span>${undo && before ? '<button type="button" data-act="undo">Undo</button>' : ''}`; $('#toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('#toast').classList.remove('on'); before = null; }, 6000);
}

// ---------- pieces of the panel ----------
const press = (key, val, now, inner, cls = 'tile') => `<button type="button" class="${cls}" data-set="${key}" data-val="${esc(val)}" aria-pressed="${String(now) === String(val)}">${inner}</button>`;
const seg = (key, now, list) => `<div class="seg" role="group">${list.map(([v, l]) => press(key, v, now, l, '')).join('')}</div>`;
const dot = f => `<i style="--c:${f.hex}" title="${esc(f.label)}"></i>`;
const swatches = (key, now, none) => `<div class="swatches">${none ? press(key, '', now, none, 'plain" style="padding:4px 12px;font-size:13.5px') : ''}${FILAMENTS.map(f => `<button type="button" class="sw" style="--c:${f.hex}" data-set="${key}" data-val="${f.id}" aria-pressed="${now === f.id}" aria-label="${esc(f.label)}" title="${esc(f.label)}"></button>`).join('')}</div>`;
let icons = [], iconFind = '';
const iconSvg = i => `<svg viewBox="-520 -520 1040 1040" aria-hidden="true"><path fill-rule="evenodd" d="${i.p.map(c => 'M' + c.map(([x, y]) => x + ' ' + -y).join('L') + 'Z').join('')}"/></svg>`;

function nameStep() {
  const p = doc.people[on], d = design(), many = doc.people.length > 1, apron = /^apron/.test(d.icon) && d.iconPos !== 'none';
  const num = `<label class="field"><span>Number on the apron <small>optional: store, bay or badge number</small></span><input class="in" data-in="num" maxlength="5" inputmode="numeric" value="${esc(p.num)}" style="max-width:150px"></label>`;
  if (!many) return `<h2>Who is it for?</h2><p class="lede">Type a name and watch it appear on the tag. Everything else already has a good default.</p>
    <label class="field"><span>Name</span><input class="in big" data-in="name" maxlength="28" autocomplete="off" spellcheck="false" value="${esc(p.name)}"></label>
    <label class="field"><span>Team, department or title <small>optional</small></span><input class="in" data-in="team" maxlength="32" autocomplete="off" value="${esc(p.team)}"></label>
    ${apron ? num : ''}
    <label class="check"><input type="checkbox" data-check="upper" ${d.upper ? 'checked' : ''}><span>Use capital letters</span></label>
    <div class="block"><h3>Making tags for a whole crew?</h3><p class="hint">Paste the list once. Every tag shares the same look and prints together with one color change per plate.</p>${pasteBox()}</div>`;
  return `<h2>Your crew: ${doc.people.length} tags</h2><p class="lede">Select a row to see that tag. They all share one look.</p>
    <div class="crew">${doc.people.map((q, i) => `<div class="person ${i === on ? 'on' : ''}" data-row="${i}"><input class="in" data-in="name" data-i="${i}" maxlength="28" aria-label="Name ${i + 1}" placeholder="Name" value="${esc(q.name)}"><input class="in" data-in="team" data-i="${i}" maxlength="32" aria-label="Second line ${i + 1}" placeholder="Second line" value="${esc(q.team)}"><button type="button" class="x" data-act="drop" data-i="${i}" aria-label="Remove ${esc(q.name || 'this tag')}">&times;</button>${q.own ? `<p class="own">Has its own look. <button type="button" class="link" data-act="same" data-i="${i}">Match the crew</button></p>` : ''}</div>`).join('')}</div>
    <div class="acts"><button type="button" class="plain" data-act="add">Add a person</button><button type="button" class="plain" data-act="teamall">Give everyone this second line</button></div>
    ${apron ? num.replace('optional: store', 'for the selected tag: store') : ''}
    <label class="check"><input type="checkbox" data-check="upper" ${d.upper ? 'checked' : ''}><span>Use capital letters</span></label>
    <div class="block"><h3>Add more names</h3>${pasteBox()}</div>`;
}
const pasteBox = () => `<textarea class="in" id="paste" placeholder="Sam, Garden\nPriya, Pro Desk\nLuis, Freight" aria-label="List of names"></textarea><p class="hint" style="margin-top:7px">One person per line: name, then a comma and the second line. You can also paste two columns from Excel, or CrewTag links that people send you.</p><div class="acts"><button type="button" class="plain" data-act="paste">Add these names</button></div>`;

const thumb = key => `<span class="thumb" data-pic="${key}"></span>`;
function lookStep() {
  const d = design(), o = doc.people[on].own, contour = d.shape === 'contour';
  const q = iconFind.trim().toLowerCase(), found = icons.filter(i => !q || (i.label + ' ' + i.group).toLowerCase().includes(q)), groups = [...new Set(found.map(i => i.group))];
  return `<h2>Pick a look</h2><p class="lede">${o ? 'This tag has its own look, so changes here affect only this one.' : doc.people.length > 1 ? 'The look applies to the whole crew.' : 'Start with a theme, then change anything you like.'}</p>
  <div class="block"><h3>Theme</h3><div class="tiles">${THEMES.map(t => `<button type="button" class="tile" data-act="theme" data-id="${t.id}" aria-pressed="${d.theme === t.id}">${thumb('theme:' + t.id)}<span>${esc(t.label)}</span></button>`).join('')}</div></div>
  <div class="block"><h3>Shape</h3><div class="tiles">${Object.values(SHAPES).map(s => press('shape', s.id, d.shape, thumb('shape:' + s.id) + `<span>${s.label}</span>`)).join('')}</div></div>
  <div class="block"><h3>Size</h3><div class="tiles trio">${Object.values(SIZES).map(s => press('size', s.id, d.size, `<span>${s.label}</span><small>${contour ? 'Follows the name' : `${s.w} x ${s.h} mm`}<br>${s.note}</small>`)).join('')}</div></div>
  <div class="block"><h3>Lettering</h3><div class="tiles fonts">${FONTS.map(f => press('font', f.id, d.font, `<span class="sample" style="font-family:'tag-${f.id}'">${esc((d.upper ? d.name.toUpperCase() : d.name) || 'Name')}</span><span>${f.label}</span>`)).join('')}</div></div>
  <div class="block"><div class="row"><h3>Picture</h3>${seg('iconPos', d.iconPos, [['left', 'Left'], ['right', 'Right'], ['both', 'Both'], ['none', 'None']])}</div>
    ${d.iconPos === 'none' ? '' : `<input class="in" id="iconfind" type="search" style="margin-top:12px" placeholder="Search ${icons.length} pictures" aria-label="Search pictures" value="${esc(iconFind)}">
    ${groups.map(g => `<p class="group">${g}</p><div class="icons">${found.filter(i => i.group === g).map(i => `<button type="button" data-set="icon" data-val="${i.id}" aria-pressed="${d.icon === i.id}" aria-label="${esc(i.label)}" title="${esc(i.label)}">${iconSvg(i)}</button>`).join('')}</div>`).join('') || '<p class="hint" style="margin-top:12px">No picture matches that word.</p>'}`}</div>
  <div class="block"><h3>Colors</h3><div class="paint">
    <div><p>Frame <span>${filament(d.base).label}</span></p>${swatches('base', d.base)}</div>
    <div><p>Face <span>${filament(d.plate).label}</span></p>${swatches('plate', d.plate)}</div>
    <div><p>Letters <span>${filament(d.text).label}</span></p>${swatches('text', d.text)}</div>
    <div><p>Picture <span>${d.accent ? filament(d.accent).label + '. A fourth color adds changes on each layer' : 'Same as the letters, least waste'}</span></p>${swatches('accent', d.accent, 'Same as letters')}</div></div></div>
  <details ${note === 'more' ? 'open' : ''}><summary>More options</summary>
    <div class="block"><h3>How it is built</h3><div class="tiles two">${press('build', 'clip', d.build, '<span>Clip-in face</span><small>Frame and name print separately and snap together. Names can be swapped.</small>')}${press('build', 'solid', d.build, '<span>One piece</span><small>Nothing to assemble. The printer pauses for the magnets.</small>')}</div></div>
    ${d.build === 'clip' ? `<div class="block"><h3>Letters</h3><div class="tiles two">${press('finish', 'raised', d.finish, '<span>Raised</span><small>One color change for the whole plate. Least waste.</small>')}${press('finish', 'flush', d.finish, '<span>Flush</span><small>Perfectly smooth front. Several color changes, so more waste.</small>')}</div></div>` : ''}
    ${contour ? '' : `<div class="block"><h3>Second line</h3>${seg('layout', d.layout, Object.values(LAYOUTS).map(l => [l.id, l.id === 'classic' ? 'Under the name' : 'In a banner']))}</div><label class="check"><input type="checkbox" data-check="border" ${d.border ? 'checked' : ''}><span>Thin line around the edge</span></label>`}
  </details>`;
}

const pullBar = h => `<span class="pull"><i aria-hidden="true">${[1, 2, 3, 4].map(n => `<b class="${n <= h.level ? 'on' : ''}"></b>`).join('')}</i>${h.text}</span>`;
function backStep() {
  const d = design(), n = doc.people.length, pairs = d.count, need = n * pairs * 2, m = MAGNETS.find(x => x.id === d.magnet);
  return `<h2>How should it hold on?</h2><p class="lede">Magnets leave no pinholes. The tag carries one set and a small backer goes behind the shirt.</p>
  <div class="block"><div class="tiles one">${Object.values(MOUNTS).map(x => press('mount', x.id, d.mount, `<span>${x.label}</span><small>${x.note}.</small>`)).join('')}</div></div>
  ${d.mount === 'magnets' ? `<div class="block"><h3>Magnet size</h3><p class="hint">Diameter x thickness. If you are buying some, get 10 x 2 mm: strong enough for an apron and still a thin tag.</p><div class="tiles two">${MAGNETS.map(x => press('magnet', x.id, d.magnet, `<span class="top-line"><span>${pretty(x.id)}</span>${x.best ? '<span class="badge">Best pick</span>' : ''}</span>${pullBar(hold(x.d, x.t, pairs))}`, 'tile mag')).join('')}${press('magnet', 'custom', d.magnet, '<span>Another size</span><small>Type what you have</small>')}</div>
    ${d.magnet === 'custom' ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px"><label class="field"><span>Diameter, mm</span><input class="in" data-num="md" type="number" min="4" max="15" step="0.5" value="${d.md}"></label><label class="field"><span>Thickness, mm</span><input class="in" data-num="mt" type="number" min="1" max="5" step="0.5" value="${d.mt}"></label></div><p style="margin-top:10px">${pullBar(hold(d.md, d.mt, pairs))}</p>` : ''}
    <p class="hint" style="margin-top:12px">Strength is calculated for N35 magnets through one layer of shirt. A thick apron holds less.</p></div>
  <div class="block"><h3>Magnets in the tag</h3>${seg('count', d.count, [[2, 'Two'], [3, 'Three, for heavy aprons']])}</div>
  <label class="check"><input type="checkbox" data-check="backer" ${d.backer ? 'checked' : ''}><span>Print the backer too</span></label>
  <div class="buy"><h3>What to buy</h3><p><strong>${need} magnets, ${m ? pretty(m.id) : `${d.md} x ${d.mt} mm`}, grade N35 or stronger.</strong> That is ${pairs * 2} per tag: ${pairs} in the tag, ${pairs} in the backer.${m?.sku ? ` Bambu Lab sells them in packs of 20 as ${m.sku}, so ${Math.ceil(need / 20)} pack${need > 20 ? 's' : ''} will do.` : ''}</p></div>
  <p class="care"><strong>Keep small magnets away from children and pets.</strong> Swallowing two is a medical emergency. Anyone with a pacemaker or other implant should use the pin or tape back instead.</p>` : ''}
  ${d.mount === 'bar' ? `<div class="buy"><h3>What to buy</h3><p><strong>${n} magnetic badge holder${n > 1 ? 's' : ''}, about 45 x 13 mm, with a sticky back.</strong> Office supply shops sell them for name badges. Stick it on the outline printed on the back of the tag.</p></div><p class="care"><strong>Pacemaker or other implant?</strong> Use the pin or tape back instead.</p>` : ''}
  ${d.mount === 'flat' ? '<div class="buy"><h3>What to buy</h3><p><strong>A stick-on bar pin, or strong double-sided tape.</strong> The back is flat, with an outline that shows where it goes.</p></div>' : ''}`;
}

const plateSvg = (p, slots, bed) => `<svg viewBox="0 0 ${bed[0]} ${bed[1]}" aria-hidden="true">${p.items.map(i => { const c = i.slots.map(s => slots[s - 1].hex), y = bed[1] - i.y - i.h / 2; return `<rect x="${i.x - i.w / 2}" y="${y}" width="${i.w}" height="${i.h}" rx="5" fill="${c[0]}" stroke="#6d777b"/>${c.length > 1 ? `<rect x="${i.x - i.w * 0.36}" y="${y + i.h * 0.36}" width="${i.w * 0.72}" height="${i.h * 0.28}" rx="3" fill="${c[1]}"/>` : ''}`; }).join('')}</svg>`;
const mins = m => (m < 60 ? `${Math.max(5, Math.round(m / 5) * 5)} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60 / 5) * 5} min`);
const list = a => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1));

function printStep() {
  const d = design(), P = printer(), n = doc.people.length, dual = P?.dual;
  let out = `<h2>${n > 1 ? `Print ${n} tags` : 'Print it'}</h2><p class="lede">You get one file with everything laid out and colored.</p>
  <div class="block"><div class="seg" role="group"><button type="button" data-shop="who" data-val="me" aria-pressed="${shop.who === 'me'}">I have a printer</button><button type="button" data-shop="who" data-val="other" aria-pressed="${shop.who === 'other'}">Someone prints it for me</button></div></div>`;
  if (shop.who === 'other') return out + `<div class="block"><h3>Send them this link</h3><p>It opens this exact design on their screen, ready to download. They can paste links from several people into one print.</p><div class="acts"><button type="button" class="main" data-act="link">Copy link</button></div><p class="hint" style="margin-top:12px">Names travel inside the link itself. Nothing is stored on a server.</p></div>`;
  out += `<label class="field"><span>Which printer?</span><select class="in" id="printer"><option value="">Choose a printer</option>${[...printers, STL].map(p => `<option value="${p.id}" ${p.id === shop.printer ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select></label>`;
  if (!P) return out + `<p class="hint" style="margin-top:12px">Not sure? The model name is on the front or the back of the printer, and in Bambu Studio at the top left.</p>` + credits();
  if (P !== STL) out += `<div class="block"><h3>How do you change colors?</h3><div class="seg" role="group"><button type="button" data-shop="ams" data-val="1" aria-pressed="${shop.ams}">AMS does it</button><button type="button" data-shop="ams" data-val="" aria-pressed="${!shop.ams}">By hand, one spool</button></div>
    ${dual && shop.ams ? `<label class="field"><span>Color on the right nozzle <small>${P.id === 'x2d' ? 'the outside spool' : 'so changes waste nothing'}</small></span><select class="in" id="spool"><option value="">Choose for me</option>${FILAMENTS.map(f => `<option value="${f.id}" ${shop.spool === f.id ? 'selected' : ''}>${f.label}</option>`).join('')}</select></label>` : ''}</div>`;
  out += '<div class="block" id="plan">' + planBlock(P) + '</div>';
  return out + howTo(d, P) + credits();
}
function planBlock(P) {
  if (!plan) return '<p class="wait">Laying out the plates</p>';
  const g = plan.plates.reduce((a, p) => a + p.grams, 0), w = plan.plates.reduce((a, p) => a + p.waste, 0), t = plan.plates.reduce((a, p) => a + p.minutes, 0), bad = plan.checks.map((c, i) => [c[0], i]).filter(c => c[0]);
  const where = s => (plan.dual && plan.slots.length > 1 ? (plan.map[s - 1] === 2 ? ' (right nozzle)' : ' (left nozzle)') : '');
  const hand = plan.plates.some(p => p.needsAms) && P !== STL;
  return `${bad.length && doc.people.length > 1 ? `<p class="care" style="margin:0 0 14px"><strong>${bad.length} tag${bad.length > 1 ? 's need' : ' needs'} a look before printing.</strong> ${bad.slice(0, 4).map(([c, i]) => `<button type="button" class="link" data-act="visit" data-i="${i}">${esc(doc.people[i].name || 'Blank tag')}</button>`).join(', ')}</p>` : ''}
  ${hand ? '<p class="care" style="margin:0 0 14px"><strong>This design needs an AMS.</strong> To change colors by hand, choose raised letters and keep the picture the same color as the letters.</p>' : ''}
  <h3>${plan.plates.length === 1 ? 'One plate' : plan.plates.length + ' plates'}</h3><div class="plates">${plan.plates.map((p, i) => `<div class="plate">${plateSvg(p, plan.slots, P.bed)}<div><h4>${i + 1}. ${esc(p.name)}</h4><p><span class="dots">${p.slots.map(s => dot(plan.slots[s - 1])).join('')}</span>${list(p.slots.map(s => esc(plan.slots[s - 1].label) + where(s)))}</p><p>About ${mins(p.minutes)} and ${Math.max(1, Math.round(p.grams))} g. ${p.pauses.length ? 'Pauses for you ' + (p.pauses.length > 1 ? p.pauses.length + ' times' : 'once') + '.' : p.changes ? (p.changes === 1 ? 'One color change.' : p.changes + ' color changes.') : 'No color changes.'}</p></div></div>`).join('')}</div>
  <div class="totals"><div><b>${Math.round(g)} g</b><span>plastic, about $${(g * 0.02).toFixed(2)}</span></div><div><b>${mins(t)}</b><span>printing time</span></div><div><b>${w < 0.05 ? 'None' : w.toFixed(1) + ' g'}</b><span>purged color</span></div></div>
  <p class="hint" style="margin-top:9px">Estimates at $20 a kilo, before the printer's own warm-up. Bambu Studio shows exact numbers after slicing.</p>`;
}
function howTo(d, P) {
  const bambu = P !== STL, clip = d.build === 'clip', mag = d.mount === 'magnets', show = (v, t) => `<button type="button" class="link" data-act="pose" data-v="${v}">${t}</button>`;
  const file = bambu
    ? `<li><div><strong>Open the file</strong>Double-click it. Bambu Studio opens with every plate laid out. It is free from bambulab.com.</div></li><li><div><strong>Check the colors</strong>Press the sync button beside Filament so the list matches the spools in your printer.</div></li><li><div><strong>Slice and print</strong>Press Slice all, then print one plate at a time. No supports, no brim.${!shop.ams ? ' When the printer pauses, load the color shown above and press resume.' : ''}${!clip && mag ? ' When it pauses for the magnets, press them in flat, then resume.' : ''}</div></li>`
    : `<li><div><strong>Unzip the folder</strong>Each plate has its own folder, and each color is its own STL file.</div></li><li><div><strong>Load the parts of one tag together</strong>Your slicer will ask if they belong to one object. Say yes, then give each part its color.</div></li><li><div><strong>Print at 0.2 mm layers</strong>PLA, two walls, no supports, no brim.</div></li>`;
  const back = mag && d.backer ? `<li><div><strong>Add the backer</strong>Hold the backer against the back of the tag and drop its magnets in. If one jumps out, turn it over. That is how you get the poles right every time. ${show('step4', 'Show me')}</div></li>` : d.mount === 'bar' ? '<li><div><strong>Stick on the magnet bar</strong>Line it up with the outline on the back.</div></li>' : d.mount === 'flat' ? '<li><div><strong>Stick on the pin or tape</strong>Line it up with the outline on the back.</div></li>' : '';
  const build = clip ? `${mag ? `<li><div><strong>Drop the magnets into the frame</strong>Any way up. Press until they sit flat. ${show('step1', 'Show me')}</div></li>` : ''}<li><div><strong>Tuck one end of the face under the lip</strong>${show('step2', 'Show me')}</div></li><li><div><strong>Press the other end until it clicks</strong>The face traps the magnets, so the tag needs no glue. ${show('step3', 'Show me')}</div></li>${back}<li><div><strong>New name later?</strong>Push a pen through the hole marked PUSH and the face pops out. Print only a new face.</div></li>` : back;
  return `<div class="block"><h3>Then what?</h3><ol class="how">${file}</ol></div>${build ? `<div class="block"><h3>Put it together</h3><ol class="how">${build}</ol></div>` : ''}
  ${clip ? `<div class="block"><h3>First time on this printer?</h3><p class="hint" style="margin:0 0 11px">Print the small fit test first. It has the same clip and one magnet pocket. If the face will not snap in, choose Loose. If it rattles, choose Snug.</p><div class="acts" style="margin:0;align-items:center">${seg('fit', d.fit, [['snug', 'Snug'], ['normal', 'Normal'], ['loose', 'Loose']])}<button type="button" class="plain" data-act="fit">Download fit test</button></div></div>` : ''}`;
}
const credits = () => `<p class="credits">Fan-made and not affiliated with any store or brand. Names stay in your browser. Built with Manifold, three.js and opentype.js, Phosphor icons and open-license fonts. <a href="credits.txt">Credits and licenses</a></p>`;

// ---------- drawing the panel ----------
const STEPS = ['Name', 'Look', 'Back', 'Print'], PAGES = [nameStep, lookStep, backStep, printStep];
function render() {
  const body = $('#body'), top = body.scrollTop, a = document.activeElement, key = a?.dataset && body.contains(a) ? (a.id ? '#' + a.id : ['in', 'set', 'act', 'check', 'num', 'shop'].filter(k => a.dataset[k] !== undefined).map(k => `[data-${k}="${a.dataset[k]}"]${a.dataset.val !== undefined ? `[data-val="${a.dataset.val}"]` : ''}${a.dataset.i ? `[data-i="${a.dataset.i}"]` : ''}${a.dataset.id ? `[data-id="${a.dataset.id}"]` : ''}`)[0]) : null;
  $('#steps').innerHTML = STEPS.map((s, i) => `<button type="button" data-step="${i}" ${i === step ? 'aria-current="step"' : ''}><b>${i + 1}</b>${s}</button>`).join('');
  const paste = $('#paste')?.value; body.innerHTML = PAGES[step](); if (paste && $('#paste')) $('#paste').value = paste;
  body.scrollTop = top; if (key) body.querySelector(key)?.focus({ preventScroll: true });
  const P = printer(), n = doc.people.length, stop = built?.checks.some(c => c.level === 'stop');
  $('#next').innerHTML = step < 3 ? `<button type="button" class="main" data-step="${step + 1}">Next: ${STEPS[step + 1]}</button>` : shop.who === 'other' ? '' : `<button type="button" class="main" data-act="download" ${stop || (P && !plan) ? 'disabled' : ''}>${!P ? 'Choose a printer first' : P === STL ? 'Download STL files' : `Download print file${n > 1 ? ` for ${n} tags` : ''}`}</button>`;
  $$('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view));
  if (step === 1) pictures(); if (step === 3 && shop.who === 'me' && P && !plan) layPlates();
}
const go = n => { step = n; iconFind = ''; note = ''; $('#body').scrollTop = 0; render(); $('#body').scrollTop = 0; look(n === 2 ? 'back' : 'front'); if (n === 1) loadFonts(); };
const look = v => { view = v; stage.go(v); $$('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === v)); };

let fontsOn = false;
function loadFonts() { if (fontsOn) return; fontsOn = true; for (const f of FONTS) { const u = new URL('../data/fonts/' + f.file, import.meta.url); const face = new FontFace('tag-' + f.id, `url("${u}")`); document.fonts.add(face); face.load().catch(() => {}); } }

const themed = (d, t) => ({ ...d, theme: t.id, base: t.base, plate: t.plate, text: t.text, font: t.font, accent: '', icon: t.icon });
const pics = new Map(); let picRun = 0;
function draw(el, p, d) { const c = k => filament(k).hex; el.innerHTML = `<svg viewBox="${-p.w / 2 - 1} ${-p.h / 2 - 1} ${p.w + 2} ${p.h + 2}" aria-hidden="true"><path d="${p.outer}" fill="${c(d.base)}"/><path d="${p.open}" fill="${c(d.plate)}" stroke="rgba(0,0,0,.22)" stroke-width=".35"/><path d="${p.letters}" fill="${c(d.text)}" fill-rule="evenodd"/>${p.accent ? `<path d="${p.accent}" fill="${c(d.accent)}" fill-rule="evenodd"/>` : ''}</svg>`; }
async function pictures() {
  const run = ++picRun, d = design();
  for (const el of $$('[data-pic]')) {
    const [kind, id] = el.dataset.pic.split(':'), x = clean(kind === 'theme' ? themed(d, THEMES.find(t => t.id === id)) : { ...d, shape: id }), key = JSON.stringify({ ...x, base: 0, plate: 0, text: 0, theme: 0, magnet: 0, mount: 0, build: 0, finish: 0 });
    if (!pics.has(key)) { let p; try { [p] = await ask('pics', { list: [x] }); } catch { return; } if (pics.size > 300) pics.clear(); pics.set(key, p); }
    if (run !== picRun) return; if (el.isConnected) draw(el, pics.get(key), x);
  }
}
let planRun = 0;
async function layPlates() {
  const run = ++planRun, P = printer();
  try { const p = await ask('job', { tags: doc.people.map((_, i) => design(i)), printer: P, opts: P === STL ? { ams: true } : opts(), want: 'plan' }); if (run !== planRun || !p) return; plan = p; if (step === 3) render(); } catch (e) { console.error(e); toast('The plates could not be laid out. Reload and try again.'); }
}

// ---------- downloads ----------
function save(bytes, name, type) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([bytes], { type })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); }
const fileName = () => 'CrewTag-' + (doc.people.length > 1 ? doc.people.length + '-tags' : (design().name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'tag'));
async function download(fit) {
  const P = printer(); if (!P) { $('#printer')?.focus(); return toast('Choose a printer first.', false); }
  const stl = P === STL, name = fit ? 'CrewTag-fit-test' : fileName(), b = $('#next .main'); if (b) { b.disabled = true; b.textContent = 'Building the file'; }
  try {
    const bytes = await ask('job', { tags: fit ? [design()] : doc.people.map((_, i) => design(i)), printer: P, opts: stl ? { ams: true } : opts(), want: stl ? 'stl' : '3mf', title: name, fit, readme: README });
    save(bytes, name + (stl ? '.zip' : '.3mf'), stl ? 'application/zip' : 'model/3mf'); before = null; toast(`${name}${stl ? '.zip' : '.3mf'} is in your downloads folder.`);
  } catch (e) { console.error(e); toast('The file could not be built. Reload the page and try again.'); }
  render();
}
const README = `CrewTag name tags\r\n\r\nEach folder is one plate. Each color is its own STL file.\r\n1. Load all parts of one tag together and say yes when the slicer asks if they are one object.\r\n2. Give each part its color. The file name says which.\r\n3. Print at 0.2 mm layers in PLA, two walls, no supports, no brim.\r\n4. Drop the magnets into the frame, tuck one end of the face under the lip, press the other end until it clicks.\r\n5. Hold the backer against the back of the tag and drop its magnets in. If one jumps out, turn it over.\r\n\r\nKeep small magnets away from children, pets and medical implants.\r\n`;

// ---------- lists ----------
function addList(text) {
  const add = []; let bad = 0;
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim(); if (!l) continue;
    const m = l.match(/#d=([\w-]+)/);
    if (m) { try { const g = unpack(m[1]); for (const p of g.people) add.push({ ...p, own: p.own || g.look }); } catch { bad++; } continue; }
    const c = (l.includes('\t') ? l.split('\t') : l.split(/[,;]/)).map(s => s.trim());
    if (!add.length && /^(first )?name$/i.test(c[0])) continue; // heading row from a spreadsheet
    const p = clean({ name: c[0], team: c[1] || '', num: /^\d{1,5}$/.test(c[2] || '') ? c[2] : '' }); add.push({ name: p.name, team: p.team, num: p.num });
  }
  if (!add.length) return toast(bad ? 'That link is not complete. Ask for it again.' : 'Type or paste at least one name first.', false);
  const only = doc.people.length === 1 && !doc.people[0].own && ['', DEFAULT.name].includes(doc.people[0].name), room = 60 - (only ? 0 : doc.people.length), take = add.slice(0, room);
  $('#paste').value = '';
  change(() => { const at = only ? 0 : doc.people.length; if (only) doc.people = take; else doc.people.push(...take); on = at; }, true);
  $('#body').scrollTop = 0;
  toast(add.length > room ? `Added ${take.length}. One print job holds up to 60 tags.` : `Added ${take.length} tag${take.length > 1 ? 's' : ''}.${bad ? ` ${bad} link${bad > 1 ? 's were' : ' was'} not complete.` : ''}`);
}

// ---------- clicks and typing ----------
const same = () => { const s = styleOf(); s.theme = THEMES.find(t => t.base === s.base && t.plate === s.plate && t.text === s.text && t.font === s.font && !s.accent)?.id || ''; }; // which theme these colors belong to, if any
const acts = {
  async link() { try { await navigator.clipboard.writeText(shareUrl()); toast('Link copied. It opens this exact design.', false); } catch { prompt('Copy this link', shareUrl()); } },
  reset() { change(() => { doc = fresh(); on = 0; step = 0; }, true); look('front'); toast('Back to the start.'); },
  undo() { if (before) { const b = before; before = null; change(() => { doc = b.doc; on = b.on; }); } $('#toast').classList.remove('on'); },
  fix: b => fix(b.dataset.code), theme: b => change(() => Object.assign(styleOf(), themed(styleOf(), THEMES.find(t => t.id === b.dataset.id)))),
  add() { change(() => { doc.people.push({ name: '', team: doc.people[on].team, num: '' }); on = doc.people.length - 1; }); $(`[data-in="name"][data-i="${on}"]`)?.focus(); },
  drop(b) { const i = +b.dataset.i; change(() => { doc.people.splice(i, 1); if (on > i) on--; }, true); toast('Removed.'); },
  same: b => change(() => { delete doc.people[+b.dataset.i].own; }), teamall: () => { change(() => { const t = doc.people[on].team; doc.people.forEach(p => { p.team = t; }); }, true); toast('Same second line for everyone.'); },
  paste: () => addList($('#paste').value), pose: b => { view = ''; stage.go(b.dataset.v); $$('#views button').forEach(x => x.setAttribute('aria-pressed', 'false')); if (innerWidth < 861) $('#view').scrollIntoView({ block: 'nearest' }); },
  visit(b) { on = +b.dataset.i; go(0); preview(); }, download: () => download(false), fit: () => download(true),
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
  if (s.view) return look(s.view);
  if (s.step) return go(+s.step);
  if (s.act) return acts[s.act]?.(b);
  if (s.shop) { shop[s.shop] = s.shop === 'ams' ? !!s.val : s.val; store.set('shop', JSON.stringify(shop)); plan = null; return render(); }
  if (s.set) change(() => { const o = styleOf(), k = s.set; o[k] = k === 'count' ? +s.val : s.val; if (k === 'magnet' && s.val === 'custom') { const d = design(); o.md = d.md; o.mt = d.mt; } if (['base', 'plate', 'text', 'accent', 'font'].includes(k)) same(); });
});
document.addEventListener('input', e => {
  const t = e.target, s = t.dataset;
  if (s.in) { const i = s.i ? +s.i : on; doc.people[i][s.in] = t.value; on = i; plan = null; history.replaceState(null, '', '#d=' + pack(doc)); store.set('last', pack(doc)); return preview(); }
  if (s.num) { const v = parseFloat(t.value); if (v > 0) { styleOf()[s.num] = v; preview(); } return; }
  if (t.id === 'iconfind') { iconFind = t.value; const at = t.selectionStart; render(); const f = $('#iconfind'); f.focus(); f.setSelectionRange(at, at); }
});
document.addEventListener('change', e => {
  const t = e.target, s = t.dataset;
  if (s.check) return change(() => { styleOf()[s.check] = t.checked; });
  if (s.num) return change(() => { styleOf()[s.num] = design()[s.num]; });
  if (t.id === 'printer' || t.id === 'spool') { shop[t.id] = t.value; store.set('shop', JSON.stringify(shop)); plan = null; render(); }
});
document.addEventListener('focusin', e => { const i = e.target.dataset?.i; if (e.target.dataset?.in && i && +i !== on) { on = +i; $$('.person').forEach((p, j) => p.classList.toggle('on', j === on)); preview(); } });
document.addEventListener('toggle', e => { if (e.target.matches?.('details')) note = e.target.open ? 'more' : ''; }, true);
addEventListener('hashchange', () => { const m = location.hash.match(/^#d=([\w-]+)/); if (m && m[1] !== pack(doc)) load(m[1]); });

function load(code) { try { doc = unpack(code); on = 0; plan = null; render(); preview(); return true; } catch { toast('That link is not complete, so this is a fresh start.', false); return false; } }

// ---------- start ----------
try { const s = JSON.parse(store.get('shop') || 'null'); if (s) shop = { printer: String(s.printer || ''), ams: s.ams !== false, spool: FILAMENTS.some(f => f.id === s.spool) ? s.spool : '', who: s.who === 'other' ? 'other' : 'me' }; } catch { /* start clean */ }
const given = location.hash.match(/^#d=([\w-]+)/)?.[1], last = store.get('last');
if (!(given && load(given)) && last) { try { doc = unpack(last); } catch { /* start clean */ } }
const base = new URL('../data/', import.meta.url);
[icons, printers] = await Promise.all(['icons.json', 'printers/index.json'].map(async p => (await fetch(new URL(p, base))).json()));
render(); stage.jump('apart'); await preview(); setTimeout(() => look('front'), 500); // the tag snaps together as the page opens
