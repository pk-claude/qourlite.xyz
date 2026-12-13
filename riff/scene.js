/* Riffstorm 3D renderer: the highway is the dorsal deck of a starship, mirrored left to right.
    Reads the game state (window.G) each frame and draws it with three.js.
   If this file or three.js fails to load, index.html falls back to its flat 2D drawing. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const cvs = document.getElementById('gl');
const COLORS = window.COLORS, RAIL = window.RAIL;
const D1 = 26;                          // highway length at scale 1
let W = 1, H = 1, L = 5, S = 1, D = D1, bloomOn = true, ft = 0, fn = 0, lastNow = 0, fallT = 0;

const R = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
const scene = new THREE.Scene();
const BG = new THREE.Color(0x04050d), BG_STORM = new THREE.Color(0x0d0420);
scene.background = BG.clone(); scene.fog = new THREE.Fog(scene.background, 10, 30);
const cam = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);
const composer = new EffectComposer(R);
composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.4, 0.85);
composer.addPass(bloom); composer.addPass(new OutputPass());

/* ---- lights ---- */
const amb = new THREE.AmbientLight(0xb8c8ff, 0.6); scene.add(amb);
const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(0, 6, 4); scene.add(key);
const stageA = new THREE.PointLight(0x6aa8ff, 60, 0, 1.6), stageB = new THREE.PointLight(0x6aa8ff, 60, 0, 1.6);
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
const mBtnOff = std(col(0x0a1020), 0, { roughness: 0.35, metalness: 0.7 }), mBad = std(col(0xff2222), 2);
const mRail = std(col(RAIL[0]), 2.2), mLine = new THREE.MeshStandardMaterial({ color: 0x9fb4e0, roughness: 0.22, metalness: 0.95, emissive: 0x2a4a88, emissiveIntensity: 0.7 });
const mStrike = std(col(0xffffff), 0.3);

/* ---- highway ---- */
const hwTex = new THREE.CanvasTexture(document.createElement('canvas'));
hwTex.wrapT = THREE.RepeatWrapping; hwTex.colorSpace = THREE.SRGBColorSpace; hwTex.anisotropy = 4;
const mHw = new THREE.MeshStandardMaterial({ map: hwTex, roughness: 0.5, metalness: 0.55 });
const hw = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mHw); hw.rotation.x = -Math.PI / 2; scene.add(hw);
const box = new THREE.BoxGeometry(1, 1, 1);
const rails = [0, 1].map(() => { const m = new THREE.Mesh(box, mRail); scene.add(m); return m; });
const strike = new THREE.Mesh(box, mStrike); scene.add(strike);
const lines = []; for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(box, mLine); scene.add(m); lines.push(m); }
/* hull plating: panels, conduits, vents and running lights. Tiles top to bottom. */
function plating(g, w, h) {
  const rnd = Math.random, both = f => { f(0); f(-h); };
  g.fillStyle = '#0a0f1e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 900; i++) {
    const pw = 16 * (1 + (rnd() * 3 | 0)), ph = 16 * (1 + (rnd() * 5 | 0)), x = 16 * (rnd() * w / 16 | 0), y = 16 * (rnd() * h / 16 | 0), v = 12 + rnd() * 18 | 0;
    both(o => {
      g.fillStyle = '#04060c'; g.fillRect(x, y + o, pw, ph);
      g.fillStyle = 'rgb(' + v + ',' + (v + 6) + ',' + (v + 20) + ')'; g.fillRect(x + 1, y + o + 1, pw - 2, ph - 2);
      g.fillStyle = 'rgba(150,190,255,0.16)'; g.fillRect(x + 1, y + o + 1, pw - 2, 1);
      g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(x + 1, y + o + ph - 2, pw - 2, 1);
    });
  }
  for (let i = 0; i < w / 40; i++) {                                    // conduits with a lit core
    const x = 8 + rnd() * (w - 16) | 0; g.fillStyle = '#03050a'; g.fillRect(x, 0, 4, h); g.fillStyle = 'rgba(90,200,255,0.55)'; g.fillRect(x + 1.5, 0, 1, h);
  }
  for (let i = 0; i < w * h / 6000; i++) {                              // vents
    const x = 16 * (rnd() * w / 16 | 0) + 3, y = rnd() * h | 0;
    for (let k = 0; k < 5; k++) both(o => { g.fillStyle = '#020308'; g.fillRect(x, y + o + k * 4, 10, 2); g.fillStyle = 'rgba(120,160,255,0.25)'; g.fillRect(x, y + o + k * 4 + 2, 10, 1); });
  }
  const lc = ['#8fefff', '#ff7ad9', '#ffd98a', '#8fefff'];
  for (let i = 0; i < w * h / 1500; i++) {                              // running lights
    const x = rnd() * w | 0, y = rnd() * h | 0; g.fillStyle = lc[rnd() * 4 | 0]; both(o => g.fillRect(x, y + o, 2, 2));
  }
}
function paintHighway() {                               // the ship's dorsal deck: mirrored plating, a light rail down each lane
  const c = hwTex.image; c.width = 64 * L; c.height = 512; const g = c.getContext('2d'), w = c.width;
  plating(g, w, 512);
  g.save(); g.translate(w, 0); g.scale(-1, 1); g.drawImage(c, 0, 0, w / 2, 512, 0, 0, w / 2, 512); g.restore();   // mirror left onto right
  g.fillStyle = 'rgba(3,5,12,0.38)'; g.fillRect(0, 0, w, 512);                                                    // keep it dark so notes read
  for (let i = 0; i < L; i++) {
    g.fillStyle = COLORS[i]; g.globalAlpha = 0.07; g.fillRect(i * 64 + 3, 0, 58, 512);
    g.globalAlpha = 0.16; g.fillRect(i * 64 + 27, 0, 10, 512);
    g.globalAlpha = 0.85; g.fillRect(i * 64 + 31, 0, 2, 512);
    g.globalAlpha = 1; g.fillStyle = '#01020a'; g.fillRect(i * 64 - 1, 0, 3, 512);
    g.fillStyle = 'rgba(140,180,255,0.35)'; g.fillRect(i * 64 + 2, 0, 1, 512);
    for (let y = 0; y < 512; y += 64) { g.fillStyle = 'rgba(200,225,255,0.5)'; g.fillRect(i * 64 + 26, y, 12, 2); }
  }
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
function canvasTex(w, h, paint) { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const SH = 0.85;                                         // shoulder width (backdrop units)
const hullTex = canvasTex(128, 512, plating); hullTex.wrapT = THREE.RepeatWrapping; hullTex.repeat.set(1, (D1 + 3) / 4); hullTex.anisotropy = 4;
const mHull = new THREE.MeshBasicMaterial({ map: hullTex });
const side = f => [1, -1].map(sg => { const m = f(sg); bg.add(m); return m; });          // everything is built once and mirrored
const shoulders = side(sg => { const m = new THREE.Mesh(new THREE.PlaneGeometry(SH, D1 + 3), mHull); m.rotation.x = -Math.PI / 2; m.scale.x = sg; return m; });
const mLip = new THREE.MeshBasicMaterial({ color: 0x6aa8ff, toneMapped: false });
const lips = side(() => { const m = new THREE.Mesh(box, mLip); m.scale.set(0.05, 0.05, D1 + 3); return m; });

/* void falls: light pouring off both flanks of the hull and down into the dark */
const fallU = { uT: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color(0x7a2cff) }, uI: { value: 1 }, uK: { value: 1 }, uTrip: { value: 0.35 } };
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const mFall = new THREE.ShaderMaterial({ uniforms: fallU, vertexShader: VS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fragmentShader: `
  uniform float uT, uI, uK, uTrip; uniform vec3 uA, uB; varying vec2 vUv;
  float h(float n){ return fract(sin(n * 91.345) * 47453.5); }
  void main(){
    float f = 1.0 - vUv.y;
    float cx = vUv.x * 90.0 + uT * 1.4 + 0.7 * sin(f * 7.0 + uT * 0.8);
    float id = floor(cx), fx = fract(cx);
    float y = f * 5.0 - uT * (0.35 + h(id) * 0.9) * uK + h(id + 7.0) * 10.0;
    float streak = pow(fract(y), 4.0);
    float colm = smoothstep(0.5, 0.0, abs(fx - 0.5)) * step(0.3, h(id + 3.0));
    float sheet = 0.10 + 0.08 * sin(cx * 0.7 + uT + f * 9.0);
    vec3 pal = 0.5 + 0.5 * cos(6.2831 * (f * 1.4 - uT * 0.12 + h(id) * 0.25 + vec3(0.0, 0.33, 0.67)));
    vec3 c = mix(mix(uA, uB, f), pal, uTrip);
    float fade = smoothstep(0.0, 0.05, f) * pow(1.0 - f, 1.4) * smoothstep(1.0, 0.7, vUv.x);
    gl_FragColor = vec4(c * (streak * colm * colm * 1.7 + sheet) * fade * uI, 1.0);
  }` });
const gFall = new THREE.PlaneGeometry(1, 1, 1, 30);
{ const p = gFall.attributes.position, uv = gFall.attributes.uv, r = 2.4;
  for (let i = 0; i < p.count; i++) {
    const t = 1 - uv.getY(i), th = Math.min(1, t / 0.4) * Math.PI / 2;
    p.setXYZ(i, t < 0.4 ? r * Math.sin(th) : r, t < 0.4 ? -r * (1 - Math.cos(th)) : -r - (t - 0.4) / 0.6 * 16, 3 - uv.getX(i) * (D1 + 3));
  } }
const falls = side(sg => { const m = new THREE.Mesh(gFall, mFall); m.scale.x = sg; m.frustumCulled = false; return m; });

/* fins with a lamp at each tip, sliding past along both hull edges */
const NP = 16, posts = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0x1a2440 }), NP); bg.add(posts);
const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial(nofog({ color: 0x6aa8ff })), NP); bg.add(lamps);

/* raised hull detail: blocks of machinery along both shoulders, some with a lit strip, sliding past with the deck */
const NG = 140, mGreeb = new THREE.MeshStandardMaterial({ color: 0x27325a, roughness: 0.4, metalness: 0.75 });
const greeb = new THREE.InstancedMesh(box, mGreeb, NG); bg.add(greeb);
const glow = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: 0x6aa8ff, toneMapped: false }), NG); bg.add(glow);
const gd = []; for (let i = 0; i < NG / 2; i++) gd.push([0.06 + Math.random() * (SH - 0.36), 0.08 + Math.random() * 0.22, 0.04 + Math.random() * Math.random() * 0.3, 0.25 + Math.random() * 1.3, Math.random() * (D1 + 3), Math.random() < 0.4]);

/* the gate's housing: a hull ring studded with lamps, and a spire either side */
const mDark = new THREE.MeshBasicMaterial(nofog({ color: 0x10182f }));
const ringH = new THREE.Mesh(new THREE.TorusGeometry(3.3, 0.2, 6, 40), mDark); ringH.position.set(0, 2.0, -D1 * 1.12 - 0.1); bg.add(ringH);
const NL = 16, ringL = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial(nofog({ color: 0x6aa8ff })), NL + 2); bg.add(ringL);
for (let i = 0; i < NL; i++) { const a = (i + 0.5) / NL * Math.PI * 2; dummy0(ringL, i, Math.sin(a) * 3.3, 2.0 + Math.cos(a) * 3.3, -D1 * 1.12 + 0.15); }
side(sg => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.55, 7.5, 4), mDark); m.position.set(sg * 4.7, 2.6, -D1 * 1.1); return m; });
dummy0(ringL, NL, 4.7, 6.45, -D1 * 1.1); dummy0(ringL, NL + 1, -4.7, 6.45, -D1 * 1.1);
function dummy0(mesh, i, x, y, z) { const o = new THREE.Object3D(); o.position.set(x, y, z); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }

/* the gate ahead: a mirrored whirl of light around a black centre, with dashed rings turning inside it */
const gateU = { uT: { value: 0 }, uC: { value: new THREE.Color() }, uI: { value: 1 } };
const gate = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: gateU, vertexShader: VS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fragmentShader: `
  uniform float uT, uI; uniform vec3 uC; varying vec2 vUv;
  void main(){
    vec2 p = (vUv - 0.5) * 2.0; p.x = abs(p.x);
    float r = length(p), a = atan(p.y, p.x);
    float core = smoothstep(0.17, 0.23, r);
    float swirl = 0.5 + 0.5 * sin(7.0 * a + 9.0 * log(r + 0.02) - uT * 1.6);
    float rim = exp(-pow((r - 0.24) * 16.0, 2.0)) * 2.2;
    float rings = 0.0;
    for (int i = 0; i < 3; i++){
      float fi = float(i), R = 0.42 + fi * 0.17;
      rings += smoothstep(0.012, 0.0, abs(r - R)) * (0.35 + step(0.5, fract(a * (4.0 + fi * 3.0) / 3.1416 + uT * (0.25 - fi * 0.2))));
    }
    vec3 pal = 0.5 + 0.5 * cos(6.2831 * (r * 1.3 - uT * 0.1 + vec3(0.0, 0.33, 0.67)));
    vec3 c = pal * swirl * swirl * core * smoothstep(1.0, 0.25, r) * 0.6 + uC * (rim + rings) + uC * 0.25 * exp(-r * 3.0) * core;
    gl_FragColor = vec4(c * uI * smoothstep(1.0, 0.9, r), 1.0);
  }` }));
gate.position.set(0, 2.0, -D1 * 1.12); gate.scale.setScalar(6.4); bg.add(gate);

/* deep space: a nebula painted with four-way symmetry, and a mirrored field of stars streaming past */
const skyTex = canvasTex(1024, 512, (g, w, h) => {
  g.fillStyle = '#03040b'; g.fillRect(0, 0, w, h);
  const cs = ['90,40,200', '20,120,200', '200,40,150', '30,60,160'];
  for (let i = 0; i < 18; i++) {
    const u = Math.random() * w / 4, y = h * (0.25 + Math.random() * 0.5), rad = 40 + Math.random() * 120, c = cs[i % 4], al = 0.02 + Math.random() * 0.04;
    [u, w / 2 - u, w / 2 + u, w - u].forEach(x => { const r = g.createRadialGradient(x, y, 0, x, y, rad); r.addColorStop(0, 'rgba(' + c + ',' + al + ')'); r.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = r; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); });
  }
  for (let i = 0; i < 500; i++) { const u = Math.random() * w / 4, y = Math.random() * h, a = Math.random() * 0.7; g.fillStyle = 'rgba(220,230,255,' + a + ')'; [u, w / 2 - u, w / 2 + u, w - u].forEach(x => g.fillRect(x, y, 1.3, 1.3)); }
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.MeshBasicMaterial(nofog({ map: skyTex, side: THREE.BackSide, depthWrite: false }))); scene.add(sky);
const NST = 360, stPos = new Float32Array(NST * 3);
for (let i = 0; i < NST; i += 2) {
  const x = 3.2 + Math.random() * 30, y = -22 + Math.random() * 34, z = -70 + Math.random() * 64;
  stPos.set([x, y, z, -x, y, z], i * 3);
}
const stGeo = new THREE.BufferGeometry(); stGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
const stars = new THREE.Points(stGeo, new THREE.PointsMaterial(nofog({ size: 0.07, color: 0xcfe0ff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }))); stars.frustumCulled = false; bg.add(stars);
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
  rails.forEach((r, i) => { r.scale.set(0.07, 0.12, D + 3 * S); r.position.set((i ? 1 : -1) * (L / 2 + 0.035), 0.05, hw.position.z); });
  strike.scale.set(L, 0.03, 0.07); strike.position.set(0, 0.012, 0);
  const e = L / 2 / S + 0.09;                                            // hull edge in backdrop units
  shoulders.forEach((m, i) => m.position.set((i ? -1 : 1) * (e + SH / 2), -0.02, -(D1 + 3) / 2 + 3));
  lips.forEach((m, i) => m.position.set((i ? -1 : 1) * (e + SH), 0.01, -(D1 + 3) / 2 + 3));
  falls.forEach((m, i) => m.position.set((i ? -1 : 1) * (e + SH), 0, 0));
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
  const rc = st ? '#cff' : RAIL[window.base() - 1];
  mRail.color.set(rc); mRail.emissive.set(rc); mRail.emissiveIntensity = 0.55 + 0.35 * ph;
  mLine.emissive.set(st ? 0x2a8a88 : 0x2a4a88);
  amb.intensity = 0.5 + (st && Math.random() < 0.05 ? 0.9 : 0);                     // lightning flicker in Storm
  bloom.strength = st ? 0.48 : 0.4 + 0.1 * ph;
  const lx = (0.6 + 0.4 * Math.sin(T * 0.6)) * L * 1.2; stageA.position.set(lx, 4.5 * S, -D * 0.35); stageB.position.set(-lx, 4.5 * S, -D * 0.35);
  stageA.intensity = stageB.intensity = (6 + 20 * G.rock) * S * S;
  stageA.color.set(rc); stageB.color.set(rc);
  flash.intensity *= 0.82;
  hwTex.offset.y = (T * sp / 4) % 1;
  mHw.emissive.set(st ? 0x0a2848 : 0x060a1a); mHw.emissiveIntensity = 0.6 + 0.5 * ph;

  /* beat lines */
  let li = 0;
  for (let bi = Math.ceil(T / G.beat); bi * G.beat < T + A && li < lines.length; bi++) {
    const m = lines[li++], bar = bi % 4 == 0; m.visible = true;
    m.scale.set(L, 0.035, bar ? 0.11 : 0.05); m.position.set(0, 0.018, -(bi * G.beat - T) * sp);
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
    if (n.hit || d < -0.1 || ni >= notes.length || (G.hidden && !dead && d < A * 0.4)) continue;         // missed notes drop out just past the rings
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
  const gap = D1 / (NP / 2), sc = (T * D1 / A) % gap, e = L / 2 / S + 0.09 + SH;
  for (let i = 0; i < NP; i++) {
    const sg = i % 2 ? 1 : -1, z = -Math.floor(i / 2) * gap + sc - 1;
    dummy.position.set(sg * (e - 0.12), 0.32, z); dummy.rotation.set(0, 0, -sg * 0.35); dummy.scale.set(0.05, 0.7, 0.5); dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix);
    dummy.position.set(sg * e, 0.68, z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.7 + ph * (0.5 + G.rock)); dummy.updateMatrix(); lamps.setMatrixAt(i, dummy.matrix);
  }
  const e0 = e - SH, run = T * D1 / A, len = D1 + 3;
  for (let i = 0; i < NG; i++) {
    const g = gd[i >> 1], sg = i & 1 ? 1 : -1, z = 3 - len + (g[4] + run) % len, x = sg * (e0 + g[0] + g[1] / 2);
    dummy.rotation.set(0, 0, 0); dummy.position.set(x, g[2] / 2, z); dummy.scale.set(g[1], g[2], g[3]); dummy.updateMatrix(); greeb.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, g[2] + 0.006, z); dummy.scale.set(g[5] ? 0.025 : 0, 0.012, g[3] * 0.8); dummy.updateMatrix(); glow.setMatrixAt(i, dummy.matrix);
  }
  greeb.instanceMatrix.needsUpdate = true; glow.instanceMatrix.needsUpdate = true; glow.material.color.set(rc).multiplyScalar(0.6 + 0.6 * ph);
  ringL.material.color.set(rc).multiplyScalar(0.7 + 0.6 * ph);
  posts.instanceMatrix.needsUpdate = true; lamps.instanceMatrix.needsUpdate = true;
  lamps.material.color.set(rc); mLip.color.set(rc).multiplyScalar(0.7 + 0.5 * ph);
  hullTex.offset.y = (T * D1 / A / 4) % 1; mHull.color.setScalar(0.75 + 0.35 * ph * (0.4 + G.rock));
  const want = st ? 1 : 0.35; fallU.uTrip.value += (want - fallU.uTrip.value) * 0.06;
  fallT += dt * (st ? 2.6 : 1); fallU.uT.value = fallT; fallU.uA.value.set(rc); fallU.uI.value = 0.8 + 0.7 * G.rock + 0.15 * ph + (st ? 0.4 : 0);
  gateU.uT.value = fallT; gateU.uC.value.set(rc); gateU.uI.value = 0.8 + 0.5 * G.rock + 0.3 * ph + (st ? 0.35 : 0);
  const sv = dt * (st ? 60 : 9);
  for (let i = 0; i < NST; i++) { let z = stPos[i * 3 + 2] + sv; if (z > -6) z -= 64; stPos[i * 3 + 2] = z; }
  stGeo.attributes.position.needsUpdate = true; stars.material.size = (st ? 0.14 : 0.07) * S;

  /* camera: small sway, shake on a miss */
  const sh = T - G.shake < 0.15 ? 0.06 * S : 0;
  cam.position.set(Math.sin(T * 0.4) * 0.08 * S + (Math.random() - 0.5) * sh, 2.9 * S + (Math.random() - 0.5) * sh, 3.4 * S);
  cam.lookAt(0, 0, -3.0 * S);
  if (bloomOn) composer.render(); else R.render(scene, cam);
}

cvs.style.display = 'block';
window.R3 = { draw, resize, setup, pt, spark };
resize();
