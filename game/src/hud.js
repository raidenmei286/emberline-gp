// hud.js — everything drawn over the 3D view: position and lap readouts,
// race clock, the big speed number, the ember-line charge bar, the track
// minimap, centre banners and the countdown lights. The panels sit in the
// corners so the interface stays off the road.

const $ = (id) => document.getElementById(id);

export function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return "—";
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
}

export class Hud {
  constructor() {
    this.root = $("hud");
    this.posNum = $("posNum"); this.lapNum = $("lapNum");
    this.hudStage = $("hudStage");
    this.raceTime = $("raceTime"); this.bestLap = $("bestLap");
    this.speedNum = $("speedNum");
    this.lineBar = $("lineBar"); this.onLine = $("onLine");
    this.banner = $("banner");
    this.countdown = $("countdown"); this.countNum = $("countNum");
    this.lights = [...$("lights").children];
    this.mapCtx = $("minimap").getContext("2d");
    this.bannerTimer = 0;
    this.mapPath = null; this.mapBounds = null;
  }

  show() { this.root.classList.remove("hidden"); }
  hide() { this.root.classList.add("hidden"); }

  setStage(stage, track) {
    this.hudStage.textContent = stage.name;
    // cache the minimap outline: decimated samples + bounds
    const pts = [];
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < track.samples.length; i += 8) {
      const p = track.samples[i].pos;
      pts.push(p);
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
    }
    this.mapPath = pts;
    this.mapBounds = { minX, maxX, minZ, maxZ };
  }

  showBanner(main, sub = "", seconds = 2.2) {
    this.banner.innerHTML = `${main}${sub ? `<small>${sub}</small>` : ""}`;
    this.banner.classList.remove("hidden");
    this.bannerTimer = seconds;
  }

  showCount(n) {
    this.countdown.classList.remove("hidden");
    if (n > 0) {
      this.countNum.textContent = n;
      this.lights.forEach((el, i) => { el.className = i < 3 - n + 1 ? "" : ""; el.classList.toggle("on", i <= 3 - n); el.classList.remove("go"); });
    } else {
      this.countNum.textContent = "GO!";
      this.lights.forEach((el) => { el.classList.remove("on"); el.classList.add("go"); });
    }
  }

  hideCount() { this.countdown.classList.add("hidden"); }

  update(dt, view) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner.classList.add("hidden");
    }
    this.posNum.textContent = view.position;
    this.lapNum.textContent = view.lap;
    this.raceTime.textContent = fmtTime(view.time);
    this.bestLap.textContent = fmtTime(view.bestLap);
    this.speedNum.textContent = view.speedKmh;
    this.lineBar.style.width = `${Math.round(view.charge)}%`;
    this.onLine.textContent = view.boosting ? "EMBER BOOST!" : view.onLine ? "ON THE LINE — CHARGING" : "";
    this.drawMap(view.cars);
  }

  drawMap(cars) {
    const g = this.mapCtx, W = 216, H = 150;
    if (!this.mapPath) return;
    g.clearRect(0, 0, W, H);
    const b = this.mapBounds;
    const scale = Math.min((W - 16) / (b.maxX - b.minX), (H - 16) / (b.maxZ - b.minZ));
    const ox = (W - (b.maxX - b.minX) * scale) / 2, oz = (H - (b.maxZ - b.minZ) * scale) / 2;
    const X = (x) => ox + (x - b.minX) * scale;
    const Y = (z) => oz + (z - b.minZ) * scale;
    g.beginPath();
    this.mapPath.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z)));
    g.closePath();
    g.strokeStyle = "rgba(245,241,232,0.9)"; g.lineWidth = 3; g.stroke();
    // start tick
    const s0 = this.mapPath[0];
    g.fillStyle = "#ffb03a"; g.fillRect(X(s0.x) - 3, Y(s0.z) - 3, 6, 6);
    for (const c of cars) {
      g.beginPath();
      g.arc(X(c.x), Y(c.z), c.me ? 4.4 : 3.2, 0, 6.29);
      g.fillStyle = c.color;
      g.fill();
      if (c.me) { g.strokeStyle = "#fff"; g.lineWidth = 1.6; g.stroke(); }
    }
  }
}
