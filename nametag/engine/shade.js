// Prepares a part for drawing (runs in the background worker). Smooth curves, sharp edges. Each face counts by its area, so hairline triangles leave no marks.
export function shade({ pos, tri }) {
  const n = tri.length / 3, P = new Float32Array(n * 9), N = new Float32Array(n * 9), F = new Float32Array(n * 3), A = new Float32Array(n), head = new Map(), next = new Int32Array(n * 3).fill(-1), first = new Int32Array(n * 3);
  for (let t = 0; t < n; t++) {
    const a = tri[t * 3] * 3, b = tri[t * 3 + 1] * 3, c = tri[t * 3 + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], wx = pos[c] - pos[a], wy = pos[c + 1] - pos[a + 1], wz = pos[c + 2] - pos[a + 2];
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z) || 1e-12; A[t] = l; F[t * 3] = x / l; F[t * 3 + 1] = y / l; F[t * 3 + 2] = z / l;
    for (let k = 0; k < 3; k++) {
      const v = tri[t * 3 + k] * 3, i = t * 9 + k * 3; P[i] = pos[v]; P[i + 1] = pos[v + 1]; P[i + 2] = pos[v + 2];
      const id = (Math.round(pos[v] * 400) + 32768) * 4294967296 + (Math.round(pos[v + 1] * 400) + 32768) * 65536 + Math.round(pos[v + 2] * 400) + 8192, c1 = t * 3 + k, h = head.get(id); first[c1] = id; if (h !== undefined) next[c1] = h; head.set(id, c1); F.ids ??= new Float64Array(n * 3); F.ids[c1] = id;
    }
  }
  for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
    const h = head.get(F.ids[t * 3 + k]); let ref = t; if (A[t] < 1e-3) for (let q = h; q >= 0; q = next[q]) { const o = (q / 3) | 0; if (A[o] > A[ref]) ref = o; } // hairlines borrow their neighbour's direction
    let x = 0, y = 0, z = 0; const rx = F[ref * 3], ry = F[ref * 3 + 1], rz = F[ref * 3 + 2];
    for (let q = h; q >= 0; q = next[q]) { const o = (q / 3) | 0; if (F[o * 3] * rx + F[o * 3 + 1] * ry + F[o * 3 + 2] * rz > 0.86) { x += F[o * 3] * A[o]; y += F[o * 3 + 1] * A[o]; z += F[o * 3 + 2] * A[o]; } }
    const l = Math.hypot(x, y, z) || 1, i = t * 9 + k * 3; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l;
  }
  return { P, N };
}
