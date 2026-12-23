// Everyday things at true size, to stand beside the tag. One unit is one millimeter.
import * as T from '../vendor/three.min.js';
import { paint } from './view.js';

// w, h = how wide and high the thing stands. inch = the size as people know it.
export const THINGS = {
  can: { label: 'Soda can', w: 66.2, h: 122.2, inch: '4.8 in tall', make: can },
  phone: { label: 'Phone', w: 71.6, h: 147.6, inch: '6.1 in screen', make: phone },
  card: { label: 'Credit card', w: 85.6, h: 54, inch: '3.4 x 2.1 in', make: card },
  quarter: { label: 'Quarter', w: 24.26, h: 24.26, inch: '1 in', make: quarter },
  bill: { label: 'Dollar bill', w: 156, h: 66.3, inch: '6.1 x 2.6 in', make: bill },
};
// What stands left and right of the tag. The first one is symmetrical: tall things on one side, small ones on the other.
export const COMPARE = [
  { id: 'all', label: 'Everything', left: ['can', 'phone'], right: ['card', 'quarter'] },
  { id: 'worn', label: 'On an apron', left: [], right: [] },
  ...['card', 'phone', 'quarter', 'bill', 'can'].map(id => ({ id, label: THINGS[id].label, left: [], right: [id] })),
];

const mat = o => new T.MeshStandardMaterial({ roughness: 0.5, metalness: 0, ...o });
const font = (x, px, weight = 700) => { x.font = `${weight} ${px}px Archivo, system-ui, sans-serif`; };
const text = (x, s, px, at, y, { weight, color, align = 'left', gap = 0 } = {}) => { font(x, px, weight); x.fillStyle = color || '#fff'; x.textAlign = align; x.letterSpacing = gap + 'px'; x.fillText(s, at, y); x.letterSpacing = '0px'; };
const shade = (x, w, h, stops, angle = 0) => { const c = Math.cos(angle), s = Math.sin(angle), r = (Math.abs(w * c) + Math.abs(h * s)) / 2, f = x.createLinearGradient(w / 2 - c * r, h / 2 - s * r, w / 2 + c * r, h / 2 + s * r); stops.forEach(([p, k]) => f.addColorStop(p, k)); x.fillStyle = f; x.fillRect(0, 0, w, h); };

// A flat slab with a rounded outline and softened edges. Material 0 = the front, 1 = everything else.
function slab(w, h, t, r, soft) {
  const line = [], n = 12; for (const [cx, cy, a] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= n; i++) { const q = (a + i / n) * Math.PI / 2; line.push([cx * (w / 2 - r), cy * (h / 2 - r), Math.cos(q), Math.sin(q)]); }
  const pos = [], nor = [], uv = [], at = ([x, y, c, s], d, z, nz) => { const px = x + c * (r - d), py = y + s * (r - d), k = Math.sqrt(1 - nz * nz); pos.push(px, py, z); nor.push(c * k, s * k, nz); uv.push(px / w + 0.5, py / h + 0.5); };
  const cap = (z, nz) => line.forEach((p, i) => { const q = line[(i + 1) % line.length]; pos.push(0, 0, z); nor.push(0, 0, nz); uv.push(0.5, 0.5); for (const e of nz > 0 ? [p, q] : [q, p]) at(e, soft, z, nz); });
  cap(t / 2, 1); const front = pos.length / 3; cap(-t / 2, -1);
  const rings = []; for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; rings.push([soft * (1 - Math.sin(a)), t / 2 - soft * (1 - Math.cos(a)), Math.cos(a)]); } for (const [d, z, k] of [...rings].reverse()) rings.push([d, -z, -k]);
  for (let j = 0; j + 1 < rings.length; j++) line.forEach((p, i) => { const q = line[(i + 1) % line.length], [a, b] = [rings[j], rings[j + 1]]; for (const [e, g] of [[p, a], [p, b], [q, a], [q, a], [p, b], [q, b]]) at(e, ...g); });
  const g = new T.BufferGeometry(); for (const [k, v, m] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(v), m));
  g.addGroup(0, front, 0); g.addGroup(front, pos.length / 3 - front, 1); return g;
}
const one = m => { const g = new T.Group(); g.add(m); return g; };

function card() {
  const face = paint(1712, 1080, (x, w, h) => {
    shade(x, w, h, [[0, '#0d3f52'], [0.55, '#14708a'], [1, '#37a6b4']], 0.5);
    x.strokeStyle = 'rgba(255,255,255,.09)'; x.lineWidth = 5; for (let i = 0; i < 15; i++) { x.beginPath(); x.arc(w * 1.02, h * 1.1, 260 + i * 92, 0, 7); x.stroke(); }
    text(x, 'CREDIT CARD', 74, 112, 178, { weight: 800, gap: 4 });
    x.fillStyle = '#e4c88a'; x.beginPath(); x.roundRect(116, 372, 236, 178, 30); x.fill(); x.strokeStyle = '#8d723a'; x.lineWidth = 5; x.beginPath(); for (const y of [430, 492]) { x.moveTo(116, y); x.lineTo(196, y); x.moveTo(272, y); x.lineTo(352, y); } x.roundRect(196, 372, 76, 178, 16); x.stroke();
    x.strokeStyle = '#fff'; x.lineWidth = 12; x.lineCap = 'round'; for (const r of [36, 68, 100]) { x.beginPath(); x.arc(400, 461, r, -0.72, 0.72); x.stroke(); }
    text(x, '1234  5678  9012  3456', 112, 112, 742, { weight: 560, gap: 5 }); text(x, 'YOUR NAME', 62, 112, 936, { weight: 600, gap: 4 }); text(x, '12/30', 62, 1200, 936, { weight: 600, gap: 4 });
  });
  return one(new T.Mesh(slab(85.6, 54, 0.76, 3.2, 0.2), [mat({ map: face, roughness: 0.34 }), mat({ color: 0x9fc7cd })]));
}

function phone() {
  const glass = paint(1074, 2214, (x, w, h) => {
    x.fillStyle = '#050607'; x.fillRect(0, 0, w, h); x.save(); x.beginPath(); x.roundRect(40, 40, w - 80, h - 80, 150); x.clip();
    shade(x, w, h, [[0, '#101a33'], [0.45, '#3b3f7d'], [0.75, '#a55a86'], [1, '#f0a07c']], 1.35);
    for (const [y, c, a] of [[1500, '#5b3a72', 90], [1700, '#3d2a5c', 130], [1910, '#241c42', 100]]) { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); x.lineTo(0, y); for (let i = 0; i <= w; i += 20) x.lineTo(i, y + Math.sin(i / 190 + y) * a * 0.6 + Math.sin(i / 83 + y) * a * 0.24); x.lineTo(w, h); x.fill(); }
    text(x, 'Monday, June 1', 62, w / 2, 400, { weight: 600, align: 'center' }); text(x, '10:10', 290, w / 2, 660, { weight: 640, align: 'center', gap: -6 });
    x.fillStyle = '#050607'; x.beginPath(); x.roundRect(w / 2 - 160, 86, 320, 92, 46); x.fill(); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.roundRect(w / 2 - 190, h - 92, 380, 14, 7); x.fill(); x.restore();
  });
  return one(new T.Mesh(slab(71.6, 147.6, 7.8, 12.5, 1.5), [mat({ map: glass, emissiveMap: glass, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.14 }), mat({ color: 0x6d757c, metalness: 0.85, roughness: 0.32 })]));
}

function quarter() {
  const N = 1024, coin = paint(N, N, (x, w) => {
    x.translate(w / 2, w / 2); const f = x.createLinearGradient(-w / 2, -w / 2, w / 2, w / 2); f.addColorStop(0, '#eef1f3'); f.addColorStop(0.5, '#b3babf'); f.addColorStop(1, '#dde1e4'); x.fillStyle = f; x.fillRect(-w / 2, -w / 2, w, w);
    const relief = draw => { for (const [d, c] of [[7, 'rgba(24,30,34,.95)'], [-6, '#fff'], [0, '#8b949a']]) { x.save(); x.translate(d, d); x.fillStyle = x.strokeStyle = c; draw(); x.restore(); } };
    relief(() => { x.lineWidth = 16; x.beginPath(); x.arc(0, 0, 474, 0, 7); x.stroke(); });
    const round = (s, r, from, turn) => { font(x, 92, 760); x.textAlign = 'center'; [...s].forEach((c, i) => { const a = from + (i - (s.length - 1) / 2) * turn; x.save(); x.rotate(a); x.fillText(c, 0, turn > 0 ? -r : r + 64); x.restore(); }); };
    relief(() => { round('UNITED STATES', 356, 0, 0.205); round('QUARTER DOLLAR', 356, 0, -0.19); font(x, 330, 820); x.textAlign = 'center'; x.fillText('25¢', 6, 118); });
  });
  const reed = paint(1024, 8, (x, w, h) => { for (let i = 0; i < 119; i++) { const a = i / 119 * w; x.fillStyle = '#e8ecee'; x.fillRect(a, 0, w / 238, h); x.fillStyle = '#7d868c'; x.fillRect(a + w / 238, 0, w / 238, h); } });
  const r = 12.13, t = 1.75, g = new T.Group(), side = new T.Mesh(new T.CylinderGeometry(r, r, t, 96, 1, true).rotateX(Math.PI / 2), mat({ map: reed, metalness: 0.7, roughness: 0.36 })), face = new T.Mesh(new T.CircleGeometry(r, 96), mat({ map: coin, metalness: 0.55, roughness: 0.34 })); face.position.z = t / 2; g.add(side, face); return g;
}

function bill() { // a drawing in the spirit of a dollar, not a copy of one
  const face = paint(2048, 870, (x, w, h) => {
    shade(x, w, h, [[0, '#dfe6d3'], [0.5, '#eef1e2'], [1, '#d9e2cc']]); const ink = '#2f5d47'; x.strokeStyle = ink; x.fillStyle = ink;
    x.lineWidth = 26; x.strokeRect(58, 54, w - 116, h - 108); x.lineWidth = 4; for (const d of [84, 98, 112]) x.strokeRect(d + 6, d, w - 2 * d - 12, h - 2 * d);
    x.lineWidth = 3; x.globalAlpha = 0.5; for (let k = 0; k < 12; k++) { x.beginPath(); for (let i = 130; i <= w - 130; i += 8) x.lineTo(i, h / 2 + Math.sin(i / 74 + k * 0.52) * (150 + 6 * k)); x.stroke(); } x.globalAlpha = 1;
    x.fillStyle = '#e8eedc'; x.beginPath(); x.ellipse(w / 2, h / 2, 240, 268, 0, 0, 7); x.fill(); x.lineWidth = 12; x.stroke(); x.lineWidth = 4; x.beginPath(); x.ellipse(w / 2, h / 2, 214, 242, 0, 0, 7); x.stroke();
    text(x, '$1', 270, w / 2, h / 2 + 96, { weight: 860, color: ink, align: 'center' });
    for (const [cx, cy] of [[186, 190], [w - 186, 190], [186, h - 190], [w - 186, h - 190]]) { x.fillStyle = '#e8eedc'; x.beginPath(); x.arc(cx, cy, 84, 0, 7); x.fill(); x.lineWidth = 9; x.stroke(); text(x, '1', 124, cx, cy + 44, { weight: 880, color: ink, align: 'center' }); }
    text(x, 'ONE', 150, 520, h / 2 + 54, { weight: 860, color: ink, align: 'center', gap: 8 }); text(x, 'ONE', 150, w - 520, h / 2 + 54, { weight: 860, color: ink, align: 'center', gap: 8 });
  });
  const g = new T.PlaneGeometry(156, 66.3, 40, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 2.2 * Math.sin(p.getX(i) / 24)); g.computeVertexNormals(); return one(new T.Mesh(g, mat({ map: face, roughness: 0.9, side: T.DoubleSide })));
}

function can() {
  const label = paint(2048, 1024, (x, w, h) => {
    shade(x, w, h, [[0, '#f2b51c'], [0.5, '#ffd34d'], [1, '#f2b51c']]);
    for (const off of [0, w / 2]) { x.save(); x.translate(off, 0); for (const [cx, cy, r] of [[0.06, 0.2, 58], [0.16, 0.1, 30], [0.42, 0.16, 74], [0.35, 0.83, 96], [0.1, 0.8, 70], [0.22, 0.92, 36], [0.46, 0.68, 34]]) { x.fillStyle = '#fff2b8'; x.beginPath(); x.arc(cx * w, cy * h, r, 0, 7); x.fill(); } x.fillStyle = '#23636b'; x.fillRect(0, h * 0.32, w / 2, h * 0.32); text(x, 'SODA', 250, w / 4, h * 0.48 + 88, { weight: 900, color: '#fff7d6', align: 'center', gap: 6 }); x.restore(); }
  });
  const turned = (line, m) => { // spins a line of [radius, height] around the middle
    const pos = [], uv = [], idx = [], n = 72, lo = line[0][1], hi = line.at(-1)[1]; line.forEach(([r, y]) => { for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; pos.push(-Math.cos(a) * r, y, Math.sin(a) * r); uv.push(i / n, (y - lo) / (hi - lo || 1)); } });
    for (let j = 0; j + 1 < line.length; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals(); return new T.Mesh(g, m);
  };
  const metal = mat({ color: 0xd7dde1, metalness: 0.9, roughness: 0.28, side: T.DoubleSide }), H = 61.1, g = new T.Group();
  g.add(turned([[23.5, -H], [25, -H + 0.6], [30.5, -H + 7], [33.1, -H + 11]], metal), turned([[33.1, -H + 11], [33.1, H - 17]], mat({ map: label, metalness: 0.45, roughness: 0.3 })), turned([[33.1, H - 17], [31.6, H - 10], [27.6, H - 3], [27.2, H - 1.4], [28, H - 0.4], [27.6, H], [26.6, H - 0.6], [25.6, H - 5], [0, H - 5]], metal)); return g;
}

// A plain shop apron on a dress form, 560 x 420 mm of it, with the tag where people pin one.
export const WORN = { w: 560, h: 420, seen: 330, at: [58, 22] }; // seen = the height the camera takes in, at = the middle of the tag
export function apron() {
  const cloth = paint(2240, 1680, (x, w, h) => {
    const m = w / 2, weave = (a, b, c) => { x.lineWidth = 2; for (let i = -h; i < w; i += 8) { x.strokeStyle = i % 16 ? a : b; x.beginPath(); x.moveTo(i, h); x.lineTo(i + h * c, 0); x.stroke(); } };
    const mirror = pts => { x.beginPath(); pts.forEach(([a, b, c, d], i) => (i ? (c === undefined ? x.lineTo(m + a, b) : x.quadraticCurveTo(m + a, b, m + c, d)) : x.moveTo(m + a, b))); [...pts].reverse().forEach(([a, b, c, d], i, all) => { const p = all[i - 1]; const [ex, ey] = c === undefined ? [a, b] : [c, d]; if (!i) x.lineTo(m - ex, ey); else if (p[2] !== undefined) x.quadraticCurveTo(m - p[0], p[1], m - ex, ey); else x.lineTo(m - ex, ey); }); x.closePath(); };
    // shirt
    x.save(); mirror([[0, 210], [150, 206, 262, 60], [300, 78], [560, 150, 760, 250], [960, 350, 1010, 640], [1090, 1100], [900, 1140], [830, 800], [800, 1680]]); x.clip();
    shade(x, w, h, [[0, '#1c2329'], [0.24, '#46525c'], [0.5, '#56636e'], [0.76, '#46525c'], [1, '#1c2329']]); weave('rgba(255,255,255,.028)', 'rgba(0,0,0,.07)', 0.5);
    x.filter = 'blur(26px)'; x.strokeStyle = 'rgba(0,0,0,.42)'; x.lineWidth = 46; for (const s of [-1, 1]) { x.beginPath(); x.moveTo(m + s * 770, 330); x.quadraticCurveTo(m + s * 700, 640, m + s * 850, 900); x.stroke(); } x.filter = 'none';
    x.strokeStyle = '#6d7b87'; x.lineWidth = 40; x.beginPath(); x.moveTo(m - 282, 50); x.quadraticCurveTo(m - 170, 236, m, 238); x.quadraticCurveTo(m + 170, 236, m + 282, 50); x.stroke(); x.restore();
    // straps and bib
    const canvas = '#e2621b', hem = '#b94a0f'; x.lineCap = 'butt';
    for (const s of [-1, 1]) { x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 26; x.shadowOffsetY = 8; x.strokeStyle = hem; x.lineWidth = 92; x.beginPath(); x.moveTo(m + s * 452, 640); x.quadraticCurveTo(m + s * 420, 330, m + s * 290, 40); x.stroke(); x.restore(); x.strokeStyle = canvas; x.lineWidth = 80; x.beginPath(); x.moveTo(m + s * 452, 640); x.quadraticCurveTo(m + s * 420, 330, m + s * 290, 40); x.stroke(); }
    const bib = [[0, 520], [500, 520], [530, 900, 800, 1290], [812, 1680]]; x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 44; x.shadowOffsetY = 14; mirror(bib); x.fillStyle = canvas; x.fill(); x.restore();
    x.save(); mirror(bib); x.clip(); shade(x, w, h, [[0.1, '#a9430c'], [0.32, '#dc5d17'], [0.52, '#ee6f26'], [0.72, '#dc5d17'], [0.9, '#a9430c']]); weave('rgba(255,255,255,.05)', 'rgba(70,20,0,.09)', 0.62);
    x.filter = 'blur(30px)'; for (const [a, b, c, d, k] of [[-300, 700, -430, 1680, 0.2], [330, 1050, 460, 1680, 0.2], [-40, 1180, 30, 1680, 0.13]]) { x.strokeStyle = `rgba(80,22,0,${k})`; x.lineWidth = 60; x.beginPath(); x.moveTo(m + a, b); x.quadraticCurveTo(m + (a + c) / 2 + 40, (b + d) / 2, m + c, d); x.stroke(); } x.filter = 'none';
    x.strokeStyle = hem; x.lineWidth = 7; mirror(bib); x.stroke(); x.restore();
    x.strokeStyle = '#ffd0ac'; x.lineWidth = 5; x.setLineDash([17, 11]); for (const y of [552, 574]) { x.beginPath(); x.moveTo(m - 478, y); x.lineTo(m + 478, y); x.stroke(); } for (const s of [-1, 1]) { x.beginPath(); x.moveTo(m + s * 478, 552); x.quadraticCurveTo(m + s * 508, 900, m + s * 776, 1296); x.stroke(); }
    x.strokeStyle = 'rgba(255,208,172,.8)'; x.beginPath(); x.roundRect(m - 400, 1290, 800, 460, 24); x.stroke(); x.setLineDash([]);
  });
  const g = new T.PlaneGeometry(WORN.w, WORN.h, 48, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -((p.getX(i) / 280) ** 2) * 70); g.computeVertexNormals();
  const mesh = new T.Mesh(g, mat({ map: cloth, roughness: 1, transparent: true, depthWrite: false })); mesh.receiveShadow = true; return mesh;
}
