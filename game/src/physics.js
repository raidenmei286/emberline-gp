// physics.js — the arcade car body every vehicle shares. Velocity is
// kept in the car's own frame (forward + lateral); steering rotates the
// frame, grip bleeds the lateral part away, and a drift is simply what
// happens when grip is low and yaw is high: the velocity keeps its world
// direction while the nose points somewhere else.

import { TUNING } from "./config.js";

export class CarBody {
  constructor(x, z, heading) {
    this.pos = new THREE.Vector3(x, 0, z);
    this.heading = heading;
    this.vx = 0; this.vz = 0; // world velocity
    this.vf = 0; // forward speed (signed)
    this.vl = 0; // lateral speed
    this.drifting = false;
    this.steerVis = 0;
  }

  forward() { return { x: Math.sin(this.heading), z: Math.cos(this.heading) }; }

  get speed() { return Math.hypot(this.vx, this.vz); }
  get speedKmh() { return Math.round(this.speed * 3.6); }

  // ctl: {throttle -1..1, steer -1..1 (right positive), drift bool}
  // env: {gripMul, offroad, boosting}
  step(ctl, dt, env) {
    const T = TUNING;
    const f = this.forward();
    const rx = f.z, rz = -f.x; // local +X in world space
    this.vf = this.vx * f.x + this.vz * f.z;
    this.vl = this.vx * rx + this.vz * rz;

    const speedRatio = Math.min(1, Math.abs(this.vf) / T.maxSpeed);
    this.drifting = !!ctl.drift && Math.abs(this.vf) > T.driftMinSpeed;

    // steering: authority fades with speed, grows again in a drift
    const move = Math.min(1, Math.abs(this.vf) / 7);
    let yawRate = ctl.steer * 1.9 * move * (1 - 0.38 * speedRatio);
    if (this.drifting) yawRate *= 1.35;
    this.heading -= yawRate * dt;
    this.steerVis = ctl.steer;

    // longitudinal forces
    if (ctl.throttle > 0) {
      const room = Math.max(0, 1 - Math.max(0, this.vf) / (T.maxSpeed * (env.boosting ? 1.13 : 1)));
      this.vf += T.accel * ctl.throttle * (0.35 + 0.65 * room) * dt;
    } else if (ctl.throttle < 0) {
      if (this.vf > 0.8) this.vf += T.brake * ctl.throttle * dt; // brake
      else this.vf = Math.max(-T.maxReverse, this.vf + T.accel * 0.55 * ctl.throttle * dt); // reverse
    } else {
      this.vf -= Math.sign(this.vf) * Math.min(Math.abs(this.vf), T.engineBrake * dt);
    }
    if (env.boosting && this.vf > 0) this.vf += T.lineBoostAccel * dt;
    this.vf -= this.vf * T.drag * dt;
    if (env.offroad) {
      const over = Math.abs(this.vf) - T.offroadMax;
      if (over > 0) this.vf -= Math.sign(this.vf) * (over * 2.2 + 3) * dt;
    }

    // lateral grip (stage grip and the ember line both feed in here)
    let grip = this.drifting ? T.gripDrift : T.gripNormal;
    grip *= env.gripMul;
    this.vl *= Math.exp(-grip * dt);
    // no artificial slide force: rotating the frame under a velocity that
    // keeps its world direction is what makes the rear step out.

    // recompose world velocity from the (rotated) frame
    const nf = this.forward();
    const nrx = nf.z, nrz = -nf.x;
    this.vx = nf.x * this.vf + nrx * this.vl;
    this.vz = nf.z * this.vf + nrz * this.vl;
    this.pos.x += this.vx * dt;
    this.pos.z += this.vz * dt;
  }

  // Push the body back inside a lateral bound; returns true on a scrape.
  clampLateral(sample, maxAbs) {
    const dx = this.pos.x - sample.pos.x, dz = this.pos.z - sample.pos.z;
    const lat = dx * sample.nor.x + dz * sample.nor.z;
    if (Math.abs(lat) <= maxAbs) return false;
    const push = Math.abs(lat) - maxAbs;
    const sgn = Math.sign(lat);
    this.pos.x -= sample.nor.x * sgn * push;
    this.pos.z -= sample.nor.z * sgn * push;
    // kill the outward velocity and tax the speed for the scrape
    const vn = this.vx * sample.nor.x + this.vz * sample.nor.z;
    if (vn * sgn > 0) {
      this.vx -= sample.nor.x * vn;
      this.vz -= sample.nor.z * vn;
    }
    this.vx *= 0.94; this.vz *= 0.94;
    return true;
  }
}
