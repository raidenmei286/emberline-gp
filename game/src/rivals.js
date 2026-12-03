// rivals.js — the five AI cars. Each follows the spline at a target
// speed read from the track's corner-speed table (so they brake for
// hairpins and carry speed through sweepers), holds a favourite lateral
// offset with a gentle wander, sidesteps the player when close, and is
// rubber-banded loosely so the field stays in the same postcode as the
// player for the whole race.

import { ROAD_HALF, SAMPLES, TUNING } from "./config.js";
import { sampleAt } from "./track.js";
import { mulberry32 } from "./random.js";

export class Rival {
  constructor(def, track, carVisual, seed) {
    this.def = def;
    this.track = track;
    this.visual = carVisual;
    this.rng = mulberry32(seed);
    this.progressM = 0; // continuous metres along the spline
    this.speed = 0;
    this.baseLat = 0;
    this.lat = 0;
    this.phase = this.rng() * Math.PI * 2;
    this.finished = false;
    this.finishTime = null;
    this.heading = 0;
    this.braking = false;
  }

  placeAt(progressM, lateral) {
    this.progressM = progressM;
    this.baseLat = lateral;
    this.lat = lateral;
    this.speed = 0;
    this.finished = false;
    this.finishTime = null;
    this.syncMesh(0);
  }

  get stepM() { return this.track.length / SAMPLES; }

  targetSpeedAt(progressM) {
    // the slowest corner inside the braking horizon sets the target
    let v = TUNING.maxSpeed * this.def.skill;
    const horizon = 26 + this.speed * 1.15;
    for (let d = 0; d < horizon; d += 7) {
      const idx = Math.floor((progressM + d) / this.stepM) % SAMPLES;
      v = Math.min(v, this.track.cornerSpeed[(idx + SAMPLES) % SAMPLES] * (0.9 + this.def.skill * 0.14));
    }
    return v;
  }

  update(dt, t, playerProgressM, playerLat, raceTime) {
    const target = this.targetSpeedAt(this.progressM);
    // loose rubber band: help the tail, tax the runaway leader a little
    let band = 1;
    const gap = playerProgressM - this.progressM;
    if (gap > 55) band = 1 + Math.min(0.09, (gap - 55) / 1600);
    else if (gap < -55) band = 1 - Math.min(0.07, (-gap - 55) / 1600);
    const goal = target * band;

    const accel = goal > this.speed ? 8.5 : 17;
    this.braking = goal < this.speed - 2;
    this.speed += Math.sign(goal - this.speed) * Math.min(Math.abs(goal - this.speed), accel * dt);
    this.progressM += this.speed * dt;

    // lateral: favourite offset + wander, sidestepping the player
    let latGoal = this.baseLat + Math.sin(t * 0.45 + this.phase) * 1.1;
    const pGap = this.progressM - playerProgressM;
    if (Math.abs(pGap) < 10 && Math.abs(this.lat - playerLat) < 2.6) {
      latGoal = playerLat + (this.lat >= playerLat ? 3.1 : -3.1);
    }
    latGoal = Math.max(-(ROAD_HALF - 1.3), Math.min(ROAD_HALF - 1.3, latGoal));
    this.lat += (latGoal - this.lat) * Math.min(1, dt * 1.7);

    this.syncMesh(dt);
    if (raceTime != null && !this.finished) this.raceTimeRef = raceTime;
  }

  syncMesh(dt) {
    const s = sampleAt(this.track.samples, this.track.length, this.progressM);
    const x = s.pos.x + s.nor.x * this.lat;
    const z = s.pos.z + s.nor.z * this.lat;
    const idx = Math.floor(this.progressM / this.stepM) % SAMPLES;
    const slide = THREE.MathUtils.clamp(
      (this.speed - this.track.cornerSpeed[(idx + SAMPLES) % SAMPLES]) * 0.006, 0, 0.16)
      * this.track.turnSign[(idx + SAMPLES) % SAMPLES];
    this.heading = Math.atan2(s.tan.x, s.tan.z) - slide;
    this.visual.outer.position.set(x, 0, z);
    this.visual.outer.rotation.y = this.heading;
    this.visual.group.rotation.z = THREE.MathUtils.clamp(slide * 0.7, -0.08, 0.08);
    this.visual.setSteer(THREE.MathUtils.clamp((this.lat - (this._lastLat ?? this.lat)) * 2, -0.4, 0.4));
    this._lastLat = this.lat;
    this.visual.spin(this.speed * dt);
    this.visual.setBraking(this.braking);
    this.posX = x; this.posZ = z;
  }
}
