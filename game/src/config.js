// config.js — EMBERLINE GP's static data: stages, car roster, tuning.
// One job: hold the numbers every other module reads, so the game's
// shape can be retuned from a single file.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const LAPS = 3;
export const FIELD = 6; // player + 5 rivals
export const ROAD_HALF = 7; // metres from centre line to road edge
export const SAMPLES = 1600; // spline samples per track

export const TUNING = {
  maxSpeed: 59, // m/s (~212 km/h)
  maxReverse: 11,
  accel: 15.5,
  brake: 30,
  engineBrake: 5.5,
  drag: 0.35,
  gripNormal: 8.5, // lateral velocity kill rate, 1/s
  gripDrift: 3.0,
  gripOnLine: 11.5,
  steerMax: 0.62, // rad of yaw authority at parking speed
  offroadDrag: 1.9,
  offroadMax: 17, // m/s cap off the asphalt
  wallOut: 10.5, // metres past the edge where the barrier sits
  driftMinSpeed: 16,
  lineBoostAccel: 13,
  lineChargeRate: 34, // per second while riding the line
  lineChargeDecay: 5,
  boostDrain: 55,
};

// Track centre-line control points, [x, z] in metres, counter-clockwise.
// Each stage has a silhouette you can recognise from the minimap alone.
export const STAGES = [
  {
    id: "coast",
    name: "Ember Coast",
    blurb: "Sunset shore run. A flowing loop with one vicious hairpin above the bay.",
    sky: "assets/skies/coast.jpg",
    sunColor: 0xffd9a8, sunIntensity: 1.25, sunDir: [-0.55, 0.38, -0.42],
    hemiSky: 0xffd2a0, hemiGround: 0x4a5a48, hemiIntensity: 0.5,
    fog: 0xe8a877, fogDensity: 0.0016,
    groundTex: "assets/tex/grass_diff.jpg", groundNor: "assets/tex/grass_nor.jpg",
    groundRepeat: 110, groundTint: 0xbccfae,
    shoulderTex: "assets/tex/sand_diff.jpg", shoulderTint: 0xe6cf9e,
    grip: 1.0, propSet: "coast",
    points: [
      [0, -215], [95, -205], [175, -150], [205, -70], [168, -8], [212, 52],
      [238, 128], [178, 196], [92, 168], [38, 214], [-52, 232], [-138, 188],
      [-196, 108], [-168, 28], [-208, -52], [-178, -138], [-96, -188],
    ],
  },
  {
    id: "dunes",
    name: "Sunsprawl Dunes",
    blurb: "Midday desert sweeper. Long arcs, loose sand shoulders, no shade, no mercy.",
    sky: "assets/skies/dunes.jpg",
    sunColor: 0xfff2d8, sunIntensity: 1.45, sunDir: [0.35, 0.62, 0.28],
    hemiSky: 0xbfd8ff, hemiGround: 0x9a7c50, hemiIntensity: 0.55,
    fog: 0xdcc49a, fogDensity: 0.0013,
    groundTex: "assets/tex/sand_diff.jpg", groundNor: "assets/tex/sand_nor.jpg",
    groundRepeat: 110, groundTint: 0xe8cf9f,
    shoulderTex: "assets/tex/sand_diff.jpg", shoulderTint: 0xd9b878,
    grip: 0.94, propSet: "dunes",
    points: [
      [0, -238], [130, -215], [238, -140], [262, -30], [205, 55], [238, 140],
      [168, 228], [52, 205], [-18, 252], [-128, 232], [-228, 150], [-205, 48],
      [-252, -42], [-205, -142], [-105, -205],
    ],
  },
  {
    id: "frost",
    name: "Frostpine Ring",
    blurb: "Snow dusk in the pines. A tight, twisty ring on cold tyres — grip is a rumour.",
    sky: "assets/skies/frost.jpg",
    sunColor: 0xdfe9ff, sunIntensity: 1.05, sunDir: [0.48, 0.3, -0.55],
    hemiSky: 0xcfe0ff, hemiGround: 0x5a6678, hemiIntensity: 0.6,
    fog: 0xc9d6e8, fogDensity: 0.0021,
    groundTex: "assets/tex/snow_diff.jpg", groundNor: "assets/tex/sand_nor.jpg",
    groundRepeat: 110, groundTint: 0xeef3fa,
    shoulderTex: "assets/tex/snow_diff.jpg", shoulderTint: 0xdfe9f5,
    grip: 0.82, propSet: "frost",
    points: [
      [0, -168], [72, -150], [118, -96], [92, -38], [142, 6], [128, 74],
      [66, 96], [44, 152], [-28, 168], [-84, 122], [-64, 58], [-112, 18],
      [-142, -48], [-104, -104], [-48, -92], [-30, -142],
    ],
  },
];

// Rival roster: name, HD rear photo, photo tint, minimap paint, skill
// (top-speed factor), aggression. DART and VEX run their photos untinted;
// the other three share a photo with the player or each other under a
// distinct tint so the field never reads as clones.
export const RIVALS = [
  { name: "VEX", photo: "muscle", tint: 0xffffff, color: 0xb02030, skill: 0.965, nerve: 0.7 },
  { name: "MOTH", photo: "supercar", tint: 0xffc46b, color: 0xe8c81e, skill: 0.945, nerve: 0.9 },
  { name: "HAULER", photo: "muscle", tint: 0x8fd0c8, color: 0x1e7a72, skill: 0.93, nerve: 0.5 },
  { name: "DART", photo: "dart", tint: 0xffffff, color: 0x6a3ec9, skill: 0.975, nerve: 0.8 },
  { name: "SABLE", photo: "dart", tint: 0xc0a8ff, color: 0x9fb4a4, skill: 0.955, nerve: 0.6 },
];

export const PLAYER_PHOTO = "supercar";
export const PLAYER_TINT = 0xffffff; // the red supercar, exactly as shot
export const POINTS_TABLE = [10, 8, 6, 5, 4, 3];
