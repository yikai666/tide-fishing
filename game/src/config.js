// Every tuning number, colour and table in one place. The playfield is a fixed 1280x800 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Where the water surface sits (fraction of the field height): scenery above, water below. */
export const HORIZON = 0.38;

/** The water surface's y, in logical pixels. */
export const WATER_Y = Math.round(FIELD.height * HORIZON);

/** Height of the reel (dock) platform the angler stands on, in logical pixels. */
export const DOCK_TOP = 584;

/** The dock's left edge and the angler's standing x, in logical pixels. */
export const DOCK_X = 40;
export const ANGLER_X = 210;

export const FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const UI_TEXT = '#f2f4f0';
export const UI_MUTED = '#9fb4b8';
export const UI_GOLD = '#ffd166';
export const UI_ACCENT = '#7fd1c8';

// ---------------------------------------------------------------- palettes per time of day

// Each entry: sky top -> horizon gradient stops, sun/moon colour, haze colour, mountain colours
// (far, near), water surface colour, depth gradient (top -> bottom).
export const TIMES = {
  dawn: {
    name: 'Dawn',
    skyTop: '#2b2438',
    skyMid: '#8a4a5f',
    skyLow: '#f0a45c',
    sunColor: '#ffd9a0',
    haze: '#e89a6a',
    mountains: ['#4b3a55', '#33273f'],
    waterTop: '#7d6a54',
    waterDeep: ['#12333c', '#071a20'],
    sparkle: '#ffd9a0',
  },
  noon: {
    name: 'Noon',
    skyTop: '#4b7fb8',
    skyMid: '#8fbfd9',
    skyLow: '#cfe8ee',
    sunColor: '#fff7c2',
    haze: '#b9d4dd',
    mountains: ['#5f7d96', '#40586e'],
    waterTop: '#2e6a72',
    waterDeep: ['#0d3b42', '#061a20'],
    sparkle: '#ffffff',
  },
  dusk: {
    name: 'Dusk',
    skyTop: '#3a2a52',
    skyMid: '#b05468',
    skyLow: '#f2a458',
    sunColor: '#ffc98a',
    haze: '#d88a68',
    mountains: ['#54395e', '#352a46'],
    waterTop: '#7a5a52',
    waterDeep: ['#16303a', '#08161c'],
    sparkle: '#ffd9a0',
  },
  night: {
    name: 'Night',
    skyTop: '#0a1030',
    skyMid: '#1a2450',
    skyLow: '#2c3a6b',
    sunColor: '#e8ecff',
    haze: '#27335e',
    mountains: ['#1c2340', '#12182e'],
    waterTop: '#1c2a42',
    waterDeep: ['#0a1622', '#040a12'],
    sparkle: '#dfe8ff',
  },
};

export const SPOTS = {
  reed: {
    name: 'Reed Bank',
    id: 'reed',
    coast: 'Reeds',
    unlockCost: 0,
    // Species multipliers: this spot's "table" weights some fish up and others down.
    species: {
      sunfish: 1.5, perch: 1.3, bass: 1.1, carp: 0.9,
      trout: 0.7, catfish: 0.4, pike: 0.7, eel: 0.2,
    },
    // Depth bands the cast distance selects: shallow, mid, deep. Weights for species per band.
    bands: [
      { min: 0.0, max: 0.5, name: 'shallow' },
      { min: 0.5, max: 0.8, name: 'mid' },
      { min: 0.8, max: 1.0, name: 'deep' },
    ],
  },
  pier: {
    name: 'Sunken Pier',
    id: 'pier',
    coast: 'Pilings',
    unlockCost: 120,
    species: {
      bass: 1.4, pike: 1.3, catfish: 1.2, carp: 1.1,
      perch: 0.9, trout: 0.7, eel: 0.5, sunfish: 0.6,
    },
    bands: [
      { min: 0.0, max: 0.52, name: 'shallow' },
      { min: 0.52, max: 0.82, name: 'mid' },
      { min: 0.82, max: 1.0, name: 'deep' },
    ],
  },
  channel: {
    name: 'Deep Channel',
    id: 'channel',
    coast: 'Cliff',
    unlockCost: 320,
    species: {
      trout: 1.4, eel: 1.8, catfish: 1.2, carp: 1.1,
      pike: 1.0, bass: 0.6, perch: 0.5, sunfish: 0.2,
    },
    bands: [
      { min: 0.0, max: 0.55, name: 'shallow' },
      { min: 0.55, max: 0.85, name: 'mid' },
      { min: 0.85, max: 1.0, name: 'deep' },
    ],
  },
};

/** Weight of the three depth bands when a cast lands at distance fraction d (0..1). */
export const DISTANCE_BANDS = {
  shallow: 0.45,
  mid: 0.35,
  deep: 0.2,
};

// ---------------------------------------------------------------- species table
// Each species: name, rarity weight when its spot/time/band conditions fit, size in cm, weight in
// kg for the displayed fish, coins, minutes-to-bite, depth list, times list, fight profile.
export const SPECIES = {
  sunfish: {
    name: 'Redbreast Sunfish',
    rarity: 30,
    size: [16, 24],
    weight: [0.15, 0.6],
    coins: [3, 7],
    bite: [4, 11],
    depths: ['shallow'],
    times: ['dawn', 'noon'],
    coach: { center: 0.3, height: 0.26, tail: 0.12 },
    pattern: 'dart',
    run: 0.35,
    burst: 0.55,
    stamina: 1.0,
  },
  perch: {
    name: 'Yellow Perch',
    rarity: 28,
    size: [20, 34],
    weight: [0.2, 1.1],
    coins: [4, 9],
    bite: [4, 10],
    depths: ['shallow', 'mid'],
    times: ['dawn', 'noon', 'dusk'],
    coach: { center: 0.34, height: 0.3, tail: 0.1 },
    pattern: 'dart',
    run: 0.4,
    burst: 0.6,
    stamina: 1.2,
  },
  bass: {
    name: 'Largemouth Bass',
    rarity: 22,
    size: [34, 58],
    weight: [1.2, 4.5],
    coins: [9, 18],
    bite: [8, 18],
    depths: ['shallow', 'mid'],
    times: ['dawn', 'dusk'],
    coach: { center: 0.36, height: 0.2, tail: 0.14 },
    pattern: 'burst',
    run: 0.5,
    burst: 0.85,
    stamina: 1.7,
  },
  pike: {
    name: 'Northern Pike',
    rarity: 12,
    size: [55, 95],
    weight: [2.5, 9],
    coins: [18, 34],
    bite: [14, 26],
    depths: ['shallow', 'mid'],
    times: ['dawn', 'dusk', 'night'],
    coach: { center: 0.42, height: 0.12, tail: 0.18 },
    pattern: 'runner',
    run: 0.75,
    burst: 0.7,
    stamina: 2.3,
  },
  catfish: {
    name: 'Channel Catfish',
    rarity: 18,
    size: [40, 80],
    weight: [3, 12],
    coins: [15, 30],
    bite: [18, 34],
    depths: ['mid', 'deep'],
    times: ['dusk', 'night'],
    coach: { center: 0.4, height: 0.32, tail: 0.2 },
    pattern: 'plod',
    run: 0.3,
    burst: 0.4,
    stamina: 3.2,
  },
  carp: {
    name: 'Common Carp',
    rarity: 20,
    size: [45, 90],
    weight: [4, 16],
    coins: [16, 32],
    bite: [14, 30],
    depths: ['mid', 'deep'],
    times: ['dawn', 'noon'],
    coach: { center: 0.38, height: 0.36, tail: 0.14 },
    pattern: 'plod',
    run: 0.25,
    burst: 0.3,
    stamina: 4.2,
  },
  trout: {
    name: 'Rainbow Trout',
    rarity: 15,
    size: [30, 52],
    weight: [0.6, 2.6],
    coins: [12, 24],
    bite: [6, 14],
    depths: ['mid', 'deep'],
    times: ['noon', 'dusk'],
    coach: { center: 0.33, height: 0.26, tail: 0.12 },
    pattern: 'jumper',
    run: 0.85,
    burst: 0.9,
    stamina: 1.5,
  },
  eel: {
    name: 'American Eel',
    rarity: 10,
    size: [55, 100],
    weight: [0.5, 2.1],
    coins: [16, 28],
    bite: [16, 30],
    depths: ['deep'],
    times: ['night'],
    coach: { center: 0.44, height: 0.08, tail: 0.3 },
    pattern: 'slither',
    run: 1.0,
    burst: 0.5,
    stamina: 2.6,
  },
};

// ---------------------------------------------------------------- tackle table
// Rods: castPower 0..1 (distance multiplier), tensionCap (the rod's max safe tension), feel (how
// smoothly the reel adds tension — higher is easier), weight affects the rod bend look.
export const RODS = {
  starter: { name: 'Willow Rod', short: 'Willow', cost: 0, castPower: 1.0, tensionCap: 0.74, feel: 1.0, colour: '#b98a4e' },
  swift: { name: 'Swift Graphite', short: 'Graphite', cost: 90, castPower: 1.18, tensionCap: 0.82, feel: 1.25, colour: '#6fa8dc' },
  surge: { name: 'Surge Caster', short: 'Caster', cost: 220, castPower: 1.36, tensionCap: 0.9, feel: 1.55, colour: '#8d6e63' },
  titan: { name: 'Titan Master', short: 'Titan', cost: 480, castPower: 1.55, tensionCap: 0.98, feel: 1.9, colour: '#263238' },
};

// Lines: snapAt is the tension value where the line snaps under sustained load; stretch 0..1 is how
// much the line gives (it lowers the jumpiness of tension); hookWin is the catch-conversion factor.
export const LINES = {
  twine: { name: 'Cotton Twine', short: 'Twine', cost: 0, snapAt: 0.68, stretch: 0.5, hookWin: 1.0, colour: '#cdd3d8' },
  nylon: { name: 'Nylon Mono 6lb', short: '6lb', cost: 60, snapAt: 0.78, stretch: 0.62, hookWin: 1.08, colour: '#d8e2ec' },
  braid: { name: 'Braided 12lb', short: 'Braid', cost: 180, snapAt: 0.88, stretch: 0.74, hookWin: 1.16, colour: '#aebfd0' },
  kevlar: { name: 'Kevlar 20lb', short: '20lb', cost: 420, snapAt: 0.99, stretch: 0.88, hookWin: 1.28, colour: '#c9a227' },
};

// Hooks: window is the bite window in seconds; grip 0..1 is how surely the hook sets (score chance);
// drop is how easily the fish shakes off when slack (slackTolerance * drop).
export const HOOKS = {
  rusty: { name: 'Rusty Hook', short: 'Rusty', cost: 0, window: 0.9, grip: 0.7, drop: 1.3, colour: '#8a5a3a' },
  barb: { name: 'Barbed Hook', short: 'Barb', cost: 50, window: 1.05, grip: 0.8, drop: 1.15, colour: '#6e7b8b' },
  forged: { name: 'Forged Steel', short: 'Forged', cost: 150, window: 1.2, grip: 0.9, drop: 1.0, colour: '#b0b7c3' },
  gaff: { name: 'Pro Gaff Hook', short: 'Gaff', cost: 380, window: 1.4, grip: 0.98, drop: 0.85, colour: '#d8b23a' },
};

// Baits: biteSpeed multiplies how fast the bite comes (higher = sooner); bias pushes the species
// draw toward a depth band ('shallow'/'mid'/'deep' or null); streakBonus adds to the hook score.
export const BAITS = {
  worm: { name: 'Worm', short: 'Worm', cost: 0, biteSpeed: 1.0, bias: null, streakBonus: 0, colour: '#c96f4a' },
  corn: { name: 'Sweet Corn', short: 'Corn', cost: 40, biteSpeed: 1.22, bias: null, streakBonus: 0.04, colour: '#f2cf4b' },
  minnow: { name: 'Minnow', short: 'Minnow', cost: 130, biteSpeed: 1.5, bias: 'mid', streakBonus: 0.08, colour: '#9cbf8f' },
  shrimp: { name: 'Shrimp', short: 'Shrimp', cost: 300, biteSpeed: 1.9, bias: 'deep', streakBonus: 0.12, colour: '#e08d7c' },
};

// ------------------------------------------------------------------- tuning
export const CAST = {
  chargeTime: 1.6, // seconds of held button to go 0 -> 1 power
  minPower: 0.2,
  maxDistance: 620, // px a power-1 cast with a 1.0 cast-power rod reaches
  arcHeight: 120,
  bobberLand: 0.55, // seconds of flight
  restockCost: 12, // coins to fill the bait pouch (10 casts)
};

export const BITE = {
  // The wait before a bite, in seconds (before bait/spot/time factors): short for a lively
  // pond, long enough that a cast feels like it is fishing.
  minSeconds: 3,
  maxSeconds: 26,
  windowBase: 0.9, // overridden by hook.window
  ripples: 6,
};

export const REEL = {
  tensionRise: 0.3, // per second while reeling hard
  tensionFall: 0.55, // per second while released
  runTension: 0.45, // tension added per second while the fish pulls — the line screams
  snapHold: 0.4, // seconds in the red before the line snaps
  slackHold: 2.6, // seconds of slack before the fish shakes off
  lineScream: 0.86,
  reelIn: 3.0, // metres pulled per second while reeling
  lineSpool: 5.0, // metres the line flies out per second of fish pull
  tireRate: 2.2, // stamina per second drained per unit of pull
  tireRecover: 2.0, // stamina per second regained while the fish is calm
  tiredCooldown: 3.5, // seconds the fish is spent after its stamina empties
};

export const DAY = {
  castsPerDay: 12,
  minutesPerStep: 2, // in-game minutes per real second
  startMinute: 360, // 6:00
  endMinute: 1320, // 22:00
};

export const TIME_NAMES = {
  dawn: { from: 300, to: 540 },
  noon: { from: 600, to: 900 },
  dusk: { from: 1020, to: 1200 },
  night: { from: 1260, to: 1440 },
};

/** Minutes shown as an hour, rounded to the shown minute. */
export function minutesToLabel(minutes) {
  const m = Math.round(minutes) % (60 * 24);
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/** Convert an in-game minute (0..1440) to a time-of-day key. */
export function minuteToTime(minutes) {
  let best = 'dawn';
  let bestScore = Infinity;
  for (const key of Object.keys(TIMES)) {
    const span = TIME_NAMES[key];
    const d = Math.min(Math.abs(minutes - span.from), Math.abs(minutes - span.to), 1440 - Math.abs(minutes - span.from));
    if (d < bestScore) {
      bestScore = d;
      best = key;
    }
  }
  return best;
}

export const SAVE_KEY = 'tideline.save.v1';