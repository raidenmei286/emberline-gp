// player.js — the player's car: keyboard control of the shared car body,
// the ember-line economy (drift to lay the line, ride it to charge, burn
// the charge as boost), progress/lap bookkeeping along the spline, and
// syncing the HD photo car — body roll in drifts, squat under power, and
// a brightness flare on the rear photo under braking.

import { ROAD_HALF, SAMPLES, TUNING } from "./config.js";
import { CarBody } from "./physics.js";
import { keys } from "./input.js";
import { nearestSample, sampleAt } from "./track.js";
import * as sfx from "./audio.js";

const DUST = {
  coast: [0.78, 0.7, 0.5],
  dunes: [0.85, 0.72, 0.45],
  frost: [0.95, 0.97, 1.0],
};

export class Player {
  constructor(track, stage, emberLine, fx, carVisual) {
    this.track = track;
    this.stage = stage;
    this.line = emberLine;
    this.fx = fx;
    this.visual = carVisual; // {group (inner), outer, setSteer, spin, setBraking}
    this.body = new CarBody(0, 0, 0);
    this.charge = 0;
    this.boostTime = 0;
    this.onLine = false;
    this.offroad = false;
    this.sampleIdx = 0;
    this.lateral = 0;
    this.progressM = 0; // continuous metres along the spline (can start negative on the grid)
    this.lastIdx = 0;
    this.scrapeCooldown = 0;
    this.finished = false;
  }

  placeAt(progressM, lateral) {
    const s = sampleAt(this.track.samples, this.track.length, progressM);
    const x = s.pos.x + s.nor.x * lateral;
    const z = s.pos.z + s.nor.z * lateral;
    this.body.pos.set(x, 0, z);
    this.body.heading = Math.atan2(s.tan.x, s.tan.z);
    this.body.vx = 0; this.body.vz = 0;
    this.progressM = progressM;
    const near = nearestSample(this.track.samples, this.body.pos, 0);
    this.sampleIdx = near.idx; this.lastIdx = near.idx;
    this.charge = 0; this.boostTime = 0; this.finished = false;
    this.syncMesh(0);
  }

  get boosting() { return this.boostTime > 0; }

  update(dt) {
    const T = TUNING;
    const ctl = {
      throttle: (keys.up ? 1 : 0) + (keys.down ? -1 : 0),
      steer: (keys.right ? 1 : 0) + (keys.left ? -1 : 0),
      drift: keys.drift,
    };
    const near = nearestSample(this.track.samples, this.body.pos, this.sampleIdx);
    this.sampleIdx = near.idx;
    this.lateral = near.lateral;
    this.offroad = Math.abs(near.lateral) > ROAD_HALF + 0.4;

    // unwrap progress from sample indices
    let dIdx = near.idx - this.lastIdx;
    const n = this.track.samples.length;
    if (dIdx > n / 2) dIdx -= n; else if (dIdx < -n / 2) dIdx += n;
    this.progressM += dIdx * (this.track.length / n);
    this.lastIdx = near.idx;

    // the line: checked before moving so the boost applies this frame
    this.onLine = this.line.onLine(this.body.pos.x, this.body.pos.z, near.idx, n);
    if (this.onLine && this.body.speed > 8 && !this.boosting) {
      this.charge = Math.min(100, this.charge + T.lineChargeRate * dt);
      if (this.charge >= 100) {
        this.boostTime = 100 / T.boostDrain;
        sfx.boostWhoosh();
      }
    } else if (!this.boosting) {
      this.charge = Math.max(0, this.charge - T.lineChargeDecay * dt);
    }
    if (this.boosting) {
      this.charge = Math.max(0, this.charge - T.boostDrain * dt);
      this.boostTime -= dt;
      if (this.charge <= 0) this.boostTime = 0;
    }

    const env = {
      gripMul: this.stage.grip * (this.onLine ? TUNING.gripOnLine / TUNING.gripNormal : 1),
      offroad: this.offroad,
      boosting: this.boosting,
    };
    this.body.step(ctl, dt, env);

    // barrier: a soft wall past the shoulder, with sparks and a speed tax
    const s = this.track.samples[this.sampleIdx];
    this.scrapeCooldown -= dt;
    if (this.body.clampLateral(s, ROAD_HALF + TUNING.wallOut) && this.scrapeCooldown <= 0) {
      this.scrapeCooldown = 0.12;
      this.fx.sparks(this.body.pos.x, 0.3, this.body.pos.z, 4);
      sfx.scrapeTick();
    }

    // lay the line while drifting on the asphalt
    if (this.body.drifting && Math.abs(near.lateral) < ROAD_HALF - 0.5) {
      this.line.lay(this.body.pos.x, this.body.pos.z, s.nor.x, s.nor.z, this.sampleIdx);
    }

    // particles: drift smoke, off-road dust, boost flames
    const back = { x: -Math.sin(this.body.heading), z: -Math.cos(this.body.heading) };
    const rearX = this.body.pos.x + back.x * 1.9, rearZ = this.body.pos.z + back.z * 1.9;
    if (this.body.drifting && this.body.speed > 10) {
      const tint = this.stage.id === "frost" ? 0.92 : 0.72;
      this.fx.driftSmoke(rearX, 0.25, rearZ, tint);
      this.fx.driftSmoke(rearX, 0.25, rearZ, tint);
    }
    if (this.offroad && this.body.speed > 6) {
      const [r, g, b] = DUST[this.stage.id];
      this.fx.dust(this.body.pos.x, 0.15, this.body.pos.z, r, g, b, 2);
    }
    if (this.boosting) {
      this.fx.flame(rearX, 0.45, rearZ, back.x, back.z);
      this.fx.sparks(this.body.pos.x, 0.12, this.body.pos.z, 1);
    }

    this.syncMesh(dt, ctl);
    sfx.engineSound(Math.min(1, this.body.speed / TUNING.maxSpeed), this.body.drifting ? 1 : 0, true);
  }

  syncMesh(dt, ctl = { steer: 0, throttle: 0 }) {
    const v = this.visual;
    v.outer.position.copy(this.body.pos);
    v.outer.rotation.y = this.body.heading;
    // body language: roll toward the slide, squat under power, dive on brakes
    const roll = THREE.MathUtils.clamp(-this.body.vl * 0.02 - ctl.steer * 0.03, -0.09, 0.09);
    const pitch = THREE.MathUtils.clamp((ctl.throttle * -0.012) + (this.body.drifting ? 0.008 : 0), -0.03, 0.03);
    v.group.rotation.z = roll;
    v.group.rotation.x = pitch;
    v.setSteer(this.body.steerVis * 0.45);
    v.spin(this.body.vf * dt);
    v.setBraking(ctl.throttle < 0 && this.body.vf > 1);
  }
}
