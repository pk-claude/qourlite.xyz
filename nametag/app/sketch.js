// Drawings to scale, for choices that are about the back of the tag and hard to see in a small 3D picture.
// One unit is one millimeter. The plastic wears the colors that are picked now.
import { mech, filament } from '../engine/catalog.js';

const STEEL = '#cfd8dd', RIM = '#8d9aa3';
const svg = (box, inner) => `<svg class="art" viewBox="${box}" aria-hidden="true">${inner}</svg>`;
const block = (x, y, w, h, r, id, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${filament(id).hex}" stroke="#7d8890" stroke-width=".9" ${more}/>`;
const magnet = (x, y, d) => `<circle cx="${x}" cy="${y}" r="${d / 2}" fill="${STEEL}" stroke="${RIM}" stroke-width=".7"/><path d="M${x - d * 0.3} ${y - d * 0.08}a${d * 0.31} ${d * 0.31} 0 0 1 ${d * 0.3} ${-d * 0.23}" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>`;
const spots = (n, far) => (n === 3 ? [-1, 0, 1] : [-1, 1]).map(k => k * far / 2);

// The back of the tag. backer: 'print' or 'none' draws the shirt and the bar behind it as well.
export function backOf(d, backer = '') {
  const { w } = d, far = mech(w).spacing, h = backer ? 17 : d.h, y = backer ? -20 : -h / 2, r = d.md + 5, W = Math.max(96, w + 14, d.h * 2.5), box = `${-W / 2} ${-W * 0.22} ${W} ${W * 0.44}`;
  const tag = block(-w / 2, y, w, h, 5, d.base);
  const hold = d.mount === 'magnets' ? spots(d.count, far).map(x => magnet(x, y + h / 2, d.md)).join('')
    : d.mount === 'bar' ? `<rect x="-22.5" y="-6.5" width="45" height="13" rx="2.5" fill="${STEEL}" stroke="${RIM}" stroke-width=".7"/>${[-14, 0, 14].map(x => `<rect x="${x - 5.5}" y="-3.5" width="11" height="7" rx="1" fill="${RIM}"/>`).join('')}`
      : `<rect x="-19" y="-3.5" width="38" height="7" rx="1.5" fill="${STEEL}" stroke="${RIM}" stroke-width=".7"/><path d="M-15 0h29" stroke="#4b565e" stroke-width="1.3" stroke-linecap="round"/><circle cx="-15" cy="0" r="1.9" fill="#4b565e"/>`;
  if (!backer) return svg(box, tag + hold);
  const bar = backer === 'print' ? block(-far / 2 - r / 2, 6, far + r, r, r / 2, d.base) + spots(d.count, far).map(x => magnet(x, 6 + r / 2, d.md)).join('')
    : `<rect x="${-far / 2 - r / 2}" y="6" width="${far + r}" height="${r}" rx="${r / 2}" fill="none" stroke="#7d8890" stroke-width=".9" stroke-dasharray="3 2.5"/>`;
  return svg(box, tag + hold + `<path d="M${4 - W / 2} 1.5h${W - 8}" stroke="#66747e" stroke-width="1.4" stroke-dasharray="1.5 1.5"/>` + bar);
}

// A magnet from the front and from the side.
export const magnetOf = (d, t, own) => svg('-24 -8 48 16', magnet(-5, 0, d) + `<rect x="${5}" y="${-d / 2}" width="${t}" height="${d}" rx=".5" fill="${own ? 'none' : STEEL}" stroke="${RIM}" stroke-width=".7" ${own ? 'stroke-dasharray="1.5 1"' : ''}/>`);

// Two parts that snap together, or one.
export const builds = (d, clip) => (clip
  ? svg('-58 -21 116 42', block(-50, -13, 62, 28, 5, d.base) + `<rect x="-46.5" y="-9.5" width="55" height="21" rx="3" fill="#0006"/>` + block(-9, -16, 55, 21, 3, d.plate) + `<path d="M0 -5.5h37" stroke="${filament(d.text).hex}" stroke-width="5" stroke-linecap="round"/>`)
  : svg('-58 -21 116 42', block(-34, -15, 68, 30, 5, d.base) + block(-30.5, -11.5, 61, 23, 3, d.plate) + `<path d="M-20 0h40" stroke="${filament(d.text).hex}" stroke-width="5" stroke-linecap="round"/>`));
