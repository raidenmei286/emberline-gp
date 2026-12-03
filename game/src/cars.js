// cars.js — builds every car on the grid around the user's HD rear-view
// photo cutouts: each car is a textured plane carrying a photorealistic
// rear view (supercar for the player, hypercar and muscle car for the
// rivals, with tasteful colour tints so a shared photo never reads as a
// clone). The plane billboards around the Y axis toward the camera, so
// from the chase cam you always see the car's rear — tail lights, wing,
// diffuser and all. Under the photo sits a low, dark 3D underbody so the
// car keeps a physical footprint from side angles, plus a soft blob
// shadow that grounds it on the asphalt.

export const CAR_PHOTOS = {
  supercar: { src: "assets/cars/car.png", aspect: 636 / 1024 },
  muscle: { src: "assets/cars/car-muscle.png", aspect: 586 / 1024 },
  dart: { src: "assets/cars/car-dart.png", aspect: 428 / 1024 },
};

// one shared radial-gradient texture for every car's blob shadow,
// painted once on a small canvas — no extra asset to ship or load
let shadowTexCache = null;
export function blobShadowTexture() {
  if (shadowTexCache) return shadowTexCache;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,0.5)");
  grad.addColorStop(0.65, "rgba(0,0,0,0.28)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  shadowTexCache = new THREE.CanvasTexture(c);
  return shadowTexCache;
}

const CAR_WIDTH = 1.98; // metres — matches the physics footprint

export function buildCar(photoTex, tintHex, aspect) {
  const car = new THREE.Group();

  // a thin dark sill under the photo: just enough 3D mass that the car
  // still reads edge-on from a side angle. Anything taller or longer
  // trails its top face toward the chase camera as a grey platform, so
  // the sill is 10 cm thick and almost all of it sits ahead of the
  // photo plane, hidden behind the photo itself.
  const underMat = new THREE.MeshBasicMaterial({ color: 0x101114, fog: true });
  const under = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.1, 2.2), underMat);
  under.position.set(0, 0.09, 0.75); // spans z -0.35..1.85, top at y 0.14
  under.castShadow = true;
  car.add(under);

  // soft blob shadow on the tarmac, just above the road surface and
  // below the ember line's render height
  const blob = new THREE.Mesh(
    new THREE.PlaneGeometry(3.7, 4.6),
    new THREE.MeshBasicMaterial({
      map: blobShadowTexture(), transparent: true, depthWrite: false, opacity: 0.9,
    })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.02;
  blob.renderOrder = 2;
  car.add(blob);

  // the photo itself: a Y-billboarded plane, sized from the photo's own
  // aspect so each car's height stays true to the real machine, with
  // the tyres' contact patch resting on the ground plane. The aspect
  // comes from the asset table, not the texture — the texture's image
  // may not have finished loading when the car is built.
  const height = CAR_WIDTH * (aspect ?? 0.55);
  const baseTint = new THREE.Color(tintHex);
  const photoMat = new THREE.MeshBasicMaterial({
    map: photoTex, color: baseTint.clone(), alphaTest: 0.3, fog: true,
  });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(CAR_WIDTH, height), photoMat);
  photo.position.y = height / 2 - 0.03; // tyres kiss the asphalt
  // the photo stays on the billboard's own origin: any offset along the
  // billboard axis would swing the photo around the car as it yaws
  const billboard = new THREE.Group();
  billboard.add(photo);
  car.add(billboard);

  return {
    group: car,
    billboard,
    photoMat,
    // the photo's tail lights are already lit; braking flares the whole
    // rear a touch brighter, the sprite-era echo of the old emissive bar
    setBraking(on) {
      photoMat.color.copy(baseTint).multiplyScalar(on ? 1.45 : 1);
    },
    // no steerable 3D wheels remain — the photo carries its own tyres
    setSteer() {},
    spin() {},
  };
}
