// Deterministic screenshot scenes. Each shot seeds a deterministic world (same seed -> same
// frame), advances the simulation a fixed number of steps so the scene is mid-action rather than
// at t=0, and returns nothing; the composed frame is drawn by the renderer with no user input.
// `stageShot(game, name)` is called once from main.js before the loop starts.
import { STEP, WATER_Y } from './config.js';
import { SCREEN } from './state.js';

/**
 * Build one of the four screenshot scenes into `game` (the handle createState returns). The
 * caller starts the loop afterwards; the frame below is what a capture sees instantly.
 */
export function stageShot(game, name) {
  const state = game.state;
  if (name === 'cover') stageCover(game);
  else if (name === 'fight') stageFight(game);
  else if (name === 'catch') stageCatch(game);
  else if (name === 'journal') stageJournal(game);
  void state;
}

/** Run the real fixed step a fixed number of times (a fraction of a second, usually). */
function settle(game, seconds, held = false) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) game.step(STEP, held);
}

function stageCover(game) {
  const state = game.state;
  // Dawn at the Reed Bank; the rod is cast (soak), ripples ring the bobber, a big shadow nears.
  state.screen = SCREEN.PLAY;
  state.day.minute = 420; // 07:00 dawn
  state.day.casts = 2;
  state.bobber.x = 760;
  state.bobber.y = WATER_Y;
  state.bobber.sink = 0;
  state.bobber.ripple = 0.6;
  state.bobber.alert = 0;
  state.phase = 'soak';
  state.bite.band = 'mid';
  state.bite.waitSeconds = 999; // no bite interrupts the cover
  state.bite.waited = 0;
  state.ripples.push({ x: state.bobber.x, y: WATER_Y, r: 60, speed: 0, life: 999 });
  state.splash.push({ x: state.bobber.x, y: WATER_Y, t: 2, life: 0.4, r: 3, speed: 90 });
  // The big approaching shadow.
  state.fishShadow = { x: state.bobber.x - 210, depth: 0.3, size: 1.8, t: 0 };

  // HUD: coins and gear visible.
  state.meta.coins = 84;
  state.meta.discovered = ['perch', 'sunfish', 'bass'];
  state.bait.left = 7;
  settle(game, 0.6);
  state.shotFrozen = true;
}

function stageFight(game) {
  const state = game.state;
  // A hooked largemouth bass: line taut, rod bent hard, tension in the red, splash rings, the
  // fish visible just under the surface.
  state.screen = SCREEN.PLAY;
  state.day.minute = 720; // noon
  state.day.casts = 3;
  state.bobber.x = 820;
  state.bobber.y = WATER_Y;
  state.bobber.alert = 0;
  const length = 44 + state.rng() * 8;
  state.fight = {
    species: 'bass',
    length,
    weight: 2.0 + state.rng() * 1.6,
    coins: 14 + Math.floor(state.rng() * 4),
    run: 0.52,
    burst: 0.85,
    stamina: 2.0,
    maxStamina: 2.0,
    pattern: 'burst',
    metres: 52 + state.rng() * 12,
    tired: 0,
    running: 0.6,
    runTimer: 3,
    burstTimer: 0.8,
    sprintLeft: 2.4,
    depth: 0.5,
    x: 0,
    y: 0,
    dir: 1,
    tail: 6,
    splashTimer: 0,
    jump: 0,
    tension: 0.93,
    snapHold: 0,
    slackHold: 0,
    currentPull: 0.8,
  };
  state.phase = 'fight';
  for (let i = 0; i < 4; i += 1) {
    state.ripples.push({ x: 640 + i * 60, y: WATER_Y, r: 10 + i * 8, speed: 70, life: 1.2 });
  }
  state.splash.push({ x: 700, y: WATER_Y, t: 0, life: 0.45, r: 5, speed: 110 });
  state.splash.push({ x: 720, y: WATER_Y, t: 0.2, life: 0.4, r: 4, speed: 100 });
  // No settle here: the fight is frozen mid-action, so the real step never snaps the line.
  state.fight.x = 210 + (state.fight.metres / 90) * 980;
  state.fight.y = WATER_Y + state.fight.depth * 200;
  state.shotFrozen = true;
}

function stageCatch(game) {
  const state = game.state;
  // A caught carp with the card open: species, length, weight, coins, "NEW".
  state.screen = SCREEN.PLAY;
  state.day.minute = 960; // dusk
  state.day.casts = 5;
  state.day.catches = 1;
  state.day.bites = 2;
  state.day.misses = 1;
  state.bobber.x = 900;
  state.bobber.y = WATER_Y;
  const length = 62 + state.rng() * 18;
  const weight = 7 + state.rng() * 6;
  const coins = 20 + Math.floor(state.rng() * 8);
  state.card = {
    fish: {
      species: 'carp',
      length,
      weight,
      coins,
      run: 0.26,
      burst: 0.3,
      stamina: 4.4,
      maxStamina: 4.4,
      pattern: 'plod',
      metres: 3,
      tired: 2,
      running: 0,
      runTimer: 10,
      burstTimer: 0,
      sprintLeft: 0,
      depth: 0.8,
      x: 420,
      y: 0,
      dir: -1,
      tail: 2,
      splashTimer: 0,
      jump: 0,
      tension: 0.3,
      snapHold: 0,
      slackHold: 0,
      currentPull: 0,
    },
    species: 'carp',
    newSpecies: true,
    t: 0,
  };
  state.phase = 'landed';
  state.fight = null;
  state.day.speciesCount.carp = 1;
  state.day.biggest = { species: 'carp', length };
  state.day.coinsEarned = coins;
  state.meta.coins = 96;
  state.meta.discovered = ['perch', 'bass'];
  settle(game, 0.2);
  state.shotFrozen = true;
}

function stageJournal(game) {
  const state = game.state;
  // A full day's ledger: casts, bites, catches, misses, species counts, biggest, day total.
  state.screen = SCREEN.JOURNAL;
  state.day.minute = 900;
  state.day.casts = 12;
  state.day.bites = 9;
  state.day.catches = 6;
  state.day.misses = 3;
  state.day.snaps = 1;
  state.day.speciesCount = { perch: 2, bass: 1, carp: 1, trout: 1, sunfish: 1 };
  state.day.keepnet = [
    { species: 'perch', length: 27, weight: 0.9, coins: 7 },
    { species: 'sunfish', length: 20, weight: 0.4, coins: 5 },
    { species: 'bass', length: 49, weight: 3.1, coins: 16 },
    { species: 'carp', length: 67, weight: 9.4, coins: 24 },
    { species: 'perch', length: 31, weight: 1.1, coins: 9 },
    { species: 'trout', length: 46, weight: 1.9, coins: 19 },
  ];
  state.day.biggest = { species: 'carp', length: 67 };
  state.day.coinsEarned = 80;
  state.meta.coins = 140;
  state.meta.discovered = ['perch', 'sunfish', 'bass', 'carp', 'trout'];
  state.phase = 'idle';
  settle(game, 0.1);
  state.shotFrozen = true;
}