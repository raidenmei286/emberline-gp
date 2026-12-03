// effects.js — one pooled THREE.Points cloud for everything ephemeral:
// drift smoke, off-road dust, snow spray, wall-scrape sparks, boost
// flames and finish-line confetti. Particles live in flat arrays and are
// recycled, so the game never allocates in its frame loop.

const MAX = 1100;

export class Effects {
  constructor(scene) {
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX); // seconds remaining
    this.span = new Float32Array(MAX); // total life
    this.grow = new Float32Array(MAX); // size growth per second
    this.grav = new Float32Array(MAX);
    this.head = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    // soft round sprite, drawn once on a canvas: without it every
    // particle renders as a hard square card
    const cv = document.createElement("canvas");
    cv.width = cv.height = 64;
    const cx = cv.getContext("2d");
    const grad = cx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, "rgba(255,255,255,0.85)");
    grad.addColorStop(0.55, "rgba(255,255,255,0.38)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    cx.fillStyle = grad;
    cx.fillRect(0, 0, 64, 64);
    const sprite = new THREE.CanvasTexture(cv);
    const mat = new THREE.PointsMaterial({
      size: 1.25, vertexColors: true, transparent: true, opacity: 0.7,
      depthWrite: false, sizeAttenuation: true, map: sprite,
      alphaTest: 0.02,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 8;
    scene.add(this.points);
    for (let i = 0; i < MAX; i++) this.pos[i * 3 + 1] = -50;
  }

  spawn(x, y, z, vx, vy, vz, life, r, g, b, grav = 0, grow = 0) {
    const i = this.head; this.head = (this.head + 1) % MAX;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = r; this.col[i * 3 + 1] = g; this.col[i * 3 + 2] = b;
    this.life[i] = life; this.span[i] = life;
    this.grav[i] = grav; this.grow[i] = grow;
  }

  driftSmoke(x, y, z, tint) {
    const s = 0.9;
    this.spawn(x + (Math.random() - 0.5) * s, y, z + (Math.random() - 0.5) * s,
      (Math.random() - 0.5) * 1.6, 1.1 + Math.random(), (Math.random() - 0.5) * 1.6,
      0.7 + Math.random() * 0.5, tint, tint, tint, -0.4, 1);
  }

  dust(x, y, z, r, g, b, n = 2) {
    for (let k = 0; k < n; k++)
      this.spawn(x, y + 0.2, z, (Math.random() - 0.5) * 3.4, 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 3.4,
        0.55 + Math.random() * 0.4, r, g, b, -0.8, 1);
  }

  sparks(x, y, z, n = 3) {
    for (let k = 0; k < n; k++)
      this.spawn(x, y + 0.25, z, (Math.random() - 0.5) * 6, 1.5 + Math.random() * 2.6, (Math.random() - 0.5) * 6,
        0.28 + Math.random() * 0.2, 1, 0.62, 0.12, 5, 0);
  }

  flame(x, y, z, backX, backZ) {
    this.spawn(x, y, z, backX * 6 + (Math.random() - 0.5), 0.8, backZ * 6 + (Math.random() - 0.5),
      0.22, 1, 0.55, 0.1, 0, 0);
  }

  confetti(x, y, z) {
    const palette = [[1, 0.35, 0.1], [1, 0.8, 0.2], [0.3, 0.9, 0.5], [0.4, 0.6, 1], [1, 0.5, 0.8]];
    for (let k = 0; k < 5; k++) {
      const [r, g, b] = palette[k % palette.length];
      this.spawn(x + (Math.random() - 0.5) * 10, y + Math.random() * 2, z + (Math.random() - 0.5) * 3,
        (Math.random() - 0.5) * 2, -0.6 - Math.random(), (Math.random() - 0.5) * 2,
        1.6 + Math.random(), r, g, b, 1.6, 0);
    }
  }

  update(dt) {
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -50; continue; }
      this.vel[i * 3 + 1] -= this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.pos[i * 3 + 1] < 0.05) this.pos[i * 3 + 1] = 0.05;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
