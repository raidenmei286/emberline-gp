// main.js — EMBERLINE GP's boot and conductor: renderer and stage
// loading, the title / race / results screens, the championship, the
// chase camera, and the frame loop that steps the race and draws
// everything. The race itself lives in race.js; this file owns the
// flow around it.

import { STAGES, RIVALS, PLAYER_PHOTO, PLAYER_TINT, POINTS_TABLE, TUNING } from "./config.js";
import { initInput, keys, onEdge } from "./input.js";
import * as sfx from "./audio.js";
import { buildSky, followSun } from "./sky.js";
import { buildTrack, sampleAt } from "./track.js";
import { buildCar, CAR_PHOTOS } from "./cars.js";
import { EmberLine } from "./emberline.js";
import { Effects } from "./effects.js";
import { Player } from "./player.js";
import { Rival } from "./rivals.js";
import { Race } from "./race.js";
import { Hud, fmtTime } from "./hud.js";
import { applyShot } from "./shots.js";

const $ = (id) => document.getElementById(id);
const errBox = $("err");
addEventListener("error", (e) => { errBox.textContent = `Error: ${e.message}`; });
addEventListener("unhandledrejection", (e) => { errBox.textContent = `Error: ${e.reason?.message ?? e.reason}`; });

const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.classList.add("webgl");
$("stage3d").appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 2400);
addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const loadManager = new THREE.LoadingManager();
const texLoader = new THREE.TextureLoader(loadManager);
const hud = new Hud();

// the HD car photos, loaded through the same manager as every other
// texture so the screenshot gate waits for them like anything else
const carTex = {};
for (const [key, photo] of Object.entries(CAR_PHOTOS)) {
  const t = texLoader.load(photo.src);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  carTex[key] = t;
}

const game = {
  screen: SHOT ? "shot" : "title",
  stageIdx: 0,
  scene: null, stage: null, track: null, skyRig: null,
  player: null, rivals: [], race: null,
  emberLine: null, fx: null,
  champ: null, // { leg, points: Map }
  frozen: false,
  camPos: new THREE.Vector3(0, 6, -14),
  time: 0,
  resultsAt: 0,
};
window.__game = game;
game.showResults = (...args) => showResults(...args);

function carVisual(photoKey, tint) {
  const built = buildCar(carTex[photoKey], tint, CAR_PHOTOS[photoKey].aspect);
  const outer = new THREE.Group();
  outer.add(built.group);
  const vis = { ...built, outer };
  // yaw the photo plane toward the camera around the car's own heading,
  // so the rear view the player reads is always the photo's rear view
  vis.faceCamera = (camPos) => {
    const want = Math.atan2(camPos.x - outer.position.x, camPos.z - outer.position.z);
    built.billboard.rotation.y = want - outer.rotation.y;
  };
  return vis;
}

function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const k of ["map", "normalMap", "roughnessMap"]) if (m[k]) m[k].dispose();
        m.dispose();
      }
    }
  });
}

function loadStage(idx) {
  if (game.scene) { disposeScene(game.scene); }
  const stage = STAGES[idx];
  const scene = new THREE.Scene();
  const skyRig = buildSky(scene, renderer, stage, texLoader);
  const track = buildTrack(stage, texLoader);
  scene.add(track.group);

  const fx = new Effects(scene);
  const emberLine = new EmberLine(scene);

  const playerVisual = carVisual(PLAYER_PHOTO, PLAYER_TINT);
  scene.add(playerVisual.outer);
  const player = new Player(track, stage, emberLine, fx, playerVisual);

  const rivals = RIVALS.map((def, i) => {
    const vis = carVisual(def.photo, def.tint);
    scene.add(vis.outer);
    return new Rival(def, track, vis, 1234 + i * 777 + idx * 131);
  });

  const race = new Race(track, stage, player, rivals, {
    onCount: (n, go) => { hud.showCount(go ? 0 : n); if (go) game.countHideAt = game.time + 0.7; },
    onLap: (lap, isFinal) => hud.showBanner(isFinal ? "FINAL LAP" : `LAP ${lap}`, stage.name),
    onFinish: (results, lapTimes) => {
      game.resultsAt = game.time + 1.1;
      game.pendingResults = { results, lapTimes };
      if (game.champ) {
        for (const r of results) {
          const pts = POINTS_TABLE[r.place - 1] ?? 0;
          game.champ.points.set(r.name, (game.champ.points.get(r.name) ?? 0) + pts);
        }
      }
    },
  });
  race.fxBump = (x, z) => fx.sparks(x, 0.3, z, 3);
  race.grid();

  Object.assign(game, { scene, stage, track, skyRig, player, rivals, race, emberLine, fx, stageIdx: idx });
  hud.setStage(stage, track);
  followSun(skyRig, player.body.pos);
  return game;
}

function startRace(idx, champ) {
  sfx.initAudio();
  if (game.stageIdx !== idx || !game.scene) loadStage(idx);
  game.champ = champ;
  game.emberLine.clear();
  game.race.grid();
  game.screen = "playing";
  game.pendingResults = null;
  $("titleScreen").classList.add("hidden");
  $("resultScreen").classList.add("hidden");
  hud.show();
  hud.showBanner(game.stage.name.toUpperCase(), champ ? `CHAMPIONSHIP — LEG ${champ.leg + 1} OF 3` : "3 LAPS — BURN YOUR LINE", 2.4);
}

function showResults() {
  const { results, lapTimes } = game.pendingResults;
  const mine = results.find((r) => r.me);
  const champ = game.champ;
  const finalLeg = champ && champ.leg >= 2;
  if (finalLeg) {
    const standings = [...champ.points.entries()].map(([name, pts]) => ({ name, pts, me: name === "YOU" }))
      .sort((a, b) => b.pts - a.pts);
    $("finTitle").textContent = standings[0].me ? "🏆 CHAMPION — YOU" : `CHAMPION — ${standings[0].name}`;
    $("finSub").textContent = `Final standings after 3 stages`;
    $("finTable").innerHTML = `<tr><th>#</th><th>DRIVER</th><th>POINTS</th></tr>` +
      standings.map((s, i) => `<tr class="${s.me ? "me" : ""}"><td>${i + 1}</td><td>${s.name}</td><td>${s.pts}</td></tr>`).join("");
    $("nextBtn").textContent = "BACK TO TITLE ⏎";
  } else {
    $("finTitle").textContent = mine.place === 1 ? "🏆 VICTORY" : `FINISH — P${mine.place}`;
    $("finSub").textContent = `${game.stage.name} · your time ${fmtTime(mine.time)} · best lap ${fmtTime(lapTimes.length ? Math.min(...lapTimes) : null)}` +
      (champ ? ` · championship leg ${champ.leg + 1} of 3` : "");
    $("finTable").innerHTML = `<tr><th>#</th><th>DRIVER</th><th>TIME</th></tr>` +
      results.map((r) => `<tr class="${r.me ? "me" : ""}"><td>${r.place}</td><td>${r.name}</td><td>${r.time != null ? fmtTime(r.time) : `+${r.gapSec.toFixed(1)}s`}</td></tr>`).join("");
    $("nextBtn").textContent = champ ? "NEXT STAGE ⏎" : "BACK TO TITLE ⏎";
  }
  $("resultScreen").classList.remove("hidden");
  game.screen = "results";
}

function toTitle() {
  game.screen = "title";
  game.champ = null;
  $("resultScreen").classList.add("hidden");
  hud.hide();
  loadStage(0);
  $("titleScreen").classList.remove("hidden");
}

function nextFromResults() {
  const champ = game.champ;
  if (champ && champ.leg < 2) {
    champ.leg++;
    startRace(champ.leg, champ);
  } else {
    toTitle();
  }
}

// title screen stage buttons
{
  const row = $("stageRow");
  STAGES.forEach((s, i) => {
    const b = document.createElement("button");
    b.className = "stageBtn";
    b.innerHTML = `<div class="n">${i + 1}. ${s.name}</div><div class="d">${s.blurb}</div>`;
    b.addEventListener("click", () => startRace(i, null));
    row.appendChild(b);
  });
  $("champBtn").addEventListener("click", () => {
    startRace(0, { leg: 0, points: new Map() });
  });
  $("nextBtn").addEventListener("click", nextFromResults);
}

initInput();
onEdge("confirm", () => {
  sfx.initAudio();
  if (game.screen === "title") startRace(0, { leg: 0, points: new Map() });
  else if (game.screen === "results") nextFromResults();
});
onEdge("restart", () => {
  if (game.screen === "playing") {
    game.emberLine.clear();
    game.race.grid();
    hud.showBanner(game.stage.name.toUpperCase(), "RESTART", 1.4);
  }
});
onEdge("mute", () => sfx.toggleMute());

loadStage(Number(params.get("stage") ?? 0));
if (SHOT) {
  hud.show();
  $("titleScreen").classList.add("hidden");
  applyShot(game, SHOT, hud);
} else {
  hud.hide();
}

// chase camera: smoothed follow behind the player's car
const camTarget = new THREE.Vector3();
function updateCamera(dt) {
  const p = game.player;
  if (game.screen === "title") {
    const c = sampleAt(game.track.samples, game.track.length, -12);
    const a = game.time * 0.11;
    camTarget.set(c.pos.x + Math.cos(a) * 17, 5.5, c.pos.z + Math.sin(a) * 17);
    camera.position.lerp(camTarget, 1 - Math.exp(-dt * 2.2));
    camera.lookAt(p.body.pos.x, 1.2, p.body.pos.z);
    camera.fov += (58 - camera.fov) * dt * 2;
    camera.updateProjectionMatrix();
    return;
  }
  const f = p.body.forward();
  const speedRatio = Math.min(1, p.body.speed / TUNING.maxSpeed);
  const dist = 9.4 + speedRatio * 1.6;
  camTarget.set(
    p.body.pos.x - f.x * dist,
    3.3 + speedRatio * 0.5,
    p.body.pos.z - f.z * dist
  );
  camera.position.lerp(camTarget, 1 - Math.exp(-dt * (game.frozen ? 60 : 6.5)));
  const look = new THREE.Vector3(
    p.body.pos.x + f.x * 11, 1.15, p.body.pos.z + f.z * 11);
  camera.lookAt(look);
  const targetFov = 62 + speedRatio * 13 + (p.boosting ? 4 : 0);
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 5);
  camera.updateProjectionMatrix();
  $("vignette").style.opacity = String(Math.round(speedRatio * 80) / 100);
}

function stepPlaying(dt) {
  game.race.update(dt);
  if (game.countHideAt && game.time > game.countHideAt) { hud.hideCount(); game.countHideAt = 0; }
  if (game.pendingResults && game.race.state === "done" && game.time >= game.resultsAt) {
    showResults();
  }
  hud.update(dt, game.race.hudView());
}

// deterministic stepping for automated playtests: advances the exact
// code path the frame loop runs, without waiting on rendered frames
game.step = (dt, n = 1) => {
  for (let i = 0; i < n; i++) {
    game.time += dt;
    if (game.screen === "playing") stepPlaying(dt);
    game.emberLine.pulse(game.time);
    game.fx.update(dt);
  }
};
game.keys = keys;

const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  game.time += dt;
  if (!game.frozen) {
    if (game.screen === "playing") {
      stepPlaying(dt);
    } else if (game.screen === "results" || game.screen === "shot") {
      // let the world breathe behind the panel: rivals roll on, confetti falls
      for (const r of game.rivals) r.update(dt, game.time, game.player.progressM, game.player.lateral, null);
      if (game.screen === "results" && Math.random() < 0.3) {
        const s = sampleAt(game.track.samples, game.track.length, 0);
        game.fx.confetti(s.pos.x, 6.5, s.pos.z);
      }
    }
    game.emberLine.pulse(game.time);
    game.fx.update(dt);
    followSun(game.skyRig, game.player.body.pos);
  }
  updateCamera(dt);
  // every car's photo rear faces the camera before the frame is drawn
  if (game.player) {
    game.player.visual.faceCamera(camera.position);
    for (const r of game.rivals) r.visual.faceCamera(camera.position);
  }
  renderer.render(game.scene, camera);
}
frame();

loadManager.onLoad = () => { window.__shotReady = true; };
if (SHOT) setTimeout(() => { window.__shotReady = true; }, 6000); // never hang the capture
