// Species definitions (the table lives in config.js), spawning by spot/time/band/bait, the fight
// behaviour per species (run speed, burst, stamina), and the procedural fish illustration used
// both for the shadow under the water and the catch card art. Everything here is pure functions
// over plain data; the only drawing helper is passed in (the context), which keeps testing easy.
import { SPECIES, SPOTS, WATER_Y } from './config.js';

const BAIT_BIAS = { worm: null, corn: null, minnow: 'mid', shrimp: 'deep' };

// ------------------------------------------------------------------- spawning

/** All species that can bite at a spot's depth band at this time of day. */
export function speciesFor(spotKey, bandName, timeKey) {
  const out = [];
  for (const key of Object.keys(SPECIES)) {
    const s = SPECIES[key];
    if (!s.times.includes(timeKey)) continue;
    if (!s.depths.includes(bandName)) continue;
    out.push(key);
  }
  return out;
}

/** The band (shallow/mid/deep) a cast landing at distance fraction `d` (0..1) reaches. */
export function bandForSpot(spotKey, distanceFraction) {
  const spot = SPOTS[spotKey];
  for (const band of spot.bands) {
    if (distanceFraction >= band.min && distanceFraction <= band.max) return band.name;
  }
  return spot.bands[spot.bands.length - 1].name;
}

/**
 * Pick which species bites this cast. The bait's bias band is weighted up; every species that fits
 * the spot/time/band contributes its rarity weight times the spot's species multiplier and the
 * bait bias. Returns a species key or null (no bite).
 */
export function chooseSpecies(spotKey, bandName, timeKey, meta, random) {
  const candidates = speciesFor(spotKey, bandName, timeKey);
  if (candidates.length === 0) return null;
  const bias = meta && meta.gear ? BAIT_BIAS[meta.gear.bait] ?? null : null;
  const spot = SPOTS[spotKey];
  const weights = [];
  let total = 0;
  for (const key of candidates) {
    let w = SPECIES[key].rarity * (spot?.species?.[key] ?? 1);
    if (bias && SPECIES[key].depths.includes(bias)) w *= 1.8;
    weights.push({ key, w });
    total += w;
  }
  let roll = random() * total;
  for (const entry of weights) {
    roll -= entry.w;
    if (roll <= 0) return entry.key;
  }
  return weights[weights.length - 1].key;
}

// ------------------------------------------------------------------- fight behaviour

/**
 * Create the fight fish for a hooked species: physical stats (metres from the dock, size, weight,
 * length), fight pattern state, and the number of metres it can pull per second. `random` feeds
 * the size roll so a deterministic seed makes a deterministic fish.
 */
export function createFightFish(state, speciesKey, random) {
  const s = SPECIES[speciesKey];
  const length = s.size[0] + random() * (s.size[1] - s.size[0]);
  const weight = s.weight[0] + random() * (s.weight[1] - s.weight[0]);
  const coins = Math.max(1, Math.round(s.coins[0] + random() * (s.coins[1] - s.coins[0])));
  const distance = 26 + random() * 34; // metres from the dock
  const depth = 0.5 + random() * 0.25;
  // Pose right away so the first frame after the hook is never a placeholder.
  const x = Math.min(1230, Math.max(250, 210 + (distance / 90) * 980));
  const y = WATER_Y + depth * 150;
  return {
    species: speciesKey,
    length,
    weight,
    coins,
    run: s.run * (1.15 - 0.15 * (length / 100)),
    burst: s.burst,
    stamina: s.stamina * (1 + length / 400),
    pattern: s.pattern,
    metres: distance,
    tired: 0,
    running: 0, // >0 while the fish is pulling
    runTimer: 0.5 + random() * 1.4, // countdown to the next run decision
    burstTimer: 0, // countdown inside a burst
    sprintLeft: 0, // metres of a run still to pull
    depth,
    x, // screen position, updated by the fight step
    y,
    dir: random() < 0.5 ? -1 : 1,
    angle: 0,
    tail: random() * 10,
    splashTimer: 0,
    jump: 0, // >0 for a leaping fish: it leaves the water
    currentPull: 0,
  };
}

/**
 * Advance one fixed step of the fight. Returns the metres per second the fish is pulling against
 * the reel; mutates the fish's timers. `rng` is the seeded random so the same seed means the same
 * fight. Pure maths — no state or drawing access.
 */
export function stepFight(fish, dt, rng = Math.random) {
  fish.runTimer -= dt;
  fish.splashTimer -= dt;
  if (fish.burstTimer > 0) fish.burstTimer -= dt;
  if (fish.jump > 0) fish.jump -= dt;
  if (fish.tired > 0) fish.tired -= dt;
  if (fish.running > 0) fish.running -= dt;

  const s = SPECIES[fish.species];
  let pull = 0;

  const beginRun = (duration, metres, cooldown) => {
    fish.running = duration;
    fish.burstTimer = Math.max(fish.burstTimer, duration);
    fish.sprintLeft = metres;
    fish.runTimer = cooldown;
  };

  switch (s.pattern) {
    case 'dart': {
      // Short, frequent bursts: hard to time but never sustained.
      if (fish.burstTimer <= 0 && fish.tired <= 0) {
        beginRun(0.35 + rng() * 0.5, fish.run * 1.6, 2.0 + rng() * 2.2);
        fish.burstTimer = fish.running;
      }
      if (fish.burstTimer > 0 && fish.sprintLeft > 0) {
        pull = fish.run * 1.3;
        fish.sprintLeft -= pull * dt;
      }
      break;
    }
    case 'runner': {
      // Long forceful runs, head down, then a rest.
      if (fish.runTimer <= 0 && fish.tired <= 0) {
        beginRun(1.8 + rng() * 1.4, fish.run * 2.6, 3.2 + rng() * 3.4);
      }
      if (fish.running > 0 && fish.sprintLeft > 0) {
        pull = fish.run;
        fish.sprintLeft -= pull * dt;
      }
      break;
    }
    case 'burst': {
      // Big single explosions of power, then a long calm.
      if (fish.burstTimer <= 0 && fish.tired <= 0) {
        beginRun(0.8 + rng() * 0.6, fish.run * 3.2, 4.4 + rng() * 3.8);
      }
      if (fish.burstTimer > 0 && fish.sprintLeft > 0) {
        pull = fish.run * 1.2;
        fish.sprintLeft -= pull * dt;
      }
      break;
    }
    case 'jumper': {
      // Trout: quick runs and it leaps clear of the water.
      if (fish.runTimer <= 0 && fish.tired <= 0) {
        beginRun(0.7 + rng() * 0.5, fish.run * 1.9, 1.4 + rng() * 1.4);
        fish.jump = 0.55 + rng() * 0.35;
        fish.splashTimer = 0.1;
      }
      if (fish.running > 0 && fish.sprintLeft > 0) {
        pull = fish.run;
        fish.sprintLeft -= pull * dt;
      }
      break;
    }
    case 'plod': {
      // Bottom feeders: slow constant pressure that drains the reel.
      if (fish.runTimer <= 0 && fish.tired <= 0) {
        beginRun(1.1 + rng() * 1.0, fish.run * 1.3, 1.2 + rng() * 1.2);
      }
      if (fish.running > 0 && fish.sprintLeft > 0) {
        pull = fish.run * 0.8;
        fish.sprintLeft -= pull * dt;
      }
      break;
    }
    case 'slither': {
      // Eels: weak but never stop.
      fish.running = Math.max(fish.running, 0.4);
      pull = fish.run * 0.55;
      fish.runTimer = Math.max(fish.runTimer, 0.2);
      break;
    }
    default:
      pull = fish.run * 0.6;
      break;
  }

  fish.currentPull = pull;
  return pull;
}

// ------------------------------------------------------------------- procedural fish art
// drawFish(ctx, x, y, scale, dir, speciesKey, opts) paints a fish facing +x (dir=1) or -x.
// opts: { body, belly, stripe } overrides the species palette; used for the shadow silhouette
// (a single dark shape) and for the catch-card illustration (coloured).

const FISH_COLOURS = {
  sunfish: { body: '#e7a13a', belly: '#f4d06f', stripe: '#c47a2a' },
  perch: { body: '#d98b2b', belly: '#f2dd9b', stripe: '#1f4b3a' },
  bass: { body: '#4e7d4a', belly: '#cfe3b0', stripe: '#2d4a2c' },
  pike: { body: '#5d8a5c', belly: '#dce9c8', stripe: '#243d2a' },
  catfish: { body: '#7d8a8f', belly: '#cfd8d5', stripe: '#4a555c' },
  carp: { body: '#a5733a', belly: '#f0dcae', stripe: '#c8a25f' },
  trout: { body: '#5f9ec2', belly: '#f2d9c0', stripe: '#d95f6e' },
  eel: { body: '#4a5d5f', belly: '#a8b8b2', stripe: '#2e3c40' },
};

export function fishColours(speciesKey) {
  return FISH_COLOURS[speciesKey] ?? FISH_COLOURS.bass;
}

/** The display name for a species key (the game's text is all English). */
export function speciesName(key) {
  return SPECIES[key]?.name ?? key;
}

/**
 * The underwater silhouette of a fish: a single dark, slightly blurred shape. Used for the big
 * shadow that drifts near the bait.
 */
export function drawFishSilhouette(ctx, x, y, scale, dir) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.fillStyle = 'rgba(4, 14, 18, 0.55)';
  ctx.beginPath();
  ctx.moveTo(-scale * 1.0, 0);
  ctx.lineTo(-scale * 1.7, -scale * 0.42);
  ctx.lineTo(-scale * 1.5, 0);
  ctx.lineTo(-scale * 1.7, scale * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, scale * 0.85, scale * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Paint a fish at (x, y) centred, scaled so the body spans `scale` pixels, facing along `dir`
 * (1 = right). The palette colours apply with a belly and stripes.
 */
export function drawFish(ctx, x, y, scale, dir, speciesKey, opts = {}) {
  const palette = FISH_COLOURS[speciesKey] ?? FISH_COLOURS.bass;
  const bodyColour = opts.body ?? palette.body;
  const bellyColour = opts.belly ?? palette.belly;
  const lineColour = opts.stripe ?? palette.stripe;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);

  // Tail: a swept triangle behind the body.
  ctx.fillStyle = bodyColour;
  ctx.beginPath();
  ctx.moveTo(-scale * 0.34, 0);
  ctx.lineTo(-scale * 0.66, -scale * 0.3);
  ctx.lineTo(-scale * 0.66, scale * 0.3);
  ctx.closePath();
  ctx.fill();

  // Body: an ellipse-ish lens.
  ctx.beginPath();
  ctx.ellipse(0, 0, scale * 0.38, scale * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly: lighter crescent on the lower half.
  ctx.fillStyle = bellyColour;
  ctx.beginPath();
  ctx.ellipse(0, scale * 0.06, scale * 0.3, scale * 0.13, 0, 0, Math.PI);
  ctx.fill();

  // Back stripe.
  ctx.strokeStyle = lineColour;
  ctx.lineWidth = Math.max(1, scale * 0.04);
  ctx.beginPath();
  ctx.moveTo(-scale * 0.22, -scale * 0.11);
  ctx.quadraticCurveTo(0, -scale * 0.15, scale * 0.24, -scale * 0.1);
  ctx.stroke();

  // Eye.
  ctx.fillStyle = '#141a20';
  ctx.beginPath();
  ctx.arc(scale * 0.2, -scale * 0.04, Math.max(1, scale * 0.035), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}