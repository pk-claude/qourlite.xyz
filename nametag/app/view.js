// Shared 3D pieces: light, plastic, and turning finished parts into something three.js can draw.
import * as T from '../vendor/three.min.js';
import { filament } from '../engine/catalog.js';

// A picture drawn in code, ready to put on a surface.
export function paint(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

// A dark room with soft light panels. Its reflection is what makes edges and metallic plastics shine.
export function studioLight(r) {
  const room = new T.Scene(), add = (x, y, z, w, h, k, tint = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new T.Mesh(new T.BoxGeometry(60, 60, 60), new T.MeshBasicMaterial({ color: 0x23262a, side: T.BackSide })));
  add(0, 22, 9, 30, 9, 9); add(-24, 6, 14, 6, 26, 7); add(25, 3, 8, 4, 26, 6, 0xffe2cf); add(8, 5, 28, 26, 5, 2.2); add(0, -22, 10, 34, 10, 0.7, 0xffb184); add(0, 8, -26, 40, 6, 3);
  const pm = new T.PMREMGenerator(r), t = pm.fromScene(room, 0.02).texture; pm.dispose(); room.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); }); return t;
}

const FINISH = { basic: { roughness: 0.42, metalness: 0 }, matte: { roughness: 0.82, metalness: 0 }, silk: { roughness: 0.24, metalness: 0.62 }, metal: { roughness: 0.4, metalness: 0.5 }, glow: { roughness: 0.6, metalness: 0 } };
// Plastic in a filament's color, with the fine lines a printer leaves. The lines fade out before they are too small to draw.
// deep = height below which upward faces lie at the bottom of a molded pattern, where less light gets in.
export function plastic(id, clip, deep = -99) {
  const f = filament(id), m = new T.MeshPhysicalMaterial({ ...FINISH[f.kind], color: f.hex === '#101010' ? '#2b2b2f' : f.hex, specularIntensity: 0.6, clippingPlanes: clip || null, clipShadows: true });
  if (f.kind === 'glow') { m.emissive = new T.Color(f.hex); m.emissiveIntensity = 0.28; }
  m.onBeforeCompile = s => {
    s.uniforms.uDeep = { value: deep };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vO, vA, vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vO = normal; vA = normalMatrix * vec3(0.7071, 0.7071, 0.0); vU = normalMatrix * vec3(0.0, 0.0, 1.0);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDeep;\nvarying vec3 vP, vO, vA, vU;\nfloat groove(float c, float a) { return a * sin(6.2832 * c) * (1.0 - smoothstep(0.22, 0.5, fwidth(c))); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vP.z < uDeep) diffuseColor.rgb *= mix(0.72, 0.56, step(0.9, vO.z));')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nfloat flatTop = smoothstep(0.9, 0.99, abs(vO.z));\nnormal = normalize(normal + flatTop * groove(dot(vP.xy, vec2(0.7071)) / 0.42, 0.075) * vA + (1.0 - flatTop) * groove(vP.z / 0.2, 0.16) * vU);');
  };
  return m;
}

// A finished part as three.js wants it. The worker has already worked out the shading.
export function solid({ P, N }) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); return g; }

export const colorOf = (d, k) => (k === 'accent' ? d.accent || d.text : d[k]);
export const steel = () => new T.MeshStandardMaterial({ color: 0xf4f6f8, metalness: 0.62, roughness: 0.36, envMapIntensity: 2.2 });
export const disc = (d, mat) => new T.Mesh(new T.CylinderGeometry(d.md / 2, d.md / 2, d.mt, 48).rotateX(Math.PI / 2), mat);

// Small pictures of finished tags for the look and option cards. One hidden canvas draws them all.
export function createShots(w = 480, h = 236) {
  let r = null, scene, cam, tag; const REST = { spin: -0.34, tilt: 0.2, close: 1 };
  function start() {
    r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(w, h, false); r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 1.02;
    scene = new T.Scene(); scene.environment = studioLight(r); scene.environmentIntensity = 0.62; cam = new T.PerspectiveCamera(20, w / h, 10, 900); tag = new T.Group(); scene.add(tag);
    const key = new T.DirectionalLight(0xffffff, 2.3); key.position.set(-50, 90, 150); scene.add(key); const rim = new T.DirectionalLight(0xffc9a3, 1.1); rim.position.set(90, 20, 40); scene.add(rim);
  }
  // Sets one tag up. Draw it once, or again and again while it turns, then let it go.
  function pose(b, d) {
    if (!r) start(); const g = new T.Group();
    for (const p of b.parts) if (p.role !== 'backer') { const m = new T.Mesh(solid(p), plastic(colorOf(d, p.color), null, p.id === 'plate' ? b.z.plateTop - 0.02 : -99)); m.position.z = -b.size.t / 2; g.add(m); }
    return {
      draw(canvas, o) {
        const { spin, tilt, close, at = [0, 0] } = { ...REST, ...o }, f = Math.tan(cam.fov * Math.PI / 360); tag.add(g); tag.rotation.set(tilt, spin, 0);
        cam.position.z = close * Math.max((b.size.w * Math.cos(REST.spin) + 11) / (2 * f * cam.aspect), (b.size.h + 9) / (2 * f)); cam.clearViewOffset(); cam.updateMatrixWorld(); tag.updateMatrixWorld();
        let lo = [9, 9], hi = [-9, -9]; for (const x of [-1, 1]) for (const y of [-1, 1]) { const v = new T.Vector3(x * b.size.w / 2, y * b.size.h / 2, 0).applyMatrix4(tag.matrixWorld).project(cam); lo = [Math.min(lo[0], v.x), Math.min(lo[1], v.y)]; hi = [Math.max(hi[0], v.x), Math.max(hi[1], v.y)]; }
        const aim = i => (lo[i] + hi[i] + at[i] * (hi[i] - lo[i])) / 4; cam.setViewOffset(w, h, aim(0) * w, -aim(1) * h, w, h); r.render(scene, cam); tag.remove(g); // centered as the eye sees it, or aimed at a corner
        if (canvas.width !== w) { canvas.width = w; canvas.height = h; } const x = canvas.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(r.domElement, 0, 0);
      },
      free() { for (const m of g.children) { m.geometry.dispose(); m.material.dispose(); } },
    };
  }
  return { REST, pose, shot(b, d, canvas, o) { const p = pose(b, d); p.draw(canvas, o); p.free(); } };
}
