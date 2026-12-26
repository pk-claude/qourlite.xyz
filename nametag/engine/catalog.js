// CrewTag catalog: every size, theme, font, magnet and rule in one place.
// The MakerWorld file (makerworld/crewtag.scad) uses the same numbers, so parts from either one fit together.

// Outside width and height in millimetres. Any size inside LIMITS works; these are the ready-made ones.
export const SIZES = [
  { id: 'slim', label: 'Slim', w: 70, h: 24 },
  { id: 'small', label: 'Small', w: 76, h: 32 },
  { id: 'medium', label: 'Medium', w: 100, h: 42 },
  { id: 'large', label: 'Large', w: 130, h: 54 },
  { id: 'xl', label: 'Extra large', w: 160, h: 66 },
];
export const LIMITS = { w: [60, 160], h: [20, 70], tall: 0.6 }; // tall = most height as a share of the width
export const BEFORE = { s: [70, 24], m: [76, 32], l: [90, 40] }; // links made before sizes could be typed in
// Artwork is drawn for a tag of 76 x 32 mm and enlarged from there, so outlines, patterns and gaps grow with the tag.
export const zoom = (w, h) => Math.max(1, Math.min(w / 76, h / 32));

export const SHAPES = [
  { id: 'smooth', label: 'Smooth' },
  { id: 'pill', label: 'Pill' },
  { id: 'cut', label: 'Cut corners' },
  { id: 'console', label: 'Console' },
  { id: 'hex', label: 'Arrow ends' },
  { id: 'bowed', label: 'Bowed' },
  { id: 'deco', label: 'Stepped' },
  { id: 'ticket', label: 'Ticket' },
  { id: 'ribbon', label: 'Ribbon' },
  { id: 'roof', label: 'Rooftop' },
  { id: 'crest', label: 'Crest' },
  { id: 'gear', label: 'Gear' },
  { id: 'stamp', label: 'Stamp' },
  { id: 'bubble', label: 'Speech bubble' },
  { id: 'contour', label: 'Cut to name' },
];

// rim = visible frame width in mm
export const FRAMES = [
  { id: 'slim', label: 'Slim', rim: 1.7, note: 'A thin, angled edge' },
  { id: 'double', label: 'Double step', rim: 2.6, note: 'Two levels, like a picture frame' },
  { id: 'coin', label: 'Coin edge', rim: 2.3, note: 'Fine ridges all the way around' },
  { id: 'rugged', label: 'Rugged', rim: 2.7, note: 'Grip notches, like a tool case' },
];

// How the name stands out. steps = extra color changes on the face compared with plain letters.
export const LETTERS = [
  { id: 'outline', label: 'Outlined', note: 'A second color runs around every letter', steps: 1 },
  { id: 'block', label: 'Block shadow', note: 'Deep retro letters in two colors', steps: 1 },
  { id: 'bevel', label: 'Chiseled', note: 'Stepped edges, one color', steps: 0 },
  { id: 'flat', label: 'Clean', note: 'Plain raised letters, least waste', steps: 0 },
  { id: 'inlay', label: 'Inlaid', note: 'Smooth to the touch, printed face down', steps: 0 },
];

// The drawings are in data/surfaces.json. big = the pattern reads best printed in its own color.
export const SURFACES = [
  ['none', 'Plain', 'Metal and tech'], ['tread', 'Tread plate', 'Metal and tech'], ['brushed', 'Pinstripe', 'Metal and tech'], ['vents', 'Vents', 'Metal and tech'], ['hex', 'Honeycomb', 'Metal and tech'], ['carbon', 'Carbon fiber', 'Metal and tech'], ['panels', 'Panel lines', 'Metal and tech'], ['circuit', 'Circuit', 'Metal and tech'], ['speed', 'Speed lines', 'Metal and tech'],
  ['grid', 'Blueprint', 'Built'], ['wood', 'Wood grain', 'Built'], ['brick', 'Brickwork', 'Built'], ['hazard', 'Hazard stripes', 'Built'], ['drips', 'Paint drips', 'Built'], ['plaid', 'Flannel', 'Built'], ['camo', 'Camo', 'Built'],
  ['topo', 'Contour map', 'Natural'], ['leaf', 'Foliage', 'Natural'], ['waves', 'Waves', 'Natural'], ['stars', 'Starfield', 'Natural'],
  ['rays', 'Sunburst', 'Graphic'], ['chevron', 'Chevrons', 'Graphic'], ['halftone', 'Halftone', 'Graphic'], ['confetti', 'Confetti', 'Graphic'], ['knit', 'Holiday knit', 'Graphic'],
].map(([id, label, group]) => ({ id, label, group }));

// Raised detail just inside the frame. pad = room it needs, in mm.
export const TRIMS = [
  { id: 'none', label: 'None', pad: 1.3 },
  { id: 'line', label: 'Fine line', pad: 2.2 },
  { id: 'double', label: 'Double line', pad: 3.2 },
  { id: 'brackets', label: 'Corner brackets', pad: 2.4 },
  { id: 'stitch', label: 'Stitching', pad: 2.4 },
  { id: 'beads', label: 'Beads', pad: 2.6 },
  { id: 'ticks', label: 'Ruler ticks', pad: 2.9 },
  { id: 'hazard', label: 'Hazard edge', pad: 3.3 },
  { id: 'bolts', label: 'Corner bolts', pad: 1.6 },
];

export const LAYOUTS = [
  { id: 'classic', label: 'Side by side' },
  { id: 'panel', label: 'Icon panel' },
  { id: 'banner', label: 'Bottom banner' },
];

// cap = height of a capital H as a share of the font size. pmm = the exact name in MakerWorld's customizer.
export const FONTS = [
  { id: 'archivo', label: 'Bold', file: 'archivo.ttf', cap: 0.688, pmm: 'Archivo Black', group: 'Strong' },
  { id: 'anton', label: 'Poster', file: 'anton.ttf', cap: 0.859, pmm: 'Anton', group: 'Strong' },
  { id: 'oswald', label: 'Condensed', file: 'oswald.ttf', cap: 0.81, pmm: 'Oswald:style=Bold', group: 'Strong' },
  { id: 'montserrat', label: 'Modern', file: 'montserrat.ttf', cap: 0.7, pmm: 'Montserrat:style=ExtraBold', group: 'Strong' },
  { id: 'bungee', label: 'Signage', file: 'bungee.ttf', cap: 0.72, pmm: 'Bungee', group: 'Strong' },
  { id: 'stencil', label: 'Stencil', file: 'stencil.ttf', cap: 0.688, pmm: 'Saira Stencil One', group: 'Strong' },
  { id: 'orbitron', label: 'Orbit', file: 'orbitron.ttf', cap: 0.72, pmm: 'Orbitron:style=Black', group: 'Future' },
  { id: 'audiowide', label: 'Synth', file: 'audiowide.ttf', cap: 0.7, pmm: 'Audiowide', group: 'Future' },
  { id: 'russo', label: 'Industrial', file: 'russo.ttf', cap: 0.7, pmm: 'Russo One', group: 'Future' },
  { id: 'blackops', label: 'Black ops', file: 'blackops.ttf', cap: 0.648, pmm: 'Black Ops One', group: 'Future' },
  { id: 'racing', label: 'Racing', file: 'racing.ttf', cap: 0.635, pmm: 'Racing Sans One', group: 'Future' },
  { id: 'pixel', label: 'Pixel', file: 'pixel.ttf', cap: 0.875, pmm: 'Press Start 2P', group: 'Future' },
  { id: 'slab', label: 'Slab', file: 'slab.ttf', cap: 0.711, pmm: 'Roboto Slab:style=ExtraBold', group: 'Heritage' },
  { id: 'alfa', label: 'Varsity', file: 'alfa.ttf', cap: 0.778, pmm: 'Alfa Slab One', group: 'Heritage' },
  { id: 'graduate', label: 'Letterman', file: 'graduate.ttf', cap: 0.75, pmm: 'Graduate', group: 'Heritage' },
  { id: 'limelight', label: 'Deco', file: 'limelight.ttf', cap: 0.696, pmm: 'Limelight', group: 'Heritage' },
  { id: 'righteous', label: 'Radio', file: 'righteous.ttf', cap: 0.7, pmm: 'Righteous', group: 'Heritage' },
  { id: 'rye', label: 'Western', file: 'rye.ttf', cap: 0.757, pmm: 'Rye', group: 'Heritage' },
  { id: 'rubik', label: 'Soft', file: 'rubik.ttf', cap: 0.7, pmm: 'Rubik:style=Bold', group: 'Friendly' },
  { id: 'lilita', label: 'Friendly', file: 'lilita.ttf', cap: 0.701, pmm: 'Lilita One', group: 'Friendly' },
  { id: 'titan', label: 'Chunky', file: 'titan.ttf', cap: 0.71, pmm: 'Titan One', group: 'Friendly' },
  { id: 'luckiest', label: 'Comic', file: 'luckiest.ttf', cap: 0.702, pmm: 'Luckiest Guy', group: 'Friendly' },
  { id: 'bangers', label: 'Action', file: 'bangers.ttf', cap: 0.74, pmm: 'Bangers', group: 'Friendly' },
  { id: 'marker', label: 'Marker', file: 'marker.ttf', cap: 0.74, pmm: 'Permanent Marker', group: 'Hand-drawn' },
  { id: 'lobster', label: 'Script', file: 'lobster.ttf', cap: 0.75, pmm: 'Lobster', group: 'Hand-drawn', joined: true },
  { id: 'shrikhand', label: 'Brush', file: 'shrikhand.ttf', cap: 0.666, pmm: 'Shrikhand', group: 'Hand-drawn' },
  { id: 'creepster', label: 'Spooky', file: 'creepster.ttf', cap: 0.746, pmm: 'Creepster', group: 'Hand-drawn' },
];
export const SMALL_FONT = 'montserrat'; // second line
export const NUMBER_FONT = 'oswald'; // number on the apron

// Bambu Lab's PLA colors, with the color codes from Bambu Studio. kind picks the look in the 3D view.
export const FILAMENTS = [
  ['black', 'Black', '#101010'], ['white', 'Jade White', '#FFFFFF'], ['orange', 'Orange', '#FF6A13'], ['pumpkin', 'Pumpkin Orange', '#FF9016'], ['sunflower', 'Sunflower Yellow', '#FEC600'], ['yellow', 'Yellow', '#F4EE2A'], ['gold', 'Gold', '#E4BD68'], ['bronze', 'Bronze', '#847D48'],
  ['red', 'Red', '#C12E1F'], ['maroon', 'Maroon Red', '#9D2235'], ['magenta', 'Magenta', '#EC008C'], ['pink', 'Pink', '#F55A74'], ['purple', 'Purple', '#5E43B7'], ['indigo', 'Indigo Purple', '#482960'], ['blue', 'Blue', '#0A2989'], ['cobalt', 'Cobalt Blue', '#0056B8'],
  ['cyan', 'Cyan', '#0086D6'], ['turquoise', 'Turquoise', '#00B1B7'], ['green', 'Bambu Green', '#00AE42'], ['lime', 'Bright Green', '#BECF00'], ['mistletoe', 'Mistletoe Green', '#3F8E43'], ['brown', 'Cocoa Brown', '#6F5034'], ['beige', 'Beige', '#F7E6DE'],
  ['lightgray', 'Light Gray', '#D1D3D5'], ['silver', 'Silver', '#A6A9AA'], ['gray', 'Gray', '#8E9089'], ['bluegray', 'Blue Gray', '#5B6579'], ['darkgray', 'Dark Gray', '#545454'],
].map(([id, label, hex]) => ({ id, label, hex, kind: 'basic', line: 'PLA Basic' })).concat([
  ['navy', 'Dark Blue', '#042F56'], ['iceblue', 'Ice Blue', '#A3D8E1'], ['skyblue', 'Sky Blue', '#56B7E6'], ['forest', 'Dark Green', '#68724D'], ['grass', 'Grass Green', '#61C680'], ['terracotta', 'Terracotta', '#B15533'], ['darkred', 'Dark Red', '#BB3D43'], ['plum', 'Plum', '#950051'], ['sakura', 'Sakura Pink', '#E8AFCF'], ['lilac', 'Lilac Purple', '#AE96D4'],
  ['tan', 'Desert Tan', '#E8DBB7'], ['caramel', 'Caramel', '#AE835B'], ['chocolate', 'Dark Chocolate', '#4D3324'], ['bone', 'Bone White', '#CBC6B8'], ['nardo', 'Nardo Gray', '#757575'],
].map(([id, label, hex]) => ({ id, label, hex, kind: 'matte', line: 'PLA Matte' })), [
  ['silkgold', 'Gold', '#F4A925', 'silk', 'PLA Silk+'], ['silksilver', 'Silver', '#C8C8C8', 'silk', 'PLA Silk+'], ['rosegold', 'Rose Gold', '#BA9594', 'silk', 'PLA Silk+'], ['titan', 'Titan Gray', '#5F6367', 'silk', 'PLA Silk+'], ['candyred', 'Candy Red', '#D02727', 'silk', 'PLA Silk+'], ['silkblue', 'Blue', '#008BDA', 'silk', 'PLA Silk+'],
  ['iron', 'Iron Gray', '#43403D', 'metal', 'PLA Metal'], ['copper', 'Copper Brown', '#AA6443', 'metal', 'PLA Metal'], ['cobaltmetal', 'Cobalt Blue', '#39699E', 'metal', 'PLA Metal'], ['glow', 'Glow Green', '#A1FFAC', 'glow', 'PLA Glow'],
].map(([id, label, hex, kind, line]) => ({ id, label, hex, kind, line })));

export const COLLECTIONS = [
  { id: 'orange', label: 'Orange Crew', note: 'Everything here prints with black, orange, and white' },
  { id: 'aisles', label: 'The Aisles', note: 'One for every department' },
  { id: 'future', label: 'Future', note: 'Consoles, circuits, and carbon' },
  { id: 'heritage', label: 'Heritage', note: 'Brass, varsity, and trail signs' },
  { id: 'fun', label: 'Just for Fun', note: 'Break room approved' },
  { id: 'seasons', label: 'Seasons', note: 'Swap the face, keep the frame' },
];

// base = frame and backer, plate = the clip-in face, edge = outlines, panels and printed patterns, text = letters and icon.
// ink = the pattern is printed in the edge color. Without it the pattern is molded into the face and costs nothing.
const T = (id, label, group, colors, look) => { const [base, plate, edge, text] = colors.split(' '); return { id, label, group, base, plate, edge, text, accent: '', shape: 'smooth', frame: 'slim', surface: 'none', ink: false, letters: 'outline', trim: 'none', layout: 'classic', iconPos: 'left', upper: true, ...look }; };
export const THEMES = [
  T('crew', 'Crew One', 'orange', 'black orange black white', { font: 'archivo', icon: 'apron' }),
  T('sidekick', 'Sidekick', 'orange', 'black orange black white', { layout: 'panel', font: 'anton', icon: 'crossed' }),
  T('tread', 'Tread Plate', 'orange', 'black orange black white', { shape: 'cut', frame: 'rugged', surface: 'tread', letters: 'block', font: 'bungee', icon: 'hammer' }),
  T('nightshift', 'Night Shift', 'orange', 'black black orange white', { shape: 'console', surface: 'hex', font: 'russo', icon: 'gear-hammer', trim: 'brackets' }),
  T('freshcoat', 'Fresh Coat', 'orange', 'orange white orange black', { shape: 'pill', surface: 'drips', ink: true, letters: 'flat', font: 'lilita', icon: 'paint-roller' }),
  T('safety', 'Safety Orange', 'orange', 'black orange black white', { shape: 'cut', frame: 'double', trim: 'hazard', font: 'oswald', icon: 'hard-hat' }),
  T('signal', 'Signal', 'orange', 'black white orange black', { frame: 'double', layout: 'banner', letters: 'block', font: 'montserrat', icon: 'house' }),
  T('stealth', 'Stealth', 'orange', 'black black black orange', { shape: 'hex', surface: 'carbon', letters: 'bevel', font: 'blackops', icon: 'wolf' }),

  T('blueprint', 'Blueprint', 'aisles', 'white cobalt white white', { surface: 'grid', letters: 'flat', trim: 'ticks', font: 'stencil', icon: 'compass' }),
  T('timber', 'Timber', 'aisles', 'brown tan brown brown', { shape: 'bowed', surface: 'wood', letters: 'bevel', font: 'rye', icon: 'lumber' }),
  T('garden', 'Garden Center', 'aisles', 'mistletoe white mistletoe mistletoe', { surface: 'leaf', ink: true, letters: 'flat', font: 'lilita', icon: 'flower-pot' }),
  T('flannel', 'Lumberjack', 'aisles', 'black red black white', { shape: 'ticket', surface: 'plaid', ink: true, font: 'alfa', icon: 'axes' }),
  T('masonry', 'Brickyard', 'aisles', 'darkgray terracotta darkgray white', { surface: 'brick', letters: 'block', font: 'anton', icon: 'bricks' }),
  T('livewire', 'Live Wire', 'aisles', 'black sunflower black black', { shape: 'cut', surface: 'circuit', ink: true, letters: 'flat', font: 'russo', icon: 'plug' }),
  T('plumbing', 'High Pressure', 'aisles', 'navy cyan navy white', { shape: 'pill', surface: 'waves', font: 'rubik', icon: 'valve' }),
  T('caution', 'Caution', 'aisles', 'black sunflower black black', { shape: 'cut', surface: 'hazard', ink: true, letters: 'flat', font: 'anton', icon: 'cone' }),

  T('mech', 'Mech Bay', 'future', 'black darkgray black sunflower', { shape: 'console', frame: 'rugged', surface: 'panels', font: 'orbitron', icon: 'mech' }),
  T('neon', 'Neon Grid', 'future', 'black black magenta iceblue', { surface: 'grid', font: 'audiowide', icon: 'bolt', trim: 'brackets' }),
  T('racer', 'Carbon Racer', 'future', 'black darkgray red white', { shape: 'hex', surface: 'carbon', letters: 'block', font: 'racing', icon: 'steering' }),
  T('mainframe', 'Mainframe', 'future', 'black mistletoe silkgold silkgold', { shape: 'cut', surface: 'circuit', ink: true, letters: 'flat', font: 'orbitron', icon: 'processor' }),
  T('orbit', 'Deep Space', 'future', 'black indigo white white', { shape: 'pill', surface: 'stars', ink: true, letters: 'flat', font: 'audiowide', icon: 'rocket' }),
  T('nightvision', 'Night Vision', 'future', 'black black black glow', { shape: 'console', surface: 'topo', letters: 'bevel', trim: 'brackets', font: 'orbitron', icon: 'owl' }),
  T('ronin', 'Ronin', 'future', 'black candyred black silksilver', { shape: 'hex', frame: 'double', surface: 'speed', letters: 'block', font: 'racing', icon: 'samurai' }),
  T('titanium', 'Titanium', 'future', 'iron silksilver iron iron', { shape: 'deco', surface: 'vents', letters: 'bevel', font: 'blackops', icon: 'gears', trim: 'bolts' }),

  T('brass', 'Brass Plate', 'heritage', 'black silkgold black black', { shape: 'deco', frame: 'double', surface: 'rays', letters: 'bevel', font: 'limelight', icon: 'crown', trim: 'line' }),
  T('varsity', 'Varsity', 'heritage', 'navy maroon navy sunflower', { shape: 'ribbon', letters: 'block', font: 'alfa', icon: 'eagle', trim: 'stitch' }),
  T('ranger', 'Park Ranger', 'heritage', 'chocolate forest chocolate tan', { shape: 'bowed', surface: 'topo', font: 'slab', icon: 'pine', trim: 'line' }),
  T('crest', 'House Crest', 'heritage', 'silkgold indigo silkgold silkgold', { shape: 'crest', letters: 'bevel', font: 'graduate', icon: 'lion', trim: 'double' }),
  T('captain', 'Captain', 'heritage', 'navy navy silkgold white', { frame: 'coin', trim: 'beads', font: 'righteous', icon: 'anchor' }),
  T('champion', 'Hall of Fame', 'heritage', 'black black silkgold silkgold', { shape: 'roof', frame: 'double', surface: 'rays', letters: 'bevel', trim: 'line', font: 'alfa', icon: 'trophy' }),
  T('service', 'Service Star', 'heritage', 'blue white blue red', { frame: 'coin', surface: 'stars', ink: true, font: 'slab', icon: 'vet-star' }),
  T('saloon', 'Old West', 'heritage', 'chocolate caramel chocolate tan', { shape: 'ticket', frame: 'double', surface: 'wood', letters: 'block', font: 'rye', icon: 'spartan' }),

  T('arcade', 'Arcade', 'fun', 'black purple black sunflower', { shape: 'stamp', surface: 'halftone', letters: 'block', font: 'pixel', icon: 'gamepad' }),
  T('comic', 'Comic Pop', 'fun', 'black yellow red black', { shape: 'bubble', surface: 'halftone', ink: true, letters: 'flat', font: 'bangers', icon: 'bolt' }),
  T('donut', 'Donut Shop', 'fun', 'brown pink brown white', { shape: 'pill', surface: 'confetti', font: 'titan', icon: 'donut' }),
  T('reef', 'Shark Bite', 'fun', 'navy turquoise navy white', { shape: 'bowed', surface: 'waves', font: 'luckiest', icon: 'shark' }),
  T('dino', 'Dino Crew', 'fun', 'forest grass forest white', { surface: 'leaf', font: 'titan', icon: 'dino' }),
  T('roadtrip', 'Road Trip', 'fun', 'chocolate tan pumpkin chocolate', { shape: 'bowed', surface: 'rays', ink: true, letters: 'flat', font: 'righteous', icon: 'guitar' }),
  T('unicorn', 'Unicorn Mode', 'fun', 'white lilac magenta white', { shape: 'stamp', surface: 'stars', font: 'shrikhand', icon: 'unicorn', upper: false }),
  T('gameday', 'Game Day', 'fun', 'white mistletoe white white', { frame: 'coin', surface: 'chevron', letters: 'flat', font: 'graduate', icon: 'football', trim: 'stitch' }),

  T('sweater', 'Ugly Sweater', 'seasons', 'white red white white', { surface: 'knit', letters: 'flat', font: 'lilita', icon: 'snowflake', iconPos: 'both' }),
  T('frost', 'First Frost', 'seasons', 'white iceblue navy white', { shape: 'hex', surface: 'hex', font: 'rubik', icon: 'snowman' }),
  T('pumpkin', 'Pumpkin Patch', 'seasons', 'black orange black white', { surface: 'drips', ink: true, font: 'creepster', icon: 'pumpkin' }),
  T('lucky', 'Lucky', 'seasons', 'white green white white', { shape: 'ribbon', surface: 'brushed', letters: 'bevel', font: 'lobster', icon: 'shamrock', upper: false }),
  T('sweetheart', 'Sweetheart', 'seasons', 'darkred sakura darkred darkred', { frame: 'coin', letters: 'bevel', trim: 'stitch', font: 'lobster', icon: 'heart', upper: false }),
  T('summer', 'Summer Break', 'seasons', 'turquoise sunflower turquoise white', { shape: 'pill', surface: 'waves', letters: 'block', font: 'bangers', icon: 'sun' }),
  T('bloom', 'Spring Bloom', 'seasons', 'plum sakura plum white', { shape: 'pill', surface: 'leaf', font: 'shrikhand', icon: 'sunflower', upper: false }),
  T('firework', 'Fourth of July', 'seasons', 'white blue red white', { shape: 'roof', surface: 'rays', font: 'bungee', icon: 'firework' }),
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
  skin: 0.4, // plastic between magnet and fabric
  plate: 1.2, // clip-in face
  raise: 1.0, // plain letters above the face
  edge: 0.4, // outlines, panels and printed patterns above the face
  over: 0.8, // letters above the outline layer
  mold: 0.4, // depth of a molded-in pattern
  micro: 0.14, // tiny bevel on top edges, so they catch the light
  rimAbove: 0.8, // frame above the face
  lipOver: 0.8, // how far the end lips reach over the pocket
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
  spacing: 40, // magnet centres
  spacingSmall: 26, // short cut-to-name tags
  flatFloor: 1.0, // floor when there are no magnets inside
  inlay: 0.8, // depth of flush lettering
  rim: 0, // extra frame width
};
// A long face bends more easily, so wide tags get a stiffer face, a deeper hold and magnets further apart.
export const WIDE = 96;
export const mech = w => (w < WIDE ? MECH : { ...MECH, plate: 1.4, tab: 0.8, lipOver: 1.0, rim: 0.5, spacing: 70 });

export const DEFAULT = {
  v: 2, name: 'ALEX', team: 'GARDEN', num: '', upper: true,
  w: 130, h: 54, theme: 'crew', shape: 'smooth', frame: 'slim', surface: 'none', ink: false, letters: 'outline', trim: 'none', layout: 'classic', font: 'archivo',
  base: 'black', plate: 'orange', edge: 'black', text: 'white', accent: '',
  icon: 'apron', iconPos: 'left',
  build: 'clip', mount: 'magnets', magnet: '10x2', md: 10, mt: 2, count: 2, backer: true, fit: 'normal',
};

const get = list => id => list.find(x => x.id === id) || list[0];
export const filament = get(FILAMENTS), fontById = get(FONTS), themeById = get(THEMES), frameById = get(FRAMES), trimById = get(TRIMS);
// What a theme sets. Everything else (names, size, magnets, fit) stays as the person left it.
export const STYLE = ['shape', 'frame', 'surface', 'ink', 'letters', 'trim', 'layout', 'font', 'base', 'plate', 'edge', 'text', 'accent', 'icon', 'iconPos', 'upper'];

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
  const inside = obj => v => typeof v === 'string' && Object.hasOwn(obj, v), one = (...a) => v => a.includes(v), color = v => FILAMENTS.some(f => f.id === v), of = list => v => list.some(x => x.id === v);
  for (const [k, n] of [['name', 28], ['team', 32], ['num', 5]]) if (typeof s[k] === 'string') d[k] = s[k].replace(/\s+/g, ' ').slice(0, n);
  for (const k of ['upper', 'ink', 'backer']) pick(k, v => typeof v === 'boolean');
  for (const [k, list] of [['shape', SHAPES], ['frame', FRAMES], ['surface', SURFACES], ['letters', LETTERS], ['trim', TRIMS], ['layout', LAYOUTS], ['font', FONTS], ['theme', [...THEMES, { id: '' }]]]) pick(k, of(list));
  for (const k of ['base', 'plate', 'edge', 'text']) pick(k, color); pick('accent', v => v === '' || color(v));
  pick('icon', v => typeof v === 'string' && /^[a-z-]{0,24}$/.test(v)); pick('iconPos', one('left', 'right', 'both', 'none'));
  pick('build', one('clip', 'solid')); pick('count', one(2, 3)); pick('fit', one('snug', 'normal', 'loose'));
  pick('magnet', v => v === 'custom' || MAGNETS.some(m => m.id === v));
  pick('mount', inside(MOUNTS));
  const m = MAGNETS.find(x => x.id === d.magnet), num = (v, a, b, z) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : z);
  d.w = Math.round(num(s.w, ...LIMITS.w, DEFAULT.w)); d.h = Math.round(Math.min(num(s.h, ...LIMITS.h, DEFAULT.h), d.w * LIMITS.tall));
  d.md = m ? m.d : num(s.md, 4, 15, 10); d.mt = m ? m.t : num(s.mt, 1, 5, 2);
  return d;
}
