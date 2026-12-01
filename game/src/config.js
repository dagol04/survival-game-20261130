// Ember Hollow — tuning numbers, palette and constants in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  speed: 230,
  swingRange: 64,
  swingArc: 1.9,
  swingTime: 0.28,
  invulnerable: 1.2,
  gatherHits: 3,
};

export const VITALS = {
  healthMax: 100,
  hungerMax: 100,
  /** Hunger drained per second while awake. */
  hungerDrain: 0.55,
  /** Health drained per second while starving. */
  starveDrain: 2.2,
  /** Health regained per second while fed and near a campfire. */
  firesideHeal: 1.6,
  berryFood: 26,
  berryHeal: 6,
};

export const CYCLE = {
  /** Seconds in one full day+night. */
  length: 96,
  /** Fraction of the cycle that is daylight (0..1). */
  dayFraction: 0.62,
  dawn: 0.0,
  dusk: 0.62,
};

/** Rain comes and goes on this schedule, in seconds of play. */
export const WEATHER = {
  firstRainAt: 45,
  rainEvery: 70,
  rainLength: 22,
};

export const COST = {
  campfire: { wood: 5, stone: 0 },
  wall: { wood: 4, stone: 2 },
};

export const WOLF = {
  radius: 15,
  speed: 118,
  speedPerDay: 9,
  maxSpeed: 175,
  biteDamage: 12,
  biteCooldown: 1.1,
  health: 2,
  /** Wolves keep this far from a lit campfire. */
  fireFear: 150,
  /** How many wolves the night may hold at once, plus one per day survived. */
  basePack: 2,
  /** Seconds between spawns once night has fallen. */
  spawnEvery: 7,
};

export const SCORE = {
  perDay: 100,
  perGather: 2,
  perWolf: 25,
  perBuild: 15,
};

export const WORLD_GEN = {
  trees: 26,
  rocks: 14,
  bushes: 12,
  tufts: 90,
  flowers: 40,
  pond: { x: 980, y: 150, rx: 130, ry: 70 },
  clearing: { x: 640, y: 360, r: 90 },
};

export const PALETTE = {
  grassDay: '#5d8a4a',
  grassDay2: '#527e42',
  grassNight: '#1d2f22',
  grassNight2: '#182a1e',
  dirt: '#8a6b48',
  dirtDark: '#6e5439',
  pondDay: '#4f8fae',
  pondNight: '#1c3448',
  treeTrunk: '#6b4a2f',
  treeLeaf: '#2f6b2f',
  treeLeaf2: '#3c7d33',
  treeLeafNight: '#16301c',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c94f6d',
  bushLeaf: '#2a5d2a',
  playerCoat: '#c98a3d',
  playerSkin: '#e8b98a',
  playerHat: '#7a4a21',
  wolf: '#5a5f6e',
  wolfDark: '#3c404e',
  wolfEye: '#e8b13c',
  fireCore: '#ffcf5c',
  fireMid: '#ff8c2e',
  fireEdge: '#e84e1e',
  wall: '#9a744a',
  wallTop: '#b98d5c',
  hudPanel: 'rgba(16, 20, 16, 0.72)',
  hudText: '#f2ecd8',
  hudMuted: '#b8b39a',
  heart: '#e84e5c',
  hunger: '#e8a13c',
  nightVeil: 'rgba(8, 12, 34, 0.55)',
  rain: 'rgba(174, 194, 224, 0.5)',
  title: '#ffe9b0',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'ember-hollow.best';
