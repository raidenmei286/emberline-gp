# EMBERLINE GP

A 3D arcade racing game with a twist: **drifting scorches a glowing
ember line into the asphalt — and the line stays.** On the next lap it
is still there, a ribbon of fire you laid yourself. Ride your own line
and it feeds you grip and charge; fill the meter and the car erupts
into an ember boost. Every race you paint the track, then race your
own painting.

## Play

Open `game/index.html` (static, fully offline — three.js is vendored).

- **W / ↑** accelerate · **S / ↓** brake & reverse · **A D / ← →** steer
- **SPACE** — hold to drift. Drifting on the asphalt lays the ember line.
- Ride the glowing line to charge the meter; at full charge the boost fires.
- **R** restart race · **M** mute · **Enter** confirm

## The game

- **6 cars, 3 laps**, live position, lap counter, race clock, best lap,
  big speed readout and a track minimap — all clear of the road.
- **Third-person chase camera** with a speed FOV kick and boost stretch.
- **Three stages**, one championship (points 10-8-6-5-4-3):
  1. **Ember Coast** — sunset coastal loop, palms and lamps, full grip.
  2. **Sunsprawl Dunes** — desert sweeper under a hard sky, sand drag
     off-line and a looser rear end (grip 0.94).
  3. **Frostpine Ring** — snowy pine forest at dawn; the line melts
     through the frost but the corners bite less (grip 0.82).
- **Five AI rivals** — a classic muscle car and a futuristic hypercar
  among them — that brake for real corners, hold lines, sidestep you,
  and are loosely rubber-banded so the field stays close.
- **The cars are HD rear-view photographs** (a red supercar for you,
  hypercar and muscle-car rears for the field, tinted so no two read
  alike), billboarded to the chase camera over a thin dark sill and a
  soft blob shadow — from behind, where you always see them, they are
  all wing, tail lights and diffuser.
- Start lights, lap banners, a checkered gantry finish, confetti,
  results tables and championship standings.

## Layout

- `main.ts` — the make.fun entrypoint: assembles `game/` and
  `screenshots/` into the output and writes `dossier.json`.
- `game/src/` — one job per file: `config` (stages & tuning), `track`
  (spline, ribbon, kerbs, props), `cars` (the HD photo cars),
  `physics`, `player`, `rivals`, `race`, `emberline` (the hook),
  `effects`, `sky`, `hud`, `audio`, `input`, `random`, `shots`.
- Textures and sky HDRIs are CC0 (Poly Haven), converted locally.
  three.js r149 is vendored under `game/vendor/`.
