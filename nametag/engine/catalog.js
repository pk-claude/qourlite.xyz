// CrewTag catalog: every size, theme, font, magnet and rule in one place.
// The MakerWorld file (makerworld/crewtag.scad) uses the same numbers, so parts from either one fit together.

export const SIZES = {
  s: { id: 's', label: 'Slim', w: 70, h: 24, note: 'Name only, or a short second line' },
  m: { id: 'm', label: 'Standard', w: 76, h: 32, note: 'The everyday size' },
  l: { id: 'l', label: 'Large', w: 90, h: 40, note: 'Long names and big icons' },
};

export const SHAPES = {
  rounded: { id: 'rounded', label: 'Rounded' },
  pill: { id: 'pill', label: 'Pill' },
  plaque: { id: 'plaque', label: 'Plaque' },
  ticket: { id: 'ticket', label: 'Ticket' },
  barrel: { id: 'barrel', label: 'Barrel' },
  contour: { id: 'contour', label: 'Cut to name' },
};

export const LAYOUTS = {
  classic: { id: 'classic', label: 'Classic' },
  banner: { id: 'banner', label: 'Banner' },
};

// cap = height of a capital H as a share of the font size. pmm = the exact name in MakerWorld's customizer.
export const FONTS = [
  { id: 'archivo', label: 'Bold', file: 'archivo.ttf', cap: 0.688, pmm: 'Archivo Black' },
  { id: 'oswald', label: 'Condensed', file: 'oswald.ttf', cap: 0.81, pmm: 'Oswald:style=Bold' },
  { id: 'anton', label: 'Poster', file: 'anton.ttf', cap: 0.859, pmm: 'Anton' },
  { id: 'stencil', label: 'Stencil', file: 'stencil.ttf', cap: 0.688, pmm: 'Saira Stencil One' },
  { id: 'russo', label: 'Industrial', file: 'russo.ttf', cap: 0.7, pmm: 'Russo One' },
  { id: 'slab', label: 'Slab', file: 'slab.ttf', cap: 0.711, pmm: 'Roboto Slab:style=ExtraBold' },
  { id: 'montserrat', label: 'Modern', file: 'montserrat.ttf', cap: 0.7, pmm: 'Montserrat:style=ExtraBold' },
  { id: 'rubik', label: 'Soft', file: 'rubik.ttf', cap: 0.7, pmm: 'Rubik:style=Bold' },
  { id: 'lilita', label: 'Friendly', file: 'lilita.ttf', cap: 0.701, pmm: 'Lilita One' },
  { id: 'titan', label: 'Chunky', file: 'titan.ttf', cap: 0.71, pmm: 'Titan One' },
  { id: 'luckiest', label: 'Comic', file: 'luckiest.ttf', cap: 0.702, pmm: 'Luckiest Guy' },
  { id: 'marker', label: 'Marker', file: 'marker.ttf', cap: 0.74, pmm: 'Permanent Marker' },
  { id: 'lobster', label: 'Script', file: 'lobster.ttf', cap: 0.75, pmm: 'Lobster' },
];
export const SMALL_FONT = 'montserrat'; // second line
export const NUMBER_FONT = 'oswald'; // number on the apron

// Bambu PLA Basic colors
export const FILAMENTS = [
  { id: 'black', label: 'Black', hex: '#101010' },
  { id: 'white', label: 'Jade White', hex: '#FFFFFF' },
  { id: 'orange', label: 'Orange', hex: '#FF6A13' },
  { id: 'pumpkin', label: 'Pumpkin Orange', hex: '#FF9016' },
  { id: 'yellow', label: 'Yellow', hex: '#F4EE2A' },
  { id: 'gold', label: 'Gold', hex: '#E4BD68' },
  { id: 'red', label: 'Red', hex: '#C12E1F' },
  { id: 'pink', label: 'Pink', hex: '#F55A74' },
  { id: 'purple', label: 'Purple', hex: '#5E43B7' },
  { id: 'blue', label: 'Blue', hex: '#0A2989' },
  { id: 'cyan', label: 'Cyan', hex: '#0086D6' },
  { id: 'turquoise', label: 'Turquoise', hex: '#00B1B7' },
  { id: 'green', label: 'Bambu Green', hex: '#00AE42' },
  { id: 'mistletoe', label: 'Mistletoe Green', hex: '#3F8E43' },
  { id: 'brown', label: 'Cocoa Brown', hex: '#6F5034' },
  { id: 'beige', label: 'Beige', hex: '#F7E6DE' },
  { id: 'silver', label: 'Silver', hex: '#A6A9AA' },
  { id: 'gray', label: 'Gray', hex: '#8E9089' },
];

// base = frame and backer, plate = the clip-in face, text = everything raised on it
export const THEMES = [
  { id: 'apron', label: 'Orange Apron', base: 'black', plate: 'orange', text: 'white', font: 'archivo', icon: 'apron', group: 'Everyday' },
  { id: 'primer', label: 'Fresh Primer', base: 'orange', plate: 'white', text: 'black', font: 'oswald', icon: 'paint-roller', group: 'Everyday' },
  { id: 'night', label: 'Night Crew', base: 'black', plate: 'black', text: 'orange', font: 'stencil', icon: 'crossed', group: 'Everyday' },
  { id: 'chalk', label: 'Chalkboard', base: 'black', plate: 'black', text: 'white', font: 'marker', icon: 'hammer', group: 'Everyday' },
  { id: 'blueprint', label: 'Blueprint', base: 'white', plate: 'blue', text: 'white', font: 'russo', icon: 'ruler', group: 'Everyday' },
  { id: 'garden', label: 'Garden Center', base: 'mistletoe', plate: 'white', text: 'mistletoe', font: 'lilita', icon: 'plant', group: 'Everyday' },
  { id: 'caution', label: 'Caution', base: 'black', plate: 'yellow', text: 'black', font: 'anton', icon: 'hard-hat', group: 'Everyday' },
  { id: 'frost', label: 'Winter Frost', base: 'blue', plate: 'white', text: 'blue', font: 'rubik', icon: 'snowflake', group: 'Seasonal' },
  { id: 'evergreen', label: 'Evergreen', base: 'red', plate: 'mistletoe', text: 'white', font: 'lobster', icon: 'tree-evergreen', group: 'Seasonal' },
  { id: 'spooky', label: 'Spooky', base: 'orange', plate: 'black', text: 'orange', font: 'luckiest', icon: 'ghost', group: 'Seasonal' },
  { id: 'lucky', label: 'Lucky', base: 'white', plate: 'green', text: 'white', font: 'titan', icon: 'clover', group: 'Seasonal' },
  { id: 'service', label: 'Service Star', base: 'red', plate: 'blue', text: 'white', font: 'slab', icon: 'vet-star', group: 'Seasonal' },
];

export const MOUNTS = {
  magnets: { id: 'magnets', label: 'Round magnets', note: 'Drop in, no glue on the tag side' },
  bar: { id: 'bar', label: 'Ready-made magnet bar', note: 'Stick-on 45 x 13 mm badge magnet. Thinnest tag' },
  flat: { id: 'flat', label: 'Pin or tape', note: 'Flat back for a stick-on pin or tape' },
};

// Sizes sold in packs of 20 in Bambu's store, all N35 (checked December 2026).
export const MAGNETS = [
  { id: '10x2', d: 10, t: 2, sku: 'CA016', best: true },
  { id: '12x2', d: 12, t: 2, sku: 'CA017' },
  { id: '10x3', d: 10, t: 3, sku: 'CA009' },
  { id: '8x3', d: 8, t: 3, sku: 'CA008' },
  { id: '8x2', d: 8, t: 2, sku: 'CA005' },
  { id: '6x3', d: 6, t: 3, sku: 'CA007' },
  { id: '6x2', d: 6, t: 2, sku: 'CA004' },
  { id: '10x1', d: 10, t: 1, sku: null },
];

// Everything in millimetres. Every height is a multiple of the 0.2 mm layer.
export const MECH = {
  layer: 0.2,
  rim: 2.4, // visible frame width
  skin: 0.4, // plastic between magnet and fabric
  plate: 1.2, // clip-in face
  raise: 1.0, // letters above the face
  rimAbove: 0.8, // frame above the face
  lipOver: 0.9, // how far the end lips reach over the pocket
  lipStart: 0.3, // height above the pocket floor where the lip slope starts
  tab: 0.6, // how far the face reaches under each end lip
  tabShort: 0.45, // same, for faces under 52 mm
  band: 0.4, // full-width band at the bottom of the face, then a 45 degree bevel
  side: { snug: 0.15, normal: 0.2, loose: 0.3 }, // gap at the long sides
  magnetRib: { snug: -0.15, normal: -0.05, loose: 0.1 }, // rib circle minus magnet diameter
  magnetGap: 0.4, // pocket wall minus magnet diameter
  magnetDepth: 0.2, // pocket depth minus magnet thickness
  pad: 0.4, // raised pads that press the face up against the lips so it cannot rattle
  hole: 5, // push-out hole
  spacing: 40, // magnet centres on every frame size, so any backer fits any tag
  spacingSmall: 26, // short cut-to-name tags
  flatFloor: 1.0, // floor when there are no magnets inside
  inlay: 0.8, // depth of flush lettering
};

export const DEFAULT = {
  v: 1, name: 'ALEX', team: 'GARDEN', num: '', upper: true,
  size: 'm', shape: 'rounded', layout: 'classic', font: 'archivo', theme: 'apron',
  base: 'black', plate: 'orange', text: 'white', accent: '',
  icon: 'apron', iconPos: 'left', border: true,
  build: 'clip', finish: 'raised', mount: 'magnets', magnet: '10x2', md: 10, mt: 2, count: 2, backer: true, fit: 'normal',
};

export const filament = id => FILAMENTS.find(f => f.id === id) || FILAMENTS[0];
export const fontById = id => FONTS.find(f => f.id === id) || FONTS[0];
export const themeById = id => THEMES.find(t => t.id === id) || THEMES[0];

// Millimetres cubed pushed out when changing from one color to another: dark to light needs the most.
export function purge(from, to) {
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const chroma = ([r, g, b], cap = 1) => { const v = Math.max(r, g, b), d = v - Math.min(r, g, b), h = !d ? 0 : (v === r ? ((g - b) / d) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4) * Math.PI / 3, s = v ? d / v * Math.min(v, cap) : 0; return [Math.cos(h) * s, Math.sin(h) * s]; };
  const a = rgb(from), b = rgb(to), up = lum(b) - lum(a), L = up >= 0 ? 560 * up ** 0.7 : -80 * up, ca = chroma(a), cb = chroma(b), H = 230 * Math.min(1.2, Math.hypot(ca[0] - cb[0], ca[1] - cb[1]));
  return Math.round(Math.min(900, Math.max(60, Math.sqrt(L * L + H * H + L * H)) + 20));
}

// Pull between one pair of N35 magnets through both 0.4 mm walls and a shirt (1.7 mm apart in all), in newtons.
// Calculated with a current-loop model, not measured.
const PULL_D = [4, 5, 6, 8, 10, 12, 15], PULL_T = [1, 1.5, 2, 3, 4, 5];
const PULL = [[0.4, 0.6, 0.8, 1.1, 1.3, 1.5], [0.6, 1, 1.4, 1.9, 2.4, 2.7], [0.8, 1.4, 2, 2.9, 3.6, 4.1], [1.3, 2.3, 3.3, 5.1, 6.6, 7.8], [1.7, 3.1, 4.6, 7.5, 10, 12], [2.2, 4, 6, 9.9, 13.5, 16.7], [2.9, 5.4, 8.1, 13.7, 19.1, 24]];
export function hold(d, t, pairs = 2) {
  const at = (a, v) => { v = Math.min(a.at(-1), Math.max(a[0], v)); const i = Math.min(a.length - 2, a.findLastIndex(x => x <= v)); return [i, (v - a[i]) / (a[i + 1] - a[i])]; };
  const [i, u] = at(PULL_D, d), [j, w] = at(PULL_T, t), n = pairs * ((1 - u) * ((1 - w) * PULL[i][j] + w * PULL[i][j + 1]) + u * ((1 - w) * PULL[i + 1][j] + w * PULL[i + 1][j + 1]));
  const level = n < 5 ? 1 : n < 8 ? 2 : n < 14 ? 3 : 4;
  return { n, level, text: ['', 'Light: thin shirts only', 'Good: shirts and polos', 'Strong: shirts, aprons, vests', 'Very strong: heavy aprons and jackets'][level] };
}

// Makes any design safe to build: unknown choices fall back to the default, text is trimmed, sizes are kept in range.
export function clean(o) {
  const d = { ...DEFAULT }, s = o && typeof o === 'object' ? o : {};
  const pick = (k, ok) => { if (ok(s[k])) d[k] = s[k]; };
  const inside = obj => v => typeof v === 'string' && Object.hasOwn(obj, v), one = (...a) => v => a.includes(v), color = v => FILAMENTS.some(f => f.id === v);
  for (const [k, n] of [['name', 28], ['team', 32], ['num', 5]]) if (typeof s[k] === 'string') d[k] = s[k].replace(/\s+/g, ' ').slice(0, n);
  for (const k of ['upper', 'border', 'backer']) pick(k, v => typeof v === 'boolean');
  pick('size', inside(SIZES)); pick('shape', inside(SHAPES)); pick('layout', inside(LAYOUTS)); pick('mount', inside(MOUNTS));
  pick('font', v => FONTS.some(f => f.id === v)); pick('theme', v => v === '' || THEMES.some(t => t.id === v));
  pick('base', color); pick('plate', color); pick('text', color); pick('accent', v => v === '' || color(v));
  pick('icon', v => typeof v === 'string' && /^[a-z-]{0,24}$/.test(v)); pick('iconPos', one('left', 'right', 'both', 'none'));
  pick('build', one('clip', 'solid')); pick('finish', one('raised', 'flush')); pick('count', one(2, 3)); pick('fit', one('snug', 'normal', 'loose'));
  pick('magnet', v => v === 'custom' || MAGNETS.some(m => m.id === v));
  const m = MAGNETS.find(x => x.id === d.magnet), num = (v, a, b, z) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : z);
  d.md = m ? m.d : num(s.md, 4, 15, 10); d.mt = m ? m.t : num(s.mt, 1, 5, 2);
  return d;
}
