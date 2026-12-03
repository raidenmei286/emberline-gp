// cars.js — builds every car on the grid procedurally: painted PBR body
// shells over simple, unmistakable silhouettes (a low GT for the player,
// then a muscle car, an open buggy, a pickup, a wedge and a sedan for the
// rivals), glass cabins, spinning wheels that steer at the front, glowing
// tail lights that flare under braking.

function box(w, h, d, mat, x = 0, y = 0, z = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  if (rx) m.rotation.x = rx;
  m.castShadow = true;
  return m;
}

export function buildCar(style, color) {
  const paint = new THREE.MeshStandardMaterial({
    color, metalness: 0.6, roughness: 0.34, envMapIntensity: 1.15,
  });
  const darkPaint = paint.clone(); darkPaint.color = new THREE.Color(color).multiplyScalar(0.55);
  const glass = new THREE.MeshStandardMaterial({ color: 0x10161f, metalness: 0.9, roughness: 0.12, envMapIntensity: 1.4 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x17181d, metalness: 0.4, roughness: 0.6 });
  const tyre = new THREE.MeshStandardMaterial({ color: 0x131418, roughness: 0.95 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xb9bec8, metalness: 0.9, roughness: 0.3 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xffedb8, emissiveIntensity: 1.6 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x881111, emissive: 0xcc1818, emissiveIntensity: 0.9 });

  const car = new THREE.Group();
  const wheels = {};
  let rearZ = -2.19, frontZ = 2.19; // light planes, set per silhouette
  const wheelGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.37, 16);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.39, 8);
  function wheel(x, z, steerable) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.37, z);
    const t = new THREE.Mesh(wheelGeo, tyre); t.rotation.z = Math.PI / 2; t.castShadow = true;
    const r = new THREE.Mesh(rimGeo, rim); r.rotation.z = Math.PI / 2;
    pivot.add(t); pivot.add(r);
    car.add(pivot);
    return pivot;
  }

  if (style === "gt") {
    rearZ = -2.19; frontZ = 2.19;
    car.add(box(1.88, 0.46, 4.35, paint, 0, 0.58, 0));
    car.add(box(1.7, 0.3, 1.5, paint, 0, 0.42, 1.85, 0.1)); // nose
    car.add(box(1.58, 0.44, 1.95, glass, 0, 0.98, -0.25));
    car.add(box(1.3, 0.07, 1.7, glass, 0, 1.23, -0.3)); // roof panel
    car.add(box(0.34, 0.03, 3.9, darkPaint, 0, 0.83, 0)); // centre stripe
    car.add(box(1.66, 0.1, 0.8, darkPaint, 0, 0.86, -1.75)); // rear deck
    car.add(box(1.9, 0.07, 0.42, trim, 0, 1.16, -2.08)); // wing
    car.add(box(0.06, 0.2, 0.44, trim, -0.93, 1.16, -2.08)); // wing endplates
    car.add(box(0.06, 0.2, 0.44, trim, 0.93, 1.16, -2.08));
    car.add(box(0.08, 0.24, 0.08, trim, -0.7, 0.95, -2.05));
    car.add(box(0.08, 0.24, 0.08, trim, 0.7, 0.95, -2.05));
    car.add(box(1.92, 0.16, 4.0, trim, 0, 0.3, 0)); // skirt
  } else if (style === "muscle") {
    rearZ = -2.21; frontZ = 2.21;
    car.add(box(1.9, 0.62, 4.4, paint, 0, 0.68, 0));
    car.add(box(1.6, 0.5, 1.8, glass, 0, 1.16, -0.55));
    car.add(box(1.7, 0.12, 0.9, darkPaint, 0, 1.02, 1.55)); // hood scoop base
    car.add(box(0.7, 0.12, 0.6, trim, 0, 1.12, 1.55));
    car.add(box(1.92, 0.09, 0.3, trim, 0, 1.06, -2.12)); // lip spoiler
  } else if (style === "buggy") {
    rearZ = -2.11; frontZ = 2.06;
    car.add(box(1.5, 0.4, 3.6, paint, 0, 0.52, 0));
    car.add(box(1.3, 0.34, 1.1, darkPaint, 0, 0.4, 1.65));
    // open roll cage: four posts + roof bar, no cabin
    for (const [x, z] of [[-0.6, 0.5], [0.6, 0.5], [-0.6, -0.9], [0.6, -0.9]])
      car.add(box(0.09, 0.85, 0.09, trim, x, 1.05, z));
    car.add(box(1.3, 0.09, 1.5, trim, 0, 1.5, -0.2));
    car.add(box(0.5, 0.5, 0.3, trim, 0, 0.85, -0.2)); // seat back
    car.add(box(1.7, 0.3, 0.5, paint, 0, 0.75, -1.95)); // rear engine deck
  } else if (style === "pickup") {
    rearZ = -2.24; frontZ = 2.24;
    car.add(box(1.92, 0.55, 4.45, paint, 0, 0.62, 0));
    car.add(box(1.8, 0.62, 1.5, glass, 0, 1.18, 0.85)); // cab
    car.add(box(1.84, 0.4, 1.9, darkPaint, 0, 0.98, -1.2)); // bed walls
    car.add(box(1.6, 0.1, 1.7, trim, 0, 0.82, -1.2)); // bed floor
    car.add(box(1.94, 0.3, 0.25, trim, 0, 0.45, 2.2)); // bull bar
  } else if (style === "wedge") {
    rearZ = -2.11; frontZ = 2.11;
    car.add(box(1.84, 0.4, 4.2, paint, 0, 0.5, 0));
    car.add(box(1.6, 0.34, 2.2, paint, 0, 0.36, 1.15, -0.16)); // sloped nose
    car.add(box(1.3, 0.36, 1.3, glass, 0, 0.82, -0.55));
    car.add(box(1.86, 0.06, 0.5, trim, 0, 0.98, -2.0));
  } else { // sedan
    rearZ = -2.31; frontZ = 2.31;
    car.add(box(1.86, 0.55, 4.6, paint, 0, 0.62, 0));
    car.add(box(1.66, 0.48, 2.3, glass, 0, 1.1, -0.15));
    car.add(box(1.7, 0.1, 0.7, darkPaint, 0, 0.95, 1.9));
    car.add(box(1.7, 0.1, 0.6, darkPaint, 0, 0.95, -2.05));
  }

  // lights: heads at the nose (+Z), tails at the rear — placed on each
  // silhouette's real faces, over a dark rear panel so the tail reads
  // as a light bar from the chase camera, with exhausts beneath it
  car.add(box(0.34, 0.12, 0.06, headMat, -0.6, 0.62, frontZ));
  car.add(box(0.34, 0.12, 0.06, headMat, 0.6, 0.62, frontZ));
  car.add(box(1.74, 0.3, 0.05, trim, 0, 0.6, rearZ + 0.02)); // rear panel
  const tailL = box(0.52, 0.11, 0.06, tailMat, -0.56, 0.68, rearZ);
  const tailR = box(0.52, 0.11, 0.06, tailMat, 0.56, 0.68, rearZ);
  car.add(tailL); car.add(tailR);
  car.add(box(0.16, 0.09, 0.1, trim, -0.62, 0.34, rearZ + 0.01)); // exhausts
  car.add(box(0.16, 0.09, 0.1, trim, 0.62, 0.34, rearZ + 0.01));
  // mirrors on stalks at the cabin's front corners (not the open buggy)
  if (style !== "buggy") {
    car.add(box(0.2, 0.09, 0.05, darkPaint, -1.0, 1.08, 0.62));
    car.add(box(0.2, 0.09, 0.05, darkPaint, 1.0, 1.08, 0.62));
  }

  const big = style === "buggy" ? 1.18 : 1;
  wheels.fl = wheel(-0.88, 1.38, true);
  wheels.fr = wheel(0.88, 1.38, true);
  wheels.rl = wheel(-0.88, -1.42, false);
  wheels.rr = wheel(0.88, -1.42, false);
  wheels.rl.scale.setScalar(big); wheels.rr.scale.setScalar(big);

  return {
    group: car,
    wheels,
    tailMat,
    setBraking(on) { tailMat.emissiveIntensity = on ? 3.4 : 0.9; },
    setSteer(a) { wheels.fl.rotation.y = a; wheels.fr.rotation.y = a; },
    spin(dist) {
      // each wheel pivot carries a tyre + hub rotated to face sideways
      // (z = PI/2); rolling is then a growing x-rotation on both children
      const r = dist / 0.37;
      for (const key of ["fl", "fr", "rl", "rr"]) {
        const p = wheels[key];
        p.userData.spin = (p.userData.spin || 0) + r;
        p.children[0].rotation.set(p.userData.spin, 0, Math.PI / 2);
        p.children[1].rotation.set(p.userData.spin, 0, Math.PI / 2);
      }
    },
  };
}
