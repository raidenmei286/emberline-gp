// sky.js — the stage's sky and light rig: the HDRI-derived equirect
// image becomes the background and the PMREM environment (so the PBR
// paint and asphalt reflect the place they are in), plus a shadow-casting
// sun and a hemisphere fill, all tuned per stage in config.js.

export function buildSky(scene, renderer, stage, textureLoader) {
  const group = { disposables: [] };

  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyTex = textureLoader.load(stage.sky, (tex) => {
    // the environment can only be baked once the image has arrived
    const envRT = pmrem.fromEquirectangular(tex);
    scene.environment = envRT.texture;
    group.disposables.push(() => envRT.dispose());
  });
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  skyTex.encoding = THREE.sRGBEncoding;
  scene.background = skyTex;
  group.disposables.push(() => pmrem.dispose());

  scene.fog = new THREE.FogExp2(stage.fog, stage.fogDensity);

  const hemi = new THREE.HemisphereLight(stage.hemiSky, stage.hemiGround, stage.hemiIntensity);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(stage.sunColor, stage.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -95; sun.shadow.camera.right = 95;
  sun.shadow.camera.top = 95; sun.shadow.camera.bottom = -95;
  sun.shadow.camera.near = 10; sun.shadow.camera.far = 420;
  sun.shadow.bias = -0.0006;
  const dir = new THREE.Vector3(...stage.sunDir).normalize();
  sun.userData.dir = dir;
  scene.add(sun); scene.add(sun.target);
  group.sun = sun;
  group.hemi = hemi;
  return group;
}

// Keep the sun (and its shadow frustum) centred on the action.
export function followSun(skyRig, focus) {
  const dir = skyRig.sun.userData.dir;
  skyRig.sun.position.set(focus.x + dir.x * 190, dir.y * 190 + 60, focus.z + dir.z * 190);
  skyRig.sun.target.position.set(focus.x, 0, focus.z);
}
