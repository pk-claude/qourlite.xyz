// The live 3D tag on its turntable. Draws only while something moves.
import * as T from '../vendor/three.min.js';
import { MECH, SIZES } from '../engine/catalog.js';
import { studioLight, plastic, solid, colorOf, steel, disc, paint } from './view.js';
import { THINGS, COMPARE, WORN, apron } from './things.js';

// tilt, spin and roll turn the tag; lay = 1 lays it on its back like a parts diagram; floor = 1 shows the turntable.
// face, mag, backer = how far each part sits from its finished place, in millimeters.
// row = 1 stands the tag in a row of everyday things, worn = 1 pins it to an apron. Both show it at true scale.
const P = o => ({ tilt: 0.1, spin: -0.36, roll: 0, lay: 0, face: 0, mag: 0, backer: 0, cloth: 0, tuck: 0, fill: 1, floor: 1, row: 0, worn: 0, ...o });
const POSES = {
  front: P(),
  scale: P({ tilt: 0, spin: -0.14, row: 1 }),
  worn: P({ tilt: 0, spin: 0.1, worn: 1, floor: 0 }),
  back: P({ tilt: 0.12, spin: Math.PI - 0.44, backer: -16, fill: 1.1 }),
  apart: P({ tilt: -1.02, spin: 0, roll: 0.36, lay: 1, face: 44, mag: 24, backer: -46, cloth: 1, floor: 0 }),
  step1: P({ tilt: -0.92, spin: 0, roll: 0.3, lay: 1, face: 44, mag: 20, bare: true, floor: 0 }),
  step2: P({ tilt: -0.86, spin: 0, roll: 0.3, lay: 1, face: 0.8, tuck: 0.24, fill: 1.1, bare: true, floor: 0 }),
  step3: P({ tilt: -0.5, spin: 0, roll: 0.16, lay: 1, bare: true, floor: 0 }),
  step4: P({ tilt: -0.98, spin: 0, roll: 0.36, lay: 1, backer: -42, cloth: 1, floor: 0 }),
};
const KEYS = Object.keys(P());
const NEVER = new T.Plane(new T.Vector3(0, 0, 1), 1e6);
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2), out = t => 1 - (1 - t) ** 3, back = t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2, part = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

// The turntable: a dark polished disc, an engraved scale and one ring of orange light.
function turntable() {
  const g = new T.Group(), flat = (r, map, o) => { const m = new T.Mesh(new T.CircleGeometry(r, 72), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, ...o })); m.rotation.x = -Math.PI / 2; g.add(m); return m; };
  const top = flat(170, paint(512, 512, (x, w) => { const f = x.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); f.addColorStop(0, 'rgba(38,42,46,.8)'); f.addColorStop(0.3, 'rgba(26,29,32,.82)'); f.addColorStop(0.55, 'rgba(15,17,19,.7)'); f.addColorStop(1, 'rgba(10,12,14,0)'); x.fillStyle = f; x.fillRect(0, 0, w, w); }));
  const scale = flat(63, paint(2048, 2048, (x, w) => {
    x.translate(w / 2, w / 2); const R = w / 2; x.strokeStyle = 'rgba(214,224,230,.55)';
    for (let i = 0; i < 240; i++) { const a = i * Math.PI / 120, l = i % 20 ? (i % 10 ? 0.022 : 0.04) : 0.062; x.lineWidth = i % 20 ? 2.4 : 5; x.beginPath(); x.moveTo(Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97); x.lineTo(Math.cos(a) * R * (0.97 - l), Math.sin(a) * R * (0.97 - l)); x.stroke(); }
  }), { opacity: 0.5 });
  const ring = flat(94, paint(2048, 2048, (x, w) => {
    x.translate(w / 2, w / 2); const R = w / 2 * 0.72, f = x.createRadialGradient(0, 0, R * 0.62, 0, 0, R * 1.36); f.addColorStop(0, 'rgba(255,106,19,0)'); f.addColorStop(0.5, 'rgba(255,106,19,.2)'); f.addColorStop(1, 'rgba(255,106,19,0)'); x.fillStyle = f; x.fillRect(-w / 2, -w / 2, w, w);
    for (const [l, a] of [[40, 0.12], [20, 0.25], [9, 1]]) { x.strokeStyle = `rgba(255,${a === 1 ? 150 : 106},${a === 1 ? 70 : 19},${a})`; x.lineWidth = l; x.beginPath(); x.arc(0, 0, R, 0, 7); x.stroke(); }
  }), { blending: T.AdditiveBlending });
  top.renderOrder = 1; scale.renderOrder = 2; ring.renderOrder = 3; return { g, top, scale, ring };
}

// calls = the layer that names the parts when the tag is taken apart. sizes = the one that measures it beside everyday things.
export function createStage(canvas, calls, sizes) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.04; r.localClippingEnabled = true; r.shadowMap.enabled = true;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(22, 1, 40, 6000), tag = new T.Group(), mirror = new T.Group(); scene.add(mirror, tag);
  scene.environment = studioLight(r); scene.environmentIntensity = 0.62;
  const key = new T.DirectionalLight(0xffffff, 2.3); key.position.set(-60, 105, 175); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.12; key.shadow.bias = -0.0004; Object.assign(key.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 420 }); scene.add(key);
  const rim = new T.DirectionalLight(0xffb27d, 1.2); rim.position.set(100, 24, 44); scene.add(rim);
  const spark = new T.PointLight(0xff8a3c, 0, 0, 1.6); tag.add(spark); // travels with the scan line
  const table = turntable(); scene.add(table.g);
  const scan = new T.Mesh(new T.PlaneGeometry(9, 1), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, map: paint(128, 64, (x, w, h) => { const f = x.createLinearGradient(0, 0, w, 0); for (const [p, c] of [[0, '255,106,19,0'], [0.36, '255,106,19,.22'], [0.485, '255,150,70,.7'], [0.5, '255,240,225,1'], [0.515, '255,150,70,.7'], [0.64, '255,106,19,.22'], [1, '255,106,19,0']]) f.addColorStop(p, `rgba(${c})`); x.fillStyle = f; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.2, '#000'); v.addColorStop(0.8, '#000'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, w, h); }) }));
  scan.visible = false; scan.renderOrder = 9; tag.add(scan);
  // The shirt between tag and backer: a stitched swatch of twill.
  const twill = paint(1024, 640, (x, w, h) => {
    x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 46); x.clip(); x.fillStyle = '#5d6f80'; x.fillRect(0, 0, w, h);
    x.lineWidth = 2.6; for (let i = -h; i < w; i += 7) { x.strokeStyle = i % 2 ? '#7488999c' : '#4d5d6c9c'; x.beginPath(); x.moveTo(i, h); x.lineTo(i + h * 0.6, 0); x.stroke(); }
    x.strokeStyle = '#3f4d5a'; x.lineWidth = 12; x.beginPath(); x.roundRect(6, 6, w - 12, h - 12, 46); x.stroke();
    x.strokeStyle = '#c3d0da'; x.lineWidth = 5; x.setLineDash([20, 12]); x.beginPath(); x.roundRect(30, 30, w - 60, h - 60, 30); x.stroke();
  });
  const cloth = new T.Mesh(new T.PlaneGeometry(1, 1, 24, 16), new T.MeshStandardMaterial({ map: twill, roughness: 1, transparent: true, side: T.DoubleSide, opacity: 0, depthWrite: false })); tag.add(cloth);
  { const v = cloth.geometry.attributes.position; for (let i = 0; i < v.count; i++) v.setZ(i, 1.5 * Math.sin(v.getX(i) * 7 + v.getY(i) * 3) * Math.hypot(v.getX(i), v.getY(i)) * 2); cloth.geometry.computeVertexNormals(); }
  const metal = steel();

  let rig = null, ghost = null, pose = 'front', now = P(), drag = [0, 0], easing = false, lean = [0, 0], leanTo = [0, 0], calm = 0, act = null, extra = { spin: 0, lift: 0, mag: 0 }, pulse = 0, floorY = -26, pad = [0, 0, 0], padTo = [0, 0, 0];
  let span = null, want = null; // the size on screen eases toward the size wanted, so a tag grows and shrinks in front of your eyes
  let raf = 0, last = 0, clock = 0, slow = 0, bed = null;
  const goal = () => POSES[pose];

  // ---------- one finished tag, ready to draw ----------
  function makeRig(b, d) {
    const g = { b, d, plane: NEVER.clone(), root: new T.Group(), face: new T.Group(), mags: new T.Group(), backer: new T.Group(), body: new T.Group(), art: [], twins: [], z: b.z.plateTop }; g.root.add(g.face, g.mags, g.backer, g.body);
    const same = rig?.b.key === b.key, mats = new Map();
    g.geo = same ? rig.geo : b.parts.map(solid);
    const put = (m, to, shade = true) => { m.castShadow = m.receiveShadow = shade; to.add(m); const t = new T.Mesh(m.geometry, m.material); t.matrixAutoUpdate = false; t.userData.of = m; g.twins.push(t); mirror.add(t); return m; };
    b.parts.forEach((p, i) => {
      const id = colorOf(d, p.color), k = id + (p.id === 'plate'); if (!mats.has(k)) mats.set(k, plastic(id, [g.plane], p.id === 'plate' ? b.z.plateTop - 0.02 : -99));
      const m = put(new T.Mesh(g.geo[i], mats.get(k)), p.role === 'face' ? g.face : p.role === 'backer' ? g.backer : g.body);
      if (['edge', 'letters', 'icon'].includes(p.id)) g.art.push(m);
      if (p.role === 'backer') m.rotation.x = Math.PI; // modelled lying on its own back wall, so its open side faces away from the tag
    });
    if (d.mount === 'magnets' && d.build === 'clip') for (const x of b.magnets) for (const [z, to] of [[MECH.skin + d.mt / 2, g.mags], ...(d.backer ? [[-MECH.skin - d.mt / 2, g.backer]] : [])]) put(disc(d, metal), to).position.set(x, 0, z);
    g.mats = [...mats.values()]; tag.add(g.root); return g;
  }
  function drop(g) {
    if (!g) return; tag.remove(g.root); for (const t of g.twins) mirror.remove(t);
    if (g.geo !== rig?.geo) g.geo.forEach(q => q.dispose()); g.mats.forEach(m => m.dispose()); g.root.traverse(m => { if (m.material === metal) m.geometry.dispose(); });
  }
  const seen = (g, on) => { g.root.visible = on; for (const t of g.twins) t.visible = on; };

  // ---------- transitions ----------
  function settle() { if (!act) return; const a = act; act = null; a.fn(1); drop(ghost); ghost = null; scan.visible = false; spark.intensity = 0; rig.plane.copy(NEVER); rig.art.forEach(m => { m.scale.z = 1; m.position.z = 0; }); extra = { spin: 0, lift: 0, mag: 0 }; seen(rig, true); }
  const play = (ms, fn) => { act = { at: null, ms, fn }; fn(0); };
  // A line of light crosses the tag and leaves the new version behind it.
  const local = new T.Plane();
  function wipe(k, slant) {
    const w = Math.max(rig.b.size.w, ghost.b.size.w) / 2 + 5, h = Math.max(rig.b.size.h, ghost.b.size.h), a = slant ? 0.42 : 0, c = Math.cos(a), s = Math.sin(a), span = w * c + h / 2 * s, x = -span + 2 * span * k, on = k > 0 && k < 1;
    rig.plane.copy(local.set(new T.Vector3(-c, -s, 0), x)).applyMatrix4(tag.matrixWorld); ghost.plane.copy(local.set(new T.Vector3(c, s, 0), -x)).applyMatrix4(tag.matrixWorld);
    scan.visible = on; scan.position.set(x * c, x * s, rig.b.size.t + 1.5 + extra.lift); scan.rotation.z = a; scan.scale.y = h * 1.5; scan.material.opacity = Math.min(1, Math.sin(Math.PI * k) * 2.4);
    spark.position.set(x * c, x * s, 13 + extra.lift); spark.intensity = 420 * Math.sin(Math.PI * k);
  }
  const HOW = {
    wipe: () => play(680, t => wipe(ease(t))),
    tint: () => play(560, t => wipe(ease(t), true)),
    snap: () => play(1000, t => { extra.lift = 15 * (t < 0.6 ? out(part(t, 0, 0.24)) : 1 - part(t, 0.72, 0.94) ** 2); wipe(ease(part(t, 0.16, 0.74)));  hit(t, 0.94); }),
    flip: () => { seen(rig, false); play(880, t => { const a = part(t, 0, 0.36), b = part(t, 0.36, 0.86), turned = t >= 0.36; seen(ghost, !turned); seen(rig, turned); extra.spin = turned ? -Math.PI / 2 * (1 - back(b)) : Math.PI / 2 * a * a; extra.lift = turned ? 17 * (1 - part(t, 0.72, 0.92) ** 2) * part(t, 0.36, 0.5) : 0; spark.position.set(0, 0, 40); spark.intensity = 1500 * Math.sin(Math.PI * part(t, 0.3, 0.9)); hit(t, 0.92); }); },
    rise: () => { drop(ghost); ghost = null; play(230, t => rig.art.forEach(m => { const s = 0.3 + 0.7 * out(t); m.scale.z = s; m.position.z = rig.z * (1 - s); })); },
    load: () => { drop(ghost); ghost = null; play(620, t => { extra.mag = 26 * (1 - back(t)); }); },
    none: () => { drop(ghost); ghost = null; },
  };
  HOW.grow = HOW.none;
  const hit = (t, at) => { if (t >= at && !act?.struck) { if (act) act.struck = true; pulse = 1; } };

  function show(b, d, how = 'wipe') {
    settle(); const first = !rig; ghost = rig; rig = makeRig(b, d); want = [b.size.w, b.size.h]; span ??= [...want];
    cloth.scale.set(b.size.w * 1.26, b.size.w * 0.68, 1); nameParts(b, d);
    if (first || still || document.hidden) { drop(ghost); ghost = null; } else HOW[how]();
    stir();
  }

  // ---------- names of the parts ----------
  let named = []; const spotOn = new T.Vector3();
  function nameParts(b, d) {
    const mag = d.mount === 'magnets', half = b.size.w / 2, wider = Math.max(1, b.size.w / 90), far = b.spacing / 2 + d.md / 2, clip = d.build === 'clip';
    named = [clip && ['Face', half - 3, () => now.face * wider + b.z.plateTop], clip && mag && ['Magnets', far, () => now.mag * wider + MECH.skin + d.mt], [clip ? 'Frame' : 'Tag', half, () => b.z.rimTop / 2], ['Shirt', b.size.w * 0.63, () => cloth.position.z], mag && d.backer && ['Backer', far + 3, () => now.backer * wider]].filter(Boolean);
    calls.innerHTML = named.map(([t]) => `<span><i></i>${t}</span>`).join('');
  }
  function placeNames() {
    const seen = bed || pose !== 'apart' ? 0 : part(now.cloth, 0.75, 0.98); calls.style.opacity = seen; if (!seen) return;
    const W = canvas.clientWidth, H = canvas.clientHeight, at = named.map(([, x, z]) => { spotOn.set(x, 0, z() + rig.root.position.z).applyMatrix4(tag.matrixWorld).project(cam); return [(spotOn.x + 1) / 2 * W, (1 - spotOn.y) / 2 * H]; });
    const col = Math.min(W - pad[2] - 74, Math.max(...at.map(p => p[0])) + 26); [...calls.children].forEach((el, i) => { el.style.transform = `translate(${at[i][0].toFixed(1)}px, ${at[i][1].toFixed(1)}px)`; el.firstChild.style.width = Math.max(8, col - at[i][0]).toFixed(1) + 'px'; });
  }

  // ---------- everyday things, at true scale ----------
  const things = new Map(), GAP = 15, WIDEST = SIZES.at(-1).w; let row = COMPARE[0], cloak = null;
  function thing(id) {
    if (!things.has(id)) { const g = THINGS[id].make(), twins = []; g.traverse(m => { if (m.isMesh) { const t = new T.Mesh(m.geometry, m.material); t.matrixAutoUpdate = false; twins.push([t, m]); mirror.add(t); } }); scene.add(g); things.set(id, { ...THINGS[id], id, g, twins, x: null, z: 0 }); }
    return things.get(id);
  }
  // Where everything stands. The camera keeps room for the widest tag, so only the tag changes size, never the things.
  function lineUp() {
    const wide = l => l.reduce((a, id) => a + THINGS[id].w + GAP, 0), side = row.left.length ? 11 : 26, L = wide(row.left) + side, R = wide(row.right), all = [...row.left, ...row.right], at = {}, mid = (R - L) / 2; // side = room for the height mark
    let x = -span[0] / 2 - side - mid; for (const id of [...row.left].reverse()) { x -= GAP + THINGS[id].w / 2; at[id] = x; x -= THINGS[id].w / 2; }
    x = span[0] / 2 - mid; for (const id of row.right) { x += GAP + THINGS[id].w / 2; at[id] = x; x += THINGS[id].w / 2; }
    return { at, tag: -mid, w: WIDEST + L + R, h: Math.max(76, ...all.map(id => THINGS[id].h)) };
  }
  function compare(id) {
    row = COMPARE.find(c => c.id === id) || COMPARE[0]; const all = row.id === 'worn' ? [] : [...row.left, null, ...row.right];
    if (row.id === 'worn' && !cloak) { cloak = apron(); scene.add(cloak); }
    sizes.classList.toggle('light', row.id === 'worn'); sizes.innerHTML = '<i class="wide"><b></b></i><i class="high"><b></b></i>' + all.map(k => (k ? (thing(k), `<span data-k="${k}"><b>${THINGS[k].label}</b><small>${THINGS[k].inch}</small></span>`) : '<span data-k=""><b>Your tag</b></span>')).join(''); stir();
  }
  const inch = mm => (mm / 25.4).toFixed(1) + ' in';
  function placeSizes() {
    const on = bed ? 0 : part(Math.max(now.row, now.worn), 0.7, 0.97); sizes.style.opacity = on; if (!on) return;
    const W = canvas.clientWidth, H = canvas.clientHeight, dot = (x, y, z) => { spotOn.set(x, y, z).project(cam); return [(spotOn.x + 1) / 2 * W, (1 - spotOn.y) / 2 * H]; }, { x, y } = tag.position, [w, h] = span, z = rig.b.size.t / 2;
    const [a, b, c] = [dot(x - w / 2, y + h / 2, z), dot(x + w / 2, y + h / 2, z), dot(x - w / 2, y - h / 2, z)], [across, up] = sizes.children, put = (el, l, t, len, mm) => { el.style.cssText = `left:${l.toFixed(1)}px;top:${t.toFixed(1)}px;${el === across ? 'width' : 'height'}:${len.toFixed(1)}px`; const s = `${Math.round(mm)} mm<em>${inch(mm)}</em>`; if (el.said !== s) el.firstChild.innerHTML = el.said = s; };
    sizes.classList.toggle('tiny', b[0] - a[0] < w * 1.45); put(across, a[0], a[1] - 13, b[0] - a[0], w); put(up, a[0] - 13, a[1], c[1] - a[1], h);
    for (const el of [...sizes.children].slice(2)) { const p = dot(el.dataset.k ? things.get(el.dataset.k).x : x, floorY, z); el.style.transform = `translate(${p[0].toFixed(1)}px, ${(p[1] + 9).toFixed(1)}px) translateX(-50%)`; }
  }

  // ---------- camera and placement ----------
  function place(dt) {
    const { b } = rig, [wide, high] = span, far = Math.max(1, wide / 90), t = now.tuck, c = Math.cos(t), s = Math.sin(t), sway = still || pose !== 'front' ? 0 : calm * Math.sin(clock * 0.62) * 0.13;
    for (const g of [rig, ghost]) if (g) {
      const w = g.b.size.w / 2; g.face.rotation.y = -t; g.face.position.set(-w + w * c, 0, now.face * far + extra.lift + w * s); // hinge at the left lip
      g.mags.position.z = now.mag * far + extra.mag; g.backer.position.z = now.backer * far - extra.mag; g.backer.visible = !goal().bare && now.backer < -0.5; g.root.position.z = -g.b.size.t / 2 * (1 - now.lay); g.root.scale.set(wide / g.b.size.w, high / g.b.size.h, 1);
    }
    cloth.position.z = now.backer * far * 0.4; cloth.material.opacity = now.cloth ** 4 * 0.94; cloth.visible = now.cloth > 0.3;
    tag.rotation.set(now.tilt + drag[0] + lean[1] * 0.12, now.spin + extra.spin + sway + lean[0] * 0.16 + drag[1] * (1 - now.lay), now.roll + drag[1] * now.lay);
    floorY += (-(high / 2 + 4 * (1 - now.row)) - floorY) * (dt && !now.row ? 1 - Math.exp(-dt * 9) : 1);
    const W = canvas.clientWidth || 1, H = canvas.clientHeight || 1, room = Math.max(80, H - pad[0] - pad[1]), f = Math.tan(cam.fov * Math.PI / 360), a = Math.max(80, W - pad[2]) / H;
    const stack = (now.face - now.backer) * far * now.lay * 0.86, need = high * (1 - 0.4 * now.lay) + stack + 24 - 6 * now.lay, reach = (w, h) => Math.max(w / (2 * f * a), h / (2 * f) * H / room), mix = (p, q, k) => p + (q - p) * k;
    const line = lineUp(), k = now.row, own = now.fill * reach(wide + 24, need) + 20, share = Math.max(80, room - (W < 800 ? 40 : 88)) / room; // the names stand under the row, clear of the score
    const dist = mix(mix(own, reach(line.w + 16, (line.h + 14) / share) + 20, k), reach(WORN.seen * 0.9, WORN.seen), now.worn);
    tag.position.set(mix(line.tag * k, Math.min(WORN.at[0], 114 - wide / 2), now.worn), mix(-(now.face + now.backer) * far / 2 * now.lay * 0.84, WORN.at[1], now.worn), 0); // keep the stack centered
    const lift = mix(0.16, 0.07, k) * now.floor, low = (1 - share) * room / H * dist * f, aim = mix(-2.5 * now.floor, floorY + line.h / 2 - low, k); cam.position.set(0, aim + dist * Math.sin(lift), dist * Math.cos(lift)); cam.lookAt(0, aim, 0);
    for (const o of things.values()) { const to = line.at[o.id], out = line.w / 2 + 260; o.want = to !== undefined && k > 0 ? to : Math.sign(o.x || 1) * out; o.x ??= Math.sign(to || 1) * out; o.g.visible = k > 0.02 && Math.abs(o.x) < out - 2; o.g.position.set(o.x, floorY + o.h / 2, o.z); o.g.rotation.y = o.x < 0 ? 0.14 : -0.14; o.g.updateMatrixWorld(true); }
    if (cloak) { cloak.visible = now.worn > 0.02; cloak.material.opacity = now.worn ** 2; cloak.position.set(0, 0, -b.size.t / 2 - 1); }
    cam.setViewOffset(W, H, pad[2] / 2, (pad[1] - pad[0]) / 2, W, H); cam.updateProjectionMatrix();
    table.g.position.y = floorY; table.g.visible = now.floor > 0.02; table.top.material.opacity = now.floor; table.scale.material.opacity = 0.5 * now.floor; table.ring.material.opacity = now.floor * (0.75 + 1.1 * pulse); table.scale.rotation.z = tag.rotation.y * 0.6; const q = 1 + 0.05 * pulse; table.ring.scale.set(q, q, 1); table.g.scale.setScalar(mix(Math.max(1, wide / 80), line.w / 140, k));
    const lamp = Math.max(70, wide * 0.72); if (key.shadow.camera.right !== lamp) { Object.assign(key.shadow.camera, { left: -lamp, right: lamp, top: lamp, bottom: -lamp }); key.shadow.camera.updateProjectionMatrix(); } key.target.position.copy(tag.position); key.position.set(-60, 105, 175).add(tag.position); key.target.updateMatrixWorld();
    scene.environmentIntensity = 0.62; key.intensity = 2.3 - 1.5 * now.lay; rim.intensity = 1.2 - 0.9 * now.lay; mirror.visible = now.floor > 0.5; tag.updateMatrixWorld(true);
    if (mirror.visible) for (const o of things.values()) for (const [t, m] of o.twins) { t.visible = o.g.visible; t.matrix.makeScale(1, -1, 1).setPosition(0, 2 * floorY, 0).multiply(m.matrixWorld); t.matrixWorldNeedsUpdate = true; }
    if (mirror.visible) for (const g of [rig, ghost]) if (g) for (const m of g.twins) { const o = m.userData.of; if (o.parent !== g.backer || g.backer.visible) { m.matrix.makeScale(1, -1, 1).setPosition(0, 2 * floorY, 0).multiply(o.matrixWorld); m.matrixWorldNeedsUpdate = true; } else m.matrix.makeScale(0, 0, 0); }
  }

  // ---------- the print bed ----------
  // Shows the first plate growing layer by layer. view = the answer to a 'view' job.
  function openBed(view, size) {
    closeBed(); const pl = view.plates[0], g = new T.Group(), items = [], box = [1e9, 1e9, -1e9, -1e9];
    const grid = paint(1024, 1024, (x, w) => { x.fillStyle = '#4b555d'; x.fillRect(0, 0, w, w); const n = size[0] / 10; for (let i = 0; i <= n; i++) { x.strokeStyle = i % 5 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.17)'; x.lineWidth = i % 5 ? 1.5 : 2.5; const q = i / n * w; x.beginPath(); x.moveTo(q, 0); x.lineTo(q, w); x.moveTo(0, q); x.lineTo(w, q); x.stroke(); } });
    const sheet = new T.Mesh(new T.PlaneGeometry(...size), new T.MeshStandardMaterial({ map: grid, roughness: 0.75, metalness: 0.2 })); sheet.position.set(size[0] / 2, size[1] / 2, -0.05); sheet.receiveShadow = true; g.add(sheet);
    for (const o of pl.items) {
      const plane = new T.Plane(new T.Vector3(0, 0, -1), 0), meshes = o.parts.map(p => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(p.pos, 3)); q.setIndex(new T.BufferAttribute(p.tri, 1)); const mat = plastic(view.slots[(p.tint || p.slot) - 1].id, [plane]); mat.flatShading = true; mat.side = T.DoubleSide; const m = new T.Mesh(q, mat); m.castShadow = m.receiveShadow = true; m.position.set(o.x, o.y, 0); g.add(m); return m; });
      items.push({ ...o, plane, meshes }); box[0] = Math.min(box[0], o.x - o.w / 2); box[1] = Math.min(box[1], o.y - o.h / 2); box[2] = Math.max(box[2], o.x + o.w / 2); box[3] = Math.max(box[3], o.y + o.h / 2);
    }
    const tip = new T.Group(), cone = new T.Mesh(new T.CylinderGeometry(3.4, 0.7, 6, 24).rotateX(Math.PI / 2), metal), lamp = new T.PointLight(0xff8a3c, 260, 0, 1.6); cone.position.z = 3.2; lamp.position.z = 5; tip.add(cone, lamp); g.add(tip);
    bed = { g, items, tip, box, at: null, one: pl.byObject, ms: still ? 1 : 5200 }; scene.add(g); tag.visible = mirror.visible = table.g.visible = false; for (const o of things.values()) o.g.visible = false; if (cloak) cloak.visible = false; stir();
  }
  function closeBed() { if (!bed) return; scene.remove(bed.g); bed.g.traverse(m => { if (m.geometry) { m.geometry.dispose(); if (m.material !== metal) { m.material.map?.dispose(); m.material.dispose(); } } }); bed = null; tag.visible = true; stir(); }
  function drawBed(ts) {
    bed.at ??= ts; key.intensity = 1.1; rim.intensity = 0.3; const t = Math.min(1, (ts - bed.at) / bed.ms), n = bed.items.length, [x0, y0, x1, y1] = bed.box, W = canvas.clientWidth, H = canvas.clientHeight, f = Math.tan(cam.fov * Math.PI / 360), tilt = -0.86;
    bed.g.rotation.set(tilt + lean[1] * 0.08, 0, lean[0] * 0.1); bed.g.position.set(0, 0, 0); bed.g.updateMatrixWorld(true);
    const mid = new T.Vector3((x0 + x1) / 2, (y0 + y1) / 2, 0).applyMatrix4(bed.g.matrixWorld); bed.g.position.copy(mid).negate(); bed.g.updateMatrixWorld(true);
    const dist = Math.max((x1 - x0 + 46) / (2 * f * Math.max(80, W - pad[2]) / H), ((y1 - y0) * Math.cos(tilt) + 40) / (2 * f) * H / Math.max(80, H - pad[0] - pad[1])) + 60; cam.position.set(0, 0, dist); cam.lookAt(0, 0, 0); cam.setViewOffset(W, H, pad[2] / 2, (pad[1] - pad[0]) / 2, W, H); cam.updateProjectionMatrix();
    let busy = null; bed.items.forEach((o, i) => { const k = bed.one ? part(t * n, i, i + 1) : t; o.z = 0.02 + (o.t + 0.1) * k; if (k > 0 && k < 1 && (!busy || !bed.one && (ts / 260 | 0) % n === i)) busy = o; o.plane.set(new T.Vector3(0, 0, -1), o.z).applyMatrix4(bed.g.matrixWorld); });
    bed.tip.visible = !!busy; if (busy) { const u = ts / 170; bed.tip.position.set(busy.x + Math.sin(u) * busy.w * 0.42, busy.y + Math.sin(u * 0.37) * busy.h * 0.38, busy.z); }
    return t < 1;
  }

  // ---------- the loop ----------
  function frame(ts) {
    raf = 0; const gap = ts - last, dt = Math.min(0.05, gap / 1000 || 0.016); last = ts; clock += dt; let moving = false;
    if (gap < 200 && (slow = slow * 0.95 + (gap > 34 ? 0.05 : 0)) > 0.8 && r.getPixelRatio() > 1) { r.setPixelRatio(1); r.setSize(canvas.clientWidth, canvas.clientHeight, false); slow = 0; } // keep weak graphics chips smooth
    const g = goal(), k = still ? 1 : 1 - Math.exp(-dt * 7.5), step = (v, to, q = k) => { const n = v + (to - v) * q; if (Math.abs(to - n) > 0.0012) { moving = true; return n; } return to; };
    pad = pad.map((v, i) => { const n = step(v, padTo[i]); return Math.abs(n - padTo[i]) < 0.5 ? padTo[i] : n; });
    lean = lean.map((v, i) => step(v, leanTo[i], still ? 1 : 1 - Math.exp(-dt * 5)));
    if (bed) { if (drawBed(ts)) moving = true; } else if (rig) {
      for (const q of KEYS) now[q] = step(now[q], g[q]);
      span = span.map((v, i) => step(v, want[i])); for (const o of things.values()) if (o.x !== null && now.row) { o.z = step(o.z, Math.abs(o.x - o.want) > 14 ? -48 : 0); o.x = step(o.x, o.want); } // things on the move pass behind the tag
      if (easing) { drag = drag.map(v => step(v, 0)); if (!drag[0] && !drag[1]) easing = false; }
      calm = step(calm, !still && performance.now() < quiet ? 1 : 0, 1 - Math.exp(-dt * 1.4)); if (calm > 0.003 && pose === 'front') moving = true;
      pulse = step(pulse, 0, 1 - Math.exp(-dt * 5));
      if (act) { act.at ??= ts; const t = Math.min(1, (ts - act.at) / act.ms); act.fn(t); if (t >= 1) settle(); moving = true; }
      place(dt); if (now.row) for (const o of things.values()) if (o.x !== o.want || o.z) moving = true; // the row may just have changed
      if (act && scan.visible) act.fn(Math.min(1, (ts - act.at) / act.ms)); // planes follow the pose just set
    }
    if (rig || bed) r.render(scene, cam); if (rig) { placeNames(); placeSizes(); } if (moving) wake();
  }
  let quiet = 0;
  const wake = () => { if (!raf) { raf = requestAnimationFrame(frame); } };
  const stir = () => { quiet = performance.now() + 9000; if (!raf) last = performance.now(); wake(); };
  function go(name) { if (!POSES[name]) return; drag[1] = ((drag[1] + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; pose = name; easing = true; closeBed(); stir(); }

  let grab = null;
  canvas.addEventListener('pointerdown', e => { if (bed) return; grab = [e.clientX, e.clientY, ...drag]; easing = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' && !grab && !still) { const b = canvas.getBoundingClientRect(); leanTo = [(e.clientX - b.left) / b.width * 2 - 1, (e.clientY - b.top) / b.height * 2 - 1]; return stir(); }
    if (!grab) return; drag[1] = grab[3] + (e.clientX - grab[0]) * 0.011; if (e.pointerType === 'mouse') drag[0] = Math.max(-1.2, Math.min(1.2, grab[2] + (e.clientY - grab[1]) * 0.008)); stir();
  });
  canvas.addEventListener('pointerleave', () => { leanTo = [0, 0]; stir(); });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { grab = null; });
  canvas.addEventListener('keydown', e => { const m = { ArrowLeft: [0, -0.2], ArrowRight: [0, 0.2], ArrowUp: [-0.15, 0], ArrowDown: [0.15, 0] }[e.key]; if (m) { e.preventDefault(); easing = false; drag = [drag[0] + m[0], drag[1] + m[1]]; stir(); } });

  const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); cam.aspect = w / h; last = performance.now() - 16; cancelAnimationFrame(raf); raf = 0; frame(performance.now()); };
  new ResizeObserver(fit).observe(canvas); fit();
  return { show, go, compare, stretch(w, h) { want = [w, h]; stir(); }, bed: openBed, inset(top, bottom, right = 0) { padTo = [top, bottom, right]; if (!rig) pad = [...padTo]; stir(); }, busy: () => !!act, jump(name) { pose = name; now = { ...goal() }; drag = [0, 0]; stir(); } };
}
