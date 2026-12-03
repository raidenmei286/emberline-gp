// emberline.js — the game's hook. While the player drifts, this module
// lays a ribbon of scorched, glowing asphalt along the car's path. The
// ribbon persists for the whole race, and riding back over it is what
// charges the boost — so the fastest line on lap 3 is the one you burned
// on lap 1. Points are bucketed by track sample so the "am I on my line?"
// query stays cheap.

const MAX_POINTS = 2800;
const HALF_WIDE = 1.35; // outer glow ribbon half width
const HALF_CORE = 0.62; // bright core half width

export class EmberLine {
  constructor(scene) {
    this.points = []; // {x, z, idx}
    this.buckets = new Map(); // sample idx -> array of point refs
    this.count = 0;
    this.meshes = [];
    // the core ribbon uses normal blending: additive over sunlit grey
    // asphalt saturates to white and the ember hue is lost. The wide
    // halo stays additive so the stripe still feels like it glows.
    // Colours are converted from sRGB so they land as authored after
    // the renderer's sRGB output pass (raw hex brightens to yellow).
    for (const [half, hex, opacity, blending] of [
      [HALF_WIDE, 0xff2a00, 0.32, THREE.AdditiveBlending],
      [HALF_CORE, 0xff5500, 0.96, THREE.NormalBlending],
    ]) {
      const color = new THREE.Color(hex).convertSRGBToLinear();
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_POINTS * 2 * 3), 3));
      const idx = [];
      for (let i = 0; i < MAX_POINTS - 1; i++) {
        const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
        idx.push(a, b, c, b, d, c);
      }
      geo.setIndex(idx);
      geo.setDrawRange(0, 0);
      const mat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity,
        blending, depthWrite: false,
        side: THREE.DoubleSide, // ribbon winding varies with corner direction
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      scene.add(mesh);
      this.meshes.push({ mesh, half, mat, baseOpacity: opacity });
    }
    this.lastX = null; this.lastZ = null;
  }

  // Lay a point if we have travelled far enough from the previous one.
  // (nx, nz) is the road normal at the car, idx its nearest track sample.
  lay(x, z, nx, nz, idx) {
    if (this.count >= MAX_POINTS) return;
    if (this.lastX !== null) {
      const dx = x - this.lastX, dz = z - this.lastZ;
      if (dx * dx + dz * dz < 1.15 * 1.15) return;
    }
    this.lastX = x; this.lastZ = z;
    const p = { x, z, idx };
    this.points.push(p);
    if (!this.buckets.has(idx)) this.buckets.set(idx, []);
    this.buckets.get(idx).push(p);
    const i = this.count;
    for (const { mesh, half } of this.meshes) {
      const arr = mesh.geometry.attributes.position.array;
      const j = i * 6;
      arr[j] = x + nx * half; arr[j + 1] = 0.045; arr[j + 2] = z + nz * half;
      arr[j + 3] = x - nx * half; arr[j + 4] = 0.045; arr[j + 5] = z - nz * half;
      mesh.geometry.attributes.position.needsUpdate = true;
      mesh.geometry.setDrawRange(0, Math.max(0, (this.count) * 6));
    }
    this.count++;
  }

  // Is (x, z) — near track sample idx — riding on the burned line?
  onLine(x, z, idx, sampleCount) {
    for (let k = -3; k <= 3; k++) {
      const b = this.buckets.get(((idx + k) % sampleCount + sampleCount) % sampleCount);
      if (!b) continue;
      for (const p of b) {
        const dx = p.x - x, dz = p.z - z;
        if (dx * dx + dz * dz < 1.95 * 1.95) return true;
      }
    }
    return false;
  }

  pulse(t) {
    for (const { mat, baseOpacity } of this.meshes)
      mat.opacity = baseOpacity * (0.88 + 0.12 * Math.sin(t * 3.1));
  }

  clear() {
    this.points = [];
    this.buckets.clear();
    this.count = 0;
    this.lastX = null; this.lastZ = null;
    for (const { mesh } of this.meshes) mesh.geometry.setDrawRange(0, 0);
  }

  get pointCount() { return this.count; }
}
