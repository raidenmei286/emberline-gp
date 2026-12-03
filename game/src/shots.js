// shots.js — staged, deterministic race moments for the screenshots.
// These are not mock-ups: each scene arranges the real cars, the real
// ember line and the real HUD mid-race, then freezes the world so the
// capture is exactly the state a player would see. Loaded only when
// the URL carries ?shot=<name>.

import { sampleAt } from "./track.js";
import { LAPS } from "./config.js";

function layArc(game, fromM, toM, latFn) {
  const { samples, length } = game.track;
  for (let p = fromM; p <= toM; p += 1.25) {
    const s = sampleAt(samples, length, p);
    const lat = latFn(p);
    game.emberLine.lay(s.pos.x + s.nor.x * lat, s.pos.z + s.nor.z * lat, s.nor.x, s.nor.z, s.idx);
  }
}

function setPlayer(game, progressM, lateral, { drift = 0, speed = 0, charge = null, onLine = false, boost = false } = {}) {
  const p = game.player;
  p.placeAt(progressM, lateral);
  if (drift) p.body.heading += drift;
  if (speed) {
    const s = sampleAt(game.track.samples, game.track.length, progressM);
    p.body.vx = s.tan.x * speed;
    p.body.vz = s.tan.z * speed;
  }
  if (charge != null) p.charge = charge;
  p.onLine = onLine;
  p.boostTime = boost ? 1.2 : 0;
  p.syncMesh(0, { steer: drift ? 0.8 : 0, throttle: 1 });
}

function setRival(game, i, progressM, lateral, speed = 38) {
  const r = game.rivals[i];
  r.placeAt(progressM, lateral);
  r.speed = speed;
  r.syncMesh(0);
}

function paint(game, hud, raceTime, lapTimes) {
  game.race.state = "race";
  game.race.raceTime = raceTime;
  game.race.lapTimes = lapTimes;
  hud.update(0, game.race.hudView());
}

export function applyShot(game, name, hud) {
  const L = game.track.length;
  const P = { cover: 0.36, dunes: 0.55, frost: 0.68 }[name] ?? 0.3;
  game.frozen = true;

  if (name === "cover") {
    // Ember Coast hairpin, lap 2: the player drifts through his own
    // glowing line, DART just ahead, SABLE on his bumper.
    const base = L + L * P;
    layArc(game, base - 78, base + 8, (p) => -2.6 + 4.4 * ((p - (base - 78)) / 86));
    setPlayer(game, base, 1.6, { drift: 0.38, speed: 41, charge: 78, onLine: true });
    setRival(game, 3, base + 18, -1.2, 43); // DART ahead
    setRival(game, 4, base - 13, 3.1, 40);  // SABLE behind
    setRival(game, 0, base - 31, -2.4, 39);
    setRival(game, 1, base - 49, 1.8, 38);
    setRival(game, 2, base - 71, -0.6, 37);
    for (let i = 0; i < 26; i++) game.fx.driftSmoke(game.player.body.pos.x - 2, 0.3, game.player.body.pos.z, 0.72);
    paint(game, hud, 96.42, [61.318]);
  }

  if (name === "dunes") {
    // Sunsprawl Dunes sweeper, lap 1: flat-out chase, dust boiling off
    // the pack, an older stretch of line glowing two corners back.
    const base = L * P;
    layArc(game, base - 190, base - 128, () => -1.8);
    setPlayer(game, base, -1.1, { speed: 49, charge: 34 });
    setRival(game, 3, base + 21, 1.6, 50);
    setRival(game, 0, base + 12, -3.0, 49);
    setRival(game, 1, base - 9, 3.4, 48);
    setRival(game, 4, base - 26, -2.2, 47);
    setRival(game, 2, base - 44, 0.8, 46);
    for (let i = 0; i < 40; i++) game.fx.dust(game.player.body.pos.x - i * 0.7, 0.2, game.player.body.pos.z + (i % 5 - 2) * 0.4, 0.85, 0.72, 0.45, 2);
    paint(game, hud, 41.27, []);
  }

  if (name === "frost") {
    // Frostpine Ring, final lap: the player rides his line through the
    // pines and the boost fires — sparks, flame, snow spray.
    const base = 2 * L + L * P;
    layArc(game, base - 95, base + 6, (p) => 2.2 - 3.6 * ((p - (base - 95)) / 101));
    setPlayer(game, base, -1.2, { speed: 45, charge: 64, onLine: true, boost: true });
    setRival(game, 3, base - 24, 2.6, 42);
    setRival(game, 0, base - 41, -3.0, 41);
    setRival(game, 4, base - 63, 1.4, 40);
    setRival(game, 1, base - 88, -1.8, 39);
    setRival(game, 2, base - 115, 2.9, 38);
    for (let i = 0; i < 30; i++) game.fx.driftSmoke(game.player.body.pos.x - i * 0.5, 0.25, game.player.body.pos.z, 0.95);
    paint(game, hud, 158.93, [62.415, 61.927]);
    hud.showBanner("FINAL LAP", "FROSTPINE RING", 9999);
  }

  if (name === "finish") {
    // Ember Coast: the player has just taken the flag — results panel
    // over the finish-line scene, confetti in the air.
    const total = LAPS * L;
    setPlayer(game, total + 6, 0.4, { speed: 34 });
    setRival(game, 3, total - 55, -1.8, 41);
    setRival(game, 0, total - 120, 2.2, 40);
    setRival(game, 4, total - 210, -2.6, 39);
    setRival(game, 1, total - 330, 1.5, 38);
    setRival(game, 2, total - 470, -0.9, 37);
    const s0 = sampleAt(game.track.samples, L, 0);
    for (let i = 0; i < 7; i++) game.fx.confetti(s0.pos.x + (i - 3) * 2.2, 5.5 + (i % 3), s0.pos.z + (i % 2) * 2 - 1);
    game.race.raceTime = 187.318;
    game.race.lapTimes = [63.104, 61.872, 62.342];
    game.race.finish(); // computes the real standings and fires the hook
    game.showResults();
    hud.update(0, game.race.hudView()); // paint the final HUD state behind the panel
  }
}
