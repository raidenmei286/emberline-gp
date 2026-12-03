// track.js — builds a stage's circuit from its centre-line spline:
// the asphalt ribbon with PBR maps, shoulders, edge lines, centre dashes,
// corner kerbs, the start gantry and finish line, textured ground, horizon
// hills and the biome's props. Also owns the spline maths every other
// module needs: nearest-sample lookup, progress lookup, corner speeds.

import { ROAD_HALF, SAMPLES, TUNING } from "./config.js";
import { mulberry32, range } from "./random.js";

function ribbon(samples, offsetA, offsetB, y, vScale) {
  const rows = samples.length + 1;
  const pos = new Float32Array(rows * 2 * 3);
  const uv = new Float32Array(rows * 2 * 2);
  const idx = [];
  for (let i = 0; i < rows; i++) {
    const s = samples[i % samples.length];
    for (let k = 0; k < 2; k++) {
      const off = k === 0 ? offsetA : offsetB;
      const j = (i * 2 + k) * 3;
      pos[j] = s.pos.x + s.nor.x * off;
      pos[j + 1] = y;
      pos[j + 2] = s.pos.z + s.nor.z * off;
      uv[(i * 2 + k) * 2] = k;
      uv[(i * 2 + k) * 2 + 1] = s.cum / vScale;
    }
    if (i < samples.length) {
      const a = i * 2, b = i * 2 + 1, c = i * 2 + 2, d = i * 2 + 3;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function checkerTexture(cols, rows, dark = "#15161c", light = "#f2f2ee") {
  const c = document.createElement("canvas"); c.width = cols * 32; c.height = rows * 32;
  const g = c.getContext("2d");
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    g.fillStyle = (x + y) % 2 ? dark : light;
    g.fillRect(x * 32, y * 32, 32, 32);
  }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  return t;
}

function bannerTexture(stageName) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = "#14161d"; g.fillRect(0, 0, 1024, 128);
  for (let x = 0; x < 32; x++) {
    g.fillStyle = x % 2 ? "#14161d" : "#f2f2ee";
    g.fillRect(x * 32, 0, 32, 18); g.fillRect(x * 32, 110, 32, 18);
    g.fillStyle = x % 2 ? "#f2f2ee" : "#14161d";
    g.fillRect(x * 32, 18, 32, 0);
  }
  g.fillStyle = "#ffb03a";
  g.font = "900 54px 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(`EMBERLINE GP — ${stageName.toUpperCase()}`, 512, 66);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}

export function buildTrack(stage, textureLoader) {
  const pts = stage.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
  const samples = [];
  let cum = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const u = i / SAMPLES;
    const pos = curve.getPointAt(u); pos.y = 0;
    const tan = curve.getTangentAt(u); tan.y = 0; tan.normalize();
    const nor = new THREE.Vector3(-tan.z, 0, tan.x);
    if (i > 0) cum += pos.distanceTo(samples[i - 1].pos);
    samples.push({ pos, tan, nor, cum, u });
  }
  const length = cum + samples[0].pos.distanceTo(samples[SAMPLES - 1].pos);
  for (const s of samples) s.s = (s.cum / length) * SAMPLES; // sample-index space

  // corner speeds for the AI + kerb placement from tangent swing
  const cornerSpeed = new Float32Array(SAMPLES);
  const turnSign = new Float32Array(SAMPLES);
  for (let i = 0; i < SAMPLES; i++) {
    const a = samples[(i - 4 + SAMPLES) % SAMPLES].tan;
    const b = samples[(i + 4) % SAMPLES].tan;
    const cross = a.x * b.z - a.z * b.x;
    const dot = Math.max(-1, Math.min(1, a.x * b.x + a.z * b.z));
    const ang = Math.acos(dot);
    const segLen = (length / SAMPLES) * 8;
    const curvature = ang / Math.max(segLen, 1);
    cornerSpeed[i] = Math.max(12.5, Math.min(TUNING.maxSpeed * 1.02, Math.sqrt(13.5 / Math.max(curvature, 1e-4))));
    turnSign[i] = cross >= 0 ? 1 : -1;
  }

  const group = new THREE.Group();
  const tex = (p, srgb = true) => {
    const t = textureLoader.load(p);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    return t;
  };

  // ground
  const groundMat = new THREE.MeshStandardMaterial({
    map: tex(stage.groundTex), normalMap: tex(stage.groundNor, false),
    color: stage.groundTint, roughness: 0.96, metalness: 0,
  });
  groundMat.map.repeat.set(stage.groundRepeat, stage.groundRepeat);
  groundMat.normalMap.repeat.set(stage.groundRepeat, stage.groundRepeat);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(760, 56), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.08;
  ground.receiveShadow = true;
  group.add(ground);

  // horizon hills: jittered, squashed cones so the skyline reads as
  // irregular ridges rather than a ring of perfect pyramids
  const rng = mulberry32(stage.id.length * 7919 + 13);
  const hillMat = new THREE.MeshStandardMaterial({ color: stage.groundTint, roughness: 1, flatShading: true });
  hillMat.color.multiplyScalar(0.68);
  for (let k = 0; k < 30; k++) {
    const a = (k / 30) * Math.PI * 2 + range(rng, -0.08, 0.08);
    const r = range(rng, 430, 660);
    const geo = new THREE.ConeGeometry(range(rng, 120, 240), range(rng, 24, 64), 11, 3);
    const posAttr = geo.attributes.position;
    for (let v = 0; v < posAttr.count; v++) {
      const y = posAttr.getY(v);
      if (y > -20) { // leave the buried base ring alone
        posAttr.setX(v, posAttr.getX(v) * range(rng, 0.82, 1.18));
        posAttr.setZ(v, posAttr.getZ(v) * range(rng, 0.82, 1.18));
      }
    }
    geo.computeVertexNormals();
    const h = new THREE.Mesh(geo, hillMat);
    h.scale.z = range(rng, 0.55, 0.85);
    h.rotation.y = range(rng, 0, Math.PI);
    h.position.set(Math.cos(a) * r, -4, Math.sin(a) * r);
    group.add(h);
  }

  // shoulder apron under the asphalt
  const shoulderMat = new THREE.MeshStandardMaterial({
    map: tex(stage.shoulderTex), color: stage.shoulderTint, roughness: 1,
  });
  shoulderMat.map.repeat.set(1, 1);
  const shoulder = new THREE.Mesh(ribbon(samples, -ROAD_HALF - 3.6, ROAD_HALF + 3.6, -0.03, 7), shoulderMat);
  shoulder.receiveShadow = true;
  group.add(shoulder);

  // asphalt
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex("assets/tex/road_diff.jpg"),
    normalMap: tex("assets/tex/road_nor.jpg", false),
    roughnessMap: tex("assets/tex/road_rough.jpg", false),
    roughness: 1, metalness: 0.02,
  });
  const road = new THREE.Mesh(ribbon(samples, -ROAD_HALF, ROAD_HALF, 0, 9), roadMat);
  road.receiveShadow = true;
  group.add(road);

  // painted edge lines
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.55 });
  for (const side of [-1, 1]) {
    const e = new THREE.Mesh(ribbon(samples, side * (ROAD_HALF - 0.62), side * (ROAD_HALF - 0.24), 0.012, 9), lineMat);
    e.receiveShadow = true;
    group.add(e);
  }

  // centre dashes
  const dashGeo = new THREE.PlaneGeometry(0.3, 2.4);
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xf7e9b8, roughness: 0.6 });
  const dashCount = Math.floor(length / 8);
  const dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < dashCount; i++) {
    const s = sampleAt(samples, length, i * 8);
    q.setFromAxisAngle(up, Math.atan2(s.tan.x, s.tan.z));
    m4.compose(new THREE.Vector3(s.pos.x, 0.012, s.pos.z), q, one);
    dashes.setMatrixAt(i, m4);
  }
  group.add(dashes);

  // kerbs on the outside of real corners
  const kerbGeo = new THREE.BoxGeometry(1.0, 0.14, 3.6);
  const kerbMat = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  const kerbIdx = [];
  for (let i = 0; i < SAMPLES; i += 2) if (cornerSpeed[i] < 34) kerbIdx.push(i);
  const kerbs = new THREE.InstancedMesh(kerbGeo, kerbMat, kerbIdx.length);
  const red = new THREE.Color(0xc22e2e), white = new THREE.Color(0xf2f0e8);
  kerbIdx.forEach((si, k) => {
    const s = samples[si];
    const side = -turnSign[si]; // outside of the turn
    const p = s.pos.clone().addScaledVector(s.nor, side * (ROAD_HALF + 0.55));
    q.setFromAxisAngle(up, Math.atan2(s.tan.x, s.tan.z));
    m4.compose(new THREE.Vector3(p.x, 0.05, p.z), q, one);
    kerbs.setMatrixAt(k, m4);
    kerbs.setColorAt(k, k % 2 ? red : white);
  });
  kerbs.receiveShadow = true;
  group.add(kerbs);

  // start line + gantry
  const start = samples[0];
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_HALF * 2, 3),
    new THREE.MeshStandardMaterial({ map: checkerTexture(10, 2), roughness: 0.6 })
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = -Math.atan2(start.tan.x, start.tan.z);
  startLine.position.set(start.pos.x, 0.02, start.pos.z);
  group.add(startLine);

  const steel = new THREE.MeshStandardMaterial({ color: 0x2c2f36, roughness: 0.45, metalness: 0.75 });
  const gantry = new THREE.Group();
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 9.4, 10), steel);
    leg.position.set(side * (ROAD_HALF + 1.4), 4.7, 0);
    leg.castShadow = true;
    gantry.add(leg);
  }
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry((ROAD_HALF + 1.4) * 2, 1.7, 0.7),
    new THREE.MeshStandardMaterial({ map: bannerTexture(stage.name), roughness: 0.5 })
  );
  beam.position.y = 8.6; beam.castShadow = true;
  gantry.add(beam);
  gantry.position.copy(start.pos);
  gantry.rotation.y = Math.atan2(start.tan.x, start.tan.z);
  group.add(gantry);

  buildProps(group, stage, samples, rng);

  return { group, curve, samples, length, cornerSpeed, turnSign };
}

// interpolate a sample at an arbitrary progress in metres
export function sampleAt(samples, length, progress) {
  const n = samples.length;
  const f = (((progress % length) + length) % length) / length * n;
  const i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f);
  const a = samples[i], b = samples[j];
  return {
    pos: a.pos.clone().lerp(b.pos, t),
    tan: a.tan.clone().lerp(b.tan, t).normalize(),
    nor: a.nor.clone().lerp(b.nor, t).normalize(),
    idx: i,
  };
}

// nearest sample to a world position, searching around a hint index
export function nearestSample(samples, pos, hint) {
  const n = samples.length;
  let best = hint, bestD = Infinity;
  for (let k = -48; k <= 48; k++) {
    const i = ((hint + k) % n + n) % n;
    const dx = samples[i].pos.x - pos.x, dz = samples[i].pos.z - pos.z;
    const d = dx * dx + dz * dz;
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 900) { // teleported: full search
    for (let i = 0; i < n; i += 4) {
      const dx = samples[i].pos.x - pos.x, dz = samples[i].pos.z - pos.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
    for (let k = -4; k <= 4; k++) {
      const i = ((best + k) % n + n) % n;
      const dx = samples[i].pos.x - pos.x, dz = samples[i].pos.z - pos.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const s = samples[best];
  const lateral = (pos.x - s.pos.x) * s.nor.x + (pos.z - s.pos.z) * s.nor.z;
  return { idx: best, lateral, dist: Math.sqrt(bestD) };
}

function buildProps(group, stage, samples, rng) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3f7031, roughness: 1, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a8578, roughness: 1, flatShading: true });
  const sandRockMat = new THREE.MeshStandardMaterial({ color: 0xb08c56, roughness: 1, flatShading: true });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x3e7d3a, roughness: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x24473a, roughness: 1, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.85, flatShading: true });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x22242a, roughness: 0.5, metalness: 0.6 });
  const lampGlow = new THREE.MeshStandardMaterial({ color: 0xffc37a, emissive: 0xffa63e, emissiveIntensity: 2.2 });

  const put = (mesh, si, side, off, ry = 0) => {
    const s = samples[si];
    mesh.position.set(s.pos.x + s.nor.x * side * off, 0, s.pos.z + s.nor.z * side * off);
    mesh.rotation.y = ry;
    mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    group.add(mesh);
    return mesh;
  };

  for (let si = 0; si < SAMPLES; si += 6) {
    if (si < 26 || si > SAMPLES - 14) continue; // keep the grid clear
    const side = rng() > 0.5 ? 1 : -1;
    const off = ROAD_HALF + range(rng, 7, 42);
    const r = rng();
    if (stage.propSet === "coast") {
      if (r < 0.42) { // palm: bent trunk + frond crown
        const palm = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 5.6, 6), trunkMat);
        trunk.position.y = 2.8; trunk.rotation.z = 0.16;
        palm.add(trunk);
        for (let f = 0; f < 6; f++) {
          const frond = new THREE.Mesh(new THREE.ConeGeometry(0.5, 4.6, 4), leafMat);
          frond.position.set(Math.cos(f) * 1.4 + 0.8, 5.9, Math.sin(f) * 1.4);
          frond.rotation.set(Math.sin(f) * 1.15, 0, Math.cos(f) * 1.15 + Math.PI);
          frond.scale.y = 1;
          palm.add(frond);
        }
        put(palm, si, side, off, rng() * 6.28);
      } else if (r < 0.72) {
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(range(rng, 0.9, 1.9), 0), leafMat);
        bush.position.y = 0.7;
        put(bush, si, side, off);
      } else {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(range(rng, 0.8, 2.1), 0), rockMat);
        rock.position.y = 0.4;
        put(rock, si, side, off, rng() * 6.28);
      }
      if (si % 150 === 0) { // lamp posts near the road
        const lamp = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6.4, 6), lampMat);
        pole.position.y = 3.2; lamp.add(pole);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.9), lampGlow);
        head.position.set(0, 6.4, -side * 0.5); lamp.add(head);
        put(lamp, si, side, ROAD_HALF + 2.6);
      }
    } else if (stage.propSet === "dunes") {
      if (r < 0.4) { // cactus with arms
        const cactus = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, range(rng, 2.6, 4.2), 8), cactusMat);
        body.position.y = 1.8; cactus.add(body);
        for (const a of [-1, 1]) {
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.5, 6), cactusMat);
          arm.position.set(a * 0.75, range(rng, 2, 2.8), 0); arm.rotation.z = a * 0.5;
          cactus.add(arm);
        }
        put(cactus, si, side, off, rng() * 6.28);
      } else if (r < 0.78) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(range(rng, 1, 2.6), 0), sandRockMat);
        rock.position.y = 0.5;
        put(rock, si, side, off, rng() * 6.28);
      } else {
        const scrub = new THREE.Mesh(new THREE.ConeGeometry(range(rng, 0.7, 1.2), range(rng, 0.8, 1.4), 6),
          new THREE.MeshStandardMaterial({ color: 0x8a6f3c, roughness: 1, flatShading: true }));
        scrub.position.y = 0.5;
        put(scrub, si, side, off);
      }
    } else { // frost
      if (r < 0.62) { // pine with snowy top
        const pine = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 6), trunkMat);
        trunk.position.y = 0.8; pine.add(trunk);
        const tiers = [[2.3, 2.6, 2.2], [1.7, 2.2, 3.9], [1.1, 1.8, 5.4]];
        tiers.forEach(([rad, h, y], ti) => {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 8), ti === 2 ? snowMat : pineMat);
          cone.position.y = y;
          pine.add(cone);
        });
        const s = range(rng, 0.85, 1.5); pine.scale.setScalar(s);
        put(pine, si, side, off, rng() * 6.28);
      } else if (r < 0.85) {
        const bank = new THREE.Mesh(new THREE.SphereGeometry(range(rng, 1.2, 2.4), 8, 6), snowMat);
        bank.scale.y = 0.45; bank.position.y = 0.1;
        put(bank, si, side, ROAD_HALF + range(rng, 2.2, 5), rng() * 6.28);
      } else {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(range(rng, 0.8, 1.8), 0), rockMat);
        rock.position.y = 0.3;
        put(rock, si, side, off, rng() * 6.28);
      }
    }
  }
}
