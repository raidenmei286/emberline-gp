// race.js — one race on one stage: the grid, the countdown, lap and
// time bookkeeping, live ranking, car-to-car bumps, and the finish.
// The championship and screens live in main.js; this module only runs
// the race itself and reports through its hooks.

import { LAPS, FIELD } from "./config.js";
import * as sfx from "./audio.js";

const GRID = [
  { off: -7, lat: -3.3 }, { off: -7, lat: 3.3 },
  { off: -15, lat: -3.3 }, { off: -15, lat: 3.3 },
  { off: -23, lat: -3.3 }, { off: -23, lat: 3.3 },
];
// grid slots in the order cars are placed: rivals on the front rows,
// the player in slot 2 (third on the road), the rest behind.
const SLOT_ORDER = ["r0", "r3", "player", "r4", "r1", "r2"];

export class Race {
  constructor(track, stage, player, rivals, hooks) {
    this.track = track;
    this.stage = stage;
    this.player = player;
    this.rivals = rivals;
    this.hooks = hooks;
    this.state = "grid";
    this.countT = 0;
    this.countShown = 4;
    this.raceTime = 0;
    this.elapsed = 0;
    this.gridM = new Map();
    this.lapTimes = [];
    this.lastLapMark = 0;
    this.results = null;
  }

  grid() {
    const cars = { player: this.player };
    this.rivals.forEach((r, i) => { cars[`r${i}`] = r; });
    SLOT_ORDER.forEach((key, slot) => {
      const car = cars[key];
      const g = GRID[slot];
      car.placeAt(g.off, g.lat);
      this.gridM.set(car, g.off);
    });
    this.state = "grid";
    this.countT = 0; this.countShown = 4;
    this.raceTime = 0; this.elapsed = 0;
    this.lapTimes = []; this.lapCounted = 0;
    this.results = null;
  }

  raceProgress(car) {
    return car.progressM - this.gridM.get(car);
  }

  get playerProgress() { return this.raceProgress(this.player); }

  standings() {
    const all = [{ car: this.player, name: "YOU", me: true }, ...this.rivals.map((r) => ({ car: r, name: r.def.name, me: false }))];
    for (const e of all) e.progress = this.raceProgress(e.car);
    all.sort((a, b) => b.progress - a.progress);
    return all;
  }

  playerPosition() {
    return this.standings().findIndex((e) => e.me) + 1;
  }

  update(dt) {
    this.elapsed += dt;
    if (this.state === "grid") {
      this.countT += dt;
      const remain = 3.2 - this.countT;
      const n = Math.ceil(remain);
      if (remain > 0 && n !== this.countShown && n <= 3) {
        this.countShown = n;
        this.hooks.onCount(n, false);
        sfx.countBeep(false);
      }
      if (remain <= 0) {
        this.state = "race";
        this.hooks.onCount(0, true);
        sfx.countBeep(true);
      }
      for (const r of this.rivals) r.syncMesh(0);
      this.player.syncMesh(0);
      return;
    }
    if (this.state !== "race") return;

    this.raceTime += dt;
    this.player.update(dt);
    for (const r of this.rivals) {
      r.update(dt, this.elapsed, this.player.progressM, this.player.lateral, this.raceTime);
      if (!r.finished && this.raceProgress(r) >= LAPS * this.track.length) {
        r.finished = true;
        r.finishTime = this.raceTime;
      }
    }
    this.bumps();

    // lap bookkeeping for the player: raceProgress starts at 0 on the
    // line, so each whole multiple of the track length is a lap done
    const prog = this.playerProgress;
    const lapIndex = Math.floor(prog / this.track.length);
    if (lapIndex > this.lapCounted) {
      this.lapCounted = lapIndex;
      const lapTime = this.raceTime - this.lapTimes.reduce((a, b) => a + b, 0);
      this.lapTimes.push(lapTime);
      if (lapIndex >= LAPS) { this.finish(); return; }
      this.hooks.onLap(lapIndex + 1, lapIndex === LAPS - 1);
      sfx.lapChime();
    }
  }

  bumps() {
    const p = this.player;
    for (const r of this.rivals) {
      const dx = p.body.pos.x - r.posX, dz = p.body.pos.z - r.posZ;
      const d2 = dx * dx + dz * dz;
      if (d2 > 3.2 * 3.2 || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const push = (3.2 - d) / 2;
      const nx = dx / d, nz = dz / d;
      p.body.pos.x += nx * push; p.body.pos.z += nz * push;
      p.body.vx *= 0.97; p.body.vz *= 0.97;
      r.lat += (r.posX - p.body.pos.x) > 0 ? 0.02 : -0.02;
      r.speed *= 0.985;
      this.fxBump?.(p.body.pos.x, p.body.pos.z);
    }
  }

  finish() {
    this.state = "done";
    this.player.finished = true;
    const total = LAPS * this.track.length;
    const standings = this.standings();
    this.results = standings.map((e, i) => {
      const done = e.progress >= total;
      return {
        place: i + 1,
        name: e.name,
        me: e.me,
        time: e.me ? this.raceTime : (e.car.finished ? e.car.finishTime : null),
        gapSec: done ? 0 : (total - e.progress) / Math.max(e.car === this.player ? this.player.body.speed : e.car.speed, 11),
      };
    });
    this.hooks.onFinish(this.results, this.lapTimes);
    sfx.finishJingle();
  }

  hudView() {
    const prog = Math.max(0, this.playerProgress);
    const lap = Math.min(LAPS, Math.floor(prog / this.track.length) + 1);
    const best = this.lapTimes.length ? Math.min(...this.lapTimes) : null;
    const cars = [
      { x: this.player.body.pos.x, z: this.player.body.pos.z, color: "#ff6a14", me: true },
      ...this.rivals.map((r) => ({ x: r.posX ?? 0, z: r.posZ ?? 0, color: `#${r.def.color.toString(16).padStart(6, "0")}`, me: false })),
    ];
    return {
      position: this.state === "grid" ? FIELD - 3 : this.playerPosition(),
      lap, time: this.raceTime, bestLap: best,
      speedKmh: this.player.body.speedKmh,
      charge: this.player.charge,
      onLine: this.player.onLine,
      boosting: this.player.boosting,
      cars,
    };
  }
}
