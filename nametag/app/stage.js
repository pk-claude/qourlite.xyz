// The live 3D tag. Draws only when something moves.
import * as T from '../vendor/three.min.js';
import { filament, MECH } from '../engine/catalog.js';

// tilt, spin and roll turn the tag; lay = 1 lays it on its back like a parts diagram.
// face, mag, backer = how far each part sits from its finished place, in millimeters.
const P = (o) => ({ tilt: 0.1, spin: -0.3, roll: 0, lay: 0, face: 0, mag: 0, backer: 0, cloth: 0, tuck: 0, fill: 1, ...o });
const POSES = {
  front: P(),
  back: P({ tilt: 0.16, spin: Math.PI - 0.42, backer: -15, fill: 1.12 }),
  apart: P({ tilt: -1.02, spin: 0, roll: 0.36, lay: 1, face: 46, mag: 24, backer: -40, cloth: 1, fill: 1.06 }),
  step1: P({ tilt: -0.92, spin: 0, roll: 0.3, lay: 1, face: 44, mag: 20, bare: true }),
  step2: P({ tilt: -0.86, spin: 0, roll: 0.3, lay: 1, face: 0.8, tuck: 0.24, fill: 1.1, bare: true }),
  step3: P({ tilt: -0.5, spin: 0, roll: 0.16, lay: 1, bare: true }),
  step4: P({ tilt: -0.98, spin: 0, roll: 0.36, lay: 1, backer: -42, cloth: 1, fill: 1.05 }),
};
const KEYS = Object.keys(P());

// Smooth curves, sharp edges. Each face counts by its area, so hairline triangles leave no marks.
function crisp({ pos, tri }) {
  const n = tri.length / 3, P = new Float32Array(n * 9), N = new Float32Array(n * 9), F = new Float32Array(n * 3), A = new Float32Array(n), at = new Map(), key = v => Math.round(pos[v * 3] * 500) + ',' + Math.round(pos[v * 3 + 1] * 500) + ',' + Math.round(pos[v * 3 + 2] * 500);
  const ids = new Array(n * 3);
  for (let t = 0; t < n; t++) {
    const [a, b, c] = [0, 1, 2].map(k => tri[t * 3 + k] * 3), u = [0, 1, 2].map(k => pos[b + k] - pos[a + k]), w = [0, 1, 2].map(k => pos[c + k] - pos[a + k]);
    const q = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; A[t] = Math.hypot(...q) || 1e-12;
    for (let k = 0; k < 3; k++) { F[t * 3 + k] = q[k] / A[t]; const v = tri[t * 3 + k], id = key(v); ids[t * 3 + k] = id; (at.get(id) || at.set(id, []).get(id)).push(t); for (let j = 0; j < 3; j++) P[t * 9 + k * 3 + j] = pos[v * 3 + j]; }
  }
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const near = at.get(ids[t * 3 + k]); let ref = t; if (A[t] < 1e-3) for (const o of near) if (A[o] > A[ref]) ref = o; // hairlines borrow their neighbour's direction
    let x = 0, y = 0, z = 0; for (const o of near) if (F[o * 3] * F[ref * 3] + F[o * 3 + 1] * F[ref * 3 + 1] + F[o * 3 + 2] * F[ref * 3 + 2] > 0.86) { x += F[o * 3] * A[o]; y += F[o * 3 + 1] * A[o]; z += F[o * 3 + 2] * A[o]; }
    const l = Math.hypot(x, y, z) || 1, i = t * 9 + k * 3; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l;
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); return g;
}

export function createStage(canvas) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 0.94; r.shadowMap.enabled = true; r.shadowMap.type = T.VSMShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 10, 2000), tag = new T.Group(); scene.add(tag);
  const pm = new T.PMREMGenerator(r); scene.environment = pm.fromScene(new T.RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.55; pm.dispose();
  const key = new T.DirectionalLight(0xffffff, 2.1); key.position.set(-42, 84, 190); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 5; key.shadow.blurSamples = 16; key.shadow.normalBias = 0.1; key.shadow.bias = -0.0006;
  Object.assign(key.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 420 }); scene.add(key);
  const wall = new T.Mesh(new T.PlaneGeometry(900, 900), new T.ShadowMaterial({ opacity: 0.3, depthWrite: false })); wall.receiveShadow = true; scene.add(wall);

  const face = new T.Group(), mags = new T.Group(), backer = new T.Group(), body = new T.Group(); tag.add(face, mags, backer, body);
  const steel = new T.MeshStandardMaterial({ color: 0xf2f4f6, metalness: 0.9, roughness: 0.34, envMapIntensity: 2.4 });
  const cloth = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshStandardMaterial({ color: 0xc9cfd3, roughness: 1, transparent: true, side: T.DoubleSide, opacity: 0 })); tag.add(cloth);
  const mats = {}; for (const k of ['base', 'plate', 'text', 'accent']) mats[k] = new T.MeshPhysicalMaterial({ roughness: 0.5, specularIntensity: 0.55 });

  let built = null, pose = 'front', now = P(), drag = [0, 0], span = 80, high = 32, mid = 2, raf = 0, last = 0, half = 38;
  const goal = () => POSES[pose];

  function mesh(p) {
    const m = new T.Mesh(crisp(p), mats[p.color]); m.castShadow = m.receiveShadow = true; return m;
  }
  const wipe = g => { for (const m of [...g.children]) { g.remove(m); m.geometry.dispose(); } };

  function colors(d) { for (const [k, id] of Object.entries({ base: d.base, plate: d.plate, text: d.text, accent: d.accent || d.text })) { const c = filament(id); mats[k].color.set(c.id === 'black' ? '#242426' : c.hex); } wake(); }

  function show(b, d) {
    if (b !== built) {
      for (const g of [face, mags, backer, body]) wipe(g);
      for (const p of b.parts) (p.role === 'face' ? face : p.role === 'backer' ? backer : body).add(mesh(p));
      if (d.mount === 'magnets' && d.build === 'clip') {
        const disc = (x, z, to) => { const m = new T.Mesh(new T.CylinderGeometry(d.md / 2, d.md / 2, d.mt, 48).rotateX(Math.PI / 2), steel); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; to.add(m); };
        for (const x of b.magnets) { disc(x, MECH.skin + d.mt / 2, mags); if (d.backer) disc(x, -MECH.skin - d.mt / 2, backer); }
      }
      // The backer is modelled lying on its own back wall: turn it over so its open side faces away from the tag.
      for (const m of backer.children) if (m.material !== steel) m.rotation.x = Math.PI;
      built = b; span = b.size.w; high = b.size.h; mid = b.size.t / 2; half = b.size.w / 2; cloth.scale.set(span * 1.32, high * 1.7, 1);
    }
    colors(d);
  }

  function place() {
    const t = now.tuck, c = Math.cos(t), s = Math.sin(t);
    face.rotation.y = -t; face.position.set(-half + half * c, 0, now.face + half * s); // hinge at the left lip
    mags.position.z = now.mag; backer.position.z = now.backer; backer.visible = !goal().bare || now.backer < -1;
    cloth.position.z = now.backer * 0.45; cloth.material.opacity = now.cloth * 0.78; cloth.visible = now.cloth > 0.02;
    tag.rotation.set(now.tilt + drag[0], now.spin + drag[1] * (1 - now.lay), now.roll + drag[1] * now.lay);
    const deep = Math.max(Math.abs(Math.sin(tag.rotation.y)) * half, Math.abs(Math.sin(tag.rotation.x)) * high / 2);
    wall.position.z = -9 - deep - Math.abs(now.backer) * 0.9; // the board steps back so nothing pokes through it
    const stack = (now.face - now.backer) * now.lay * 0.86, a = cam.aspect, f = Math.tan(cam.fov * Math.PI / 360);
    const dist = now.fill * Math.max((span + 22) / (2 * f * a), (high * (1 - 0.4 * now.lay) + stack + 40) / (2 * f)) + 30;
    tag.position.y = -(now.face + now.backer) / 2 * now.lay * 0.84; // keep the stack centered
    cam.position.set(0, 0, dist); cam.updateProjectionMatrix();
  }
  function frame(ts) {
    raf = 0; const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
    const g = goal(), k = still ? 1 : 1 - Math.exp(-dt * 7.5); let moving = false;
    const step = (v, to) => { const n = v + (to - v) * k; if (Math.abs(to - n) > 0.0015) { moving = true; return n; } return to; };
    for (const q of KEYS) now[q] = step(now[q], g[q]);
    if (easing) { drag[0] = step(drag[0], 0); drag[1] = step(drag[1], 0); if (!drag[0] && !drag[1]) easing = false; }
    place(); r.render(scene, cam); if (moving) wake();
  }
  let easing = false;
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };
  function go(name) { if (!POSES[name]) return; drag[1] = ((drag[1] + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; pose = name; easing = true; last = performance.now(); wake(); }

  let grab = null;
  canvas.addEventListener('pointerdown', e => { grab = [e.clientX, e.clientY, ...drag]; easing = false; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!grab) return; drag[1] = grab[3] + (e.clientX - grab[0]) * 0.011; if (e.pointerType === 'mouse') drag[0] = Math.max(-1.2, Math.min(1.2, grab[2] + (e.clientY - grab[1]) * 0.008)); wake(); });
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => { grab = null; });
  canvas.addEventListener('keydown', e => { const m = { ArrowLeft: [0, -0.2], ArrowRight: [0, 0.2], ArrowUp: [-0.15, 0], ArrowDown: [0.15, 0] }[e.key]; if (m) { e.preventDefault(); easing = false; drag = [drag[0] + m[0], drag[1] + m[1]]; wake(); } });

  const fit = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(w, h, false); cam.aspect = w / h; last = performance.now(); wake(); };
  new ResizeObserver(fit).observe(canvas); fit();
  return { show, colors, go, jump(name) { pose = name; now = { ...goal() }; drag = [0, 0]; wake(); } };
}
