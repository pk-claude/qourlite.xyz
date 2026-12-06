/* Riffstorm 3D renderer. Reads the game state (window.G) each frame and draws it with three.js.
   If this file or three.js fails to load, index.html falls back to its flat 2D drawing. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const cvs = document.getElementById('gl');
const COLORS = window.COLORS, RAIL = window.RAIL;
const D1 = 26;                          // highway length at scale 1
let W = 1, H = 1, L = 5, S = 1, D = D1, bloomOn = true, ft = 0, fn = 0, lastNow = 0;

const R = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const BG = new THREE.Color(0x0b0714), BG_STORM = new THREE.Color(0x031722);
scene.background = BG.clone(); scene.fog = new THREE.Fog(scene.background, 10, 30);
const cam = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);
const composer = new EffectComposer(R);
composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.4, 0.85);
composer.addPass(bloom); composer.addPass(new OutputPass());

/* ---- lights ---- */
const amb = new THREE.AmbientLight(0x8877cc, 0.55); scene.add(amb);
const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(-2, 6, 4); scene.add(key);
const stageA = new THREE.PointLight(0xff3d7f, 60, 0, 1.6), stageB = new THREE.PointLight(0x3d9bff, 60, 0, 1.6);
const flash = new THREE.PointLight(0xffffff, 0, 0, 1.8);
scene.add(stageA, stageB, flash);

/* ---- materials ---- */
const col = h => new THREE.Color(h);
const std = (c, e, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.28, metalness: 0.45 }, o));
const mBody = COLORS.map(c => std(col(c), 0.5));
const mTail = COLORS.map(c => std(col(c), 0.9, { roughness: 0.6, metalness: 0 }));
const mRing = COLORS.map(c => std(col(c), 0.6));
const mBtn = COLORS.map(c => std(col(c), 1.2));
const mDead = std(col(0x4a4460), 0.05), mCap = std(col(0xffffff), 0.45), mCapDead = std(col(0x6a6480), 0.05);
const mStar = std(col(0xffffff), 0.7), mHot = std(col(0xffffff), 1.5, { roughness: 1, metalness: 0 });
const mBtnOff = std(col(0x120a22), 0, { roughness: 0.35, metalness: 0.7 }), mBad = std(col(0xff2222), 2);
const mRail = std(col(RAIL[0]), 2.2), mLine = std(col(0x8a6ce0), 0.5, { transparent: true, opacity: 0.55 });
const mStrike = std(col(0xffffff), 0.3);

/* ---- highway ---- */
const hwTex = new THREE.CanvasTexture(document.createElement('canvas'));
hwTex.wrapT = THREE.RepeatWrapping; hwTex.colorSpace = THREE.SRGBColorSpace; hwTex.anisotropy = 4;
const mHw = new THREE.MeshStandardMaterial({ map: hwTex, roughness: 0.6, metalness: 0.3 });
const hw = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mHw); hw.rotation.x = -Math.PI / 2; scene.add(hw);
const box = new THREE.BoxGeometry(1, 1, 1);
const rails = [0, 1].map(() => { const m = new THREE.Mesh(box, mRail); scene.add(m); return m; });
const strike = new THREE.Mesh(box, mStrike); scene.add(strike);
const lines = []; for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(box, mLine); scene.add(m); lines.push(m); }
function paintHighway() {
  const c = hwTex.image; c.width = 64 * L; c.height = 256; const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, c.width, 0); gr.addColorStop(0, '#1b0f38'); gr.addColorStop(0.5, '#2b1a55'); gr.addColorStop(1, '#1b0f38');
  g.fillStyle = gr; g.fillRect(0, 0, c.width, 256);
  for (let i = 0; i < L; i++) {                                     // faint coloured strip down each lane
    g.fillStyle = COLORS[i]; g.globalAlpha = 0.07; g.fillRect(i * 64 + 6, 0, 52, 256);
    g.globalAlpha = 0.25; g.fillRect(i * 64 + 31, 0, 2, 256);
  }
  g.globalAlpha = 1; g.fillStyle = '#0a0518';
  for (let i = 1; i < L; i++) g.fillRect(i * 64 - 2, 0, 4, 256);
  g.globalAlpha = 0.05; g.fillStyle = '#fff';
  for (let y = 0; y < 256; y += 8) g.fillRect(0, y, c.width, 1);      // brushed-metal grain
  hwTex.needsUpdate = true;
}

/* ---- targets, notes, tails (pooled) ---- */
const gRing = new THREE.TorusGeometry(0.4, 0.055, 12, 36), gBtn = new THREE.CylinderGeometry(0.31, 0.34, 0.12, 28);
const gBody = new THREE.CylinderGeometry(0.33, 0.4, 0.16, 28), gCap = new THREE.SphereGeometry(0.2, 20, 10);
const gGem = new THREE.OctahedronGeometry(0.15);
const targets = COLORS.map((c, i) => {
  const g = new THREE.Group(), ring = new THREE.Mesh(gRing, mRing[i]), btn = new THREE.Mesh(gBtn, mBtnOff);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.07; g.add(ring, btn); scene.add(g); return { g, ring, btn };
});
const notes = []; for (let i = 0; i < 90; i++) {
  const g = new THREE.Group(), body = new THREE.Mesh(gBody, mBody[0]), cap = new THREE.Mesh(gCap, mCap), gem = new THREE.Mesh(gGem, mStar);
  body.position.y = 0.1; cap.position.y = 0.17; cap.scale.y = 0.4; gem.position.y = 0.52; g.add(body, cap, gem); g.visible = false; scene.add(g); notes.push({ g, body, cap, gem });
}
const tails = []; for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(box, mTail[0]); m.visible = false; scene.add(m); tails.push(m); }

/* ---- sparks ---- */
const NS = 320, sPos = new Float32Array(NS * 3), sCol = new Float32Array(NS * 3), sVel = new Float32Array(NS * 3), sAge = new Float32Array(NS).fill(9);
const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
const sMat = new THREE.PointsMaterial({ size: 0.1, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
const sparks = new THREE.Points(sGeo, sMat); sparks.frustumCulled = false; scene.add(sparks);
let sNext = 0;
function spark(lane, c, n) {
  const k = new THREE.Color(c);
  for (let i = 0; i < n * 2; i++) {
    const j = sNext = (sNext + 1) % NS;
    sPos[j * 3] = X(lane + 0.5); sPos[j * 3 + 1] = 0.2; sPos[j * 3 + 2] = 0;
    sVel[j * 3] = (Math.random() - 0.5) * 5; sVel[j * 3 + 1] = 2 + Math.random() * 6; sVel[j * 3 + 2] = (Math.random() - 0.3) * 4;
    sCol[j * 3] = k.r; sCol[j * 3 + 1] = k.g; sCol[j * 3 + 2] = k.b; sAge[j] = 0;
  }
  flash.color.copy(k); flash.intensity = 10 * S; flash.position.set(X(lane + 0.5), 0.9, 0.2);
}

/* ---- backdrop (built at scale 1, scaled with the camera) ---- */
const bg = new THREE.Group(); scene.add(bg);
const nofog = o => Object.assign({ fog: false, toneMapped: false }, o);
const sunC = document.createElement('canvas'); sunC.width = sunC.height = 256;
(function () {
  const g = sunC.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#ffe76b'); gr.addColorStop(0.55, '#ff7a3d'); gr.addColorStop(1, '#ff3d7f');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) g.fillRect(0, 138 + i * 17, 256, 3 + i * 1.6);
})();
const sunTex = new THREE.CanvasTexture(sunC); sunTex.colorSpace = THREE.SRGBColorSpace;
const sun = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 5.5), new THREE.MeshBasicMaterial(nofog({ map: sunTex, transparent: true })));
sun.position.set(0, 2.3, -D1 * 1.25); bg.add(sun);
const NE = 30, eq = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial(nofog({})), NE);
for (let i = 0; i < NE; i++) eq.setColorAt(i, new THREE.Color().setHSL(0.72 + 0.2 * Math.abs(i - NE / 2 + 0.5) / (NE / 2), 0.85, 0.2));
bg.add(eq);
const NP = 16, posts = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial(nofog({ color: 0xb48cff })), NP); bg.add(posts);
const grid = new THREE.GridHelper(120, 60, 0xff3d9a, 0x5a2d9a); grid.position.y = -1.1; grid.material.transparent = true; grid.material.opacity = 0.45; bg.add(grid);
const stPos = new Float32Array(500 * 3);
for (let i = 0; i < 500; i++) { stPos[i * 3] = (Math.random() - 0.5) * 120; stPos[i * 3 + 1] = Math.random() * 45 + 1; stPos[i * 3 + 2] = -D1 * 1.3 - Math.random() * 10; }
const stGeo = new THREE.BufferGeometry(); stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
bg.add(new THREE.Points(stGeo, new THREE.PointsMaterial(nofog({ size: 0.22, color: 0xcfc4ff, transparent: true, opacity: 0.8 }))));
const gBeam = new THREE.ConeGeometry(2.6, 34, 24, 1, true); gBeam.translate(0, -17, 0);
const beams = COLORS.map((c, i) => {
  const m = new THREE.Mesh(gBeam, new THREE.MeshBasicMaterial(nofog({ color: c, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  m.position.set((i - 2) * 6, 22, -D1 * 0.95); bg.add(m); return m;
});
const dummy = new THREE.Object3D();

/* ---- layout ---- */
function X(pos) { return pos - L / 2; }
function fit() {                         // dolly the camera until the strike line spans the touch lanes on screen
  cam.aspect = W / H; cam.updateProjectionMatrix();
  const want = Math.min(W, 520), v = new THREE.Vector3();
  let lo = 0.2, hi = 12;
  for (let i = 0; i < 30; i++) {
    S = (lo + hi) / 2; cam.position.set(0, 2.9 * S, 3.4 * S); cam.lookAt(0, 0, -3.0 * S); cam.updateMatrixWorld();
    const px = v.set(L / 2, 0, 0).project(cam).x * W;         // full width in px = ndc * W
    if (px > want) lo = S; else hi = S;
  }
  D = D1 * S;
  scene.fog.near = D * 0.55; scene.fog.far = D * 1.02;
  bg.scale.setScalar(S);
  hw.scale.set(L, D + 3 * S, 1); hw.position.z = -(D + 3 * S) / 2 + 3 * S;
  hwTex.repeat.set(1, (D + 3 * S) / 4);
  rails.forEach((r, i) => { r.scale.set(0.12, 0.22, D + 3 * S); r.position.set((i ? 1 : -1) * (L / 2 + 0.06), 0.08, hw.position.z); });
  strike.scale.set(L, 0.03, 0.07); strike.position.set(0, 0.012, 0);
  targets.forEach((t, i) => { t.g.visible = i < L; t.g.position.set(X(i + 0.5), 0, 0); });
  sMat.size = 0.1 * Math.max(1, S * 0.6);
}
function resize() {
  W = innerWidth; H = innerHeight;
  const pr = Math.min(window.devicePixelRatio || 1, bloomOn ? 1.5 : 1);
  R.setPixelRatio(pr); R.setSize(W, H, false); composer.setPixelRatio(pr); composer.setSize(W, H);
  fit();
}
function setup() { L = window.G.df.lanes; paintHighway(); fit(); fn = 0; ft = 0; }
function pt(pos) {                       // screen position of a lane spot on the strike line
  const v = new THREE.Vector3(X(pos), 0.1, 0).project(cam);
  return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H, s: 1, lw: Math.min(W, 520) / L };
}

/* ---- per frame ---- */
function draw(T) {
  const G = window.G, A = G.ahead, sp = D / A, st = G.storm, ph = 1 - (((T / G.beat) % 1) + 1) % 1;
  const real = performance.now(), dt = Math.min(0.05, (real - lastNow) / 1000 || 0.016); lastNow = real;
  if (fn < 150 && !window.noGov) { fn++; ft += dt; if (fn == 150 && ft / 150 > 0.03 && bloomOn) { bloomOn = false; resize(); } }   // slow device: drop the glow pass

  /* mood */
  scene.background.lerp(st ? BG_STORM : BG, 0.1); scene.fog.color.copy(scene.background);
  const rc = st ? '#8ff' : RAIL[window.base() - 1];
  mRail.color.set(rc); mRail.emissive.set(rc); mRail.emissiveIntensity = 0.9 + 0.5 * ph;
  mLine.color.set(st ? 0x4fffdd : 0x8a6ce0); mLine.emissive.copy(mLine.color);
  amb.intensity = 0.5 + (st && Math.random() < 0.05 ? 0.9 : 0);                     // lightning flicker in Storm
  bloom.strength = st ? 0.6 : 0.4 + 0.1 * ph;
  stageA.position.set(Math.sin(T * 0.7) * L * 1.2, 5 * S, -D * 0.25); stageB.position.set(Math.cos(T * 0.5) * L * 1.2, 4 * S, -D * 0.5);
  stageA.intensity = stageB.intensity = (6 + 20 * G.rock) * S * S;
  stageA.color.set(st ? 0x33ffff : 0xff3d7f);
  flash.intensity *= 0.82;
  hwTex.offset.y = (T * sp / 4) % 1;
  mHw.emissive.set(st ? 0x0a3848 : 0x0c0620); mHw.emissiveIntensity = 0.6 + 0.5 * ph;

  /* beat lines */
  let li = 0;
  for (let bi = Math.ceil(T / G.beat); bi * G.beat < T + A && li < lines.length; bi++) {
    const m = lines[li++], bar = bi % 4 == 0; m.visible = true;
    m.scale.set(L, 0.02, bar ? 0.12 : 0.05); m.position.set(0, 0.012, -(bi * G.beat - T) * sp);
  }
  for (; li < lines.length; li++) lines[li].visible = false;

  /* targets */
  for (let i = 0; i < L; i++) {
    const t = targets[i], on = T - G.flash[i] < 0.12 || window.down(i), bad = T - G.bad[i] < 0.18;
    t.btn.material = G.hold[i] ? mHot : on ? mBtn[i] : mBtnOff; t.btn.position.y = on ? 0.03 : 0.07;
    t.ring.material = bad ? mBad : mRing[i]; t.ring.scale.setScalar(on ? 1.08 : 1);
  }

  /* notes and tails */
  let ni = 0, ti = 0;
  for (let i = G.ni; i < G.notes.length; i++) {
    const n = G.notes[i], d = n.t - T;
    if (d > A) break;
    if (n.done || (n.hit && !n.len)) continue;
    const holding = G.hold[n.lane] === n, dead = n.miss || n.drop !== undefined, x = X(n.lane + 0.5);
    if (n.len && ti < tails.length) {
      const d1 = Math.max(-0.12, (holding ? T : n.drop !== undefined ? n.drop : n.t) - T), d2 = Math.min(A, n.t + n.len - T);
      if (d2 > d1) {
        const m = tails[ti++]; m.visible = true; m.material = dead ? mDead : holding ? (Math.random() < 0.5 ? mHot : mTail[n.lane]) : mTail[n.lane];
        m.scale.set(holding ? 0.3 : 0.2, 0.06, (d2 - d1) * sp); m.position.set(x, 0.05, -(d1 + d2) / 2 * sp);
      }
    }
    if (n.hit || d < -0.1 || ni >= notes.length) continue;         // missed notes drop out just past the rings
    const o = notes[ni++]; o.g.visible = true; o.g.position.set(x, 0, -Math.max(d, -0.12) * sp);
    const star = n.star && !dead;
    o.body.material = dead ? mDead : star ? mStar : mBody[n.lane];
    o.cap.material = dead ? mCapDead : star ? mBody[n.lane] : mCap;
    o.gem.visible = !!star; if (star) { o.gem.rotation.y = T * 4 + i; o.gem.position.y = 0.52 + 0.06 * Math.sin(T * 6 + i); }
    o.g.scale.setScalar(star ? 1.08 + 0.06 * ph : 1);
  }
  for (; ni < notes.length; ni++) notes[ni].g.visible = false;
  for (; ti < tails.length; ti++) tails[ti].visible = false;

  /* sparks */
  for (let j = 0; j < NS; j++) {
    if (sAge[j] > 0.6) { sPos[j * 3 + 1] = -99; continue; }
    sAge[j] += dt; sVel[j * 3 + 1] -= 16 * dt;
    sPos[j * 3] += sVel[j * 3] * dt; sPos[j * 3 + 1] += sVel[j * 3 + 1] * dt; sPos[j * 3 + 2] += sVel[j * 3 + 2] * dt;
  }
  sGeo.attributes.position.needsUpdate = true; sGeo.attributes.color.needsUpdate = true;

  /* backdrop */
  for (let i = 0; i < NE; i++) {
    const h = 0.6 + (0.5 + 0.5 * Math.sin(T * 3.1 + i * 1.3) * Math.sin(T * 1.7 + i * 0.6)) * (1 + 3 * G.rock) * (0.55 + 0.45 * ph);
    dummy.position.set((i - NE / 2 + 0.5) * 1.5, h / 2 - 1, -D1 * 1.15); dummy.scale.set(1.1, h, 0.4); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); eq.setMatrixAt(i, dummy.matrix);
  }
  eq.instanceMatrix.needsUpdate = true;
  const gap = D1 / (NP / 2), sc = (T * D1 / A) % gap;
  for (let i = 0; i < NP; i++) {
    const side = i % 2 ? 1 : -1, z = -Math.floor(i / 2) * gap + sc - 1;
    dummy.position.set(side * (L / 2 / S + 1.1), 0.1, z); dummy.scale.set(0.06, 1.3, 0.06); dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix);
  }
  posts.instanceMatrix.needsUpdate = true; posts.material.color.set(rc).multiplyScalar(0.6);
  grid.position.z = (T * D1 / A) % 2;
  beams.forEach((b, i) => { b.rotation.z = Math.sin(T * 0.6 + i * 1.7) * 0.45; b.material.opacity = (0.015 + 0.04 * G.rock) * (0.6 + 0.4 * ph); b.material.color.set(st ? '#5cf' : COLORS[i]); });
  sun.material.color.set(st ? 0x3c88a0 : 0xb0a0a0); sun.scale.setScalar(1 + 0.03 * ph);

  /* camera: small sway, shake on a miss */
  const sh = T - G.shake < 0.15 ? 0.06 * S : 0;
  cam.position.set(Math.sin(T * 0.4) * 0.08 * S + (Math.random() - 0.5) * sh, 2.9 * S + (Math.random() - 0.5) * sh, 3.4 * S);
  cam.lookAt(0, 0, -3.0 * S);
  if (bloomOn) composer.render(); else R.render(scene, cam);
}

cvs.style.display = 'block';
window.R3 = { draw, resize, setup, pt, spark };
resize();
