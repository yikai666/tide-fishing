// The cast: hold to charge a power arc over the angler's head, release to throw. The bobber flies
// on a visible parabola, lands on the water, sends out expanding ripple rings, and the phase moves
// to SOAK. Distance depends on the charged power times the rod's cast power; the depth band the
// line reaches is the everyday input to bite.js.
import { ANGLER_X, BAITS, BITE, CAST, WATER_Y } from './config.js';
import { bandForSpot } from './fish.js';
import { castPower } from './tackle.js';

/** The rod hand the cast starts from: ahead of the angler, at the rod's grip. */
export function castOrigin(state) {
  return { x: ANGLER_X + 40, y: 240 };
}

/** The power arc drawn over the angler's head while charging: centre and radius. */
export function powerArcGeometry(state) {
  return { x: ANGLER_X + 64, y: 246, r: 18 + state.charge.power * 64 };
}

/** Advance the charge phase: power grows while held, capped at 1. Release is driven by input. */
export function chargeStep(state, dt, held) {
  if (held) {
    state.charge.power = Math.min(1, state.charge.power + dt / CAST.chargeTime);
  }
}

/**
 * Fire the cast: set the flight path from the rod tip to the landing point. Distance is power x
 * rod castPower; the landing x drifts a little so the frame varies while the seed stays fixed.
 */
export function fireCast(state) {
  const power = Math.max(CAST.minPower, state.charge.power);
  const reach = CAST.maxDistance * power * castPower(state.meta);
  const from = castOrigin(state);
  const wobble = (state.rng() - 0.5) * 60;
  // The dock's planks end at x=470; the bobber must always land clear of them on the water.
  const to = {
    x: Math.min(1180, Math.max(520, from.x + reach + wobble)),
    y: WATER_Y,
  };
  state.flight = { t: 0, from, to };
  state.phase = 'flight';
}

/** Advance the flight: the bobber follows a parabola from rod tip to water. */
export function flightStep(state, dt) {
  const f = state.flight;
  f.t += dt / CAST.bobberLand;
  const t = Math.min(1, f.t);
  const x = f.from.x + (f.to.x - f.from.x) * t;
  // Parabola: rises and falls once; the vertical is eased so the landing is soft.
  const arc = Math.sin(Math.PI * t) * CAST.arcHeight;
  const y = f.from.y + (f.to.y - f.from.y) * t - arc;
  state.bobber.x = x;
  state.bobber.y = Math.max(y, 120); // never above the sky line
  if (t >= 1) landCast(state);
}

/** The bobber touches down: ripples, the soak phase, and the bite timer begins. */
export function landCast(state) {
  const bobber = state.bobber;
  bobber.x = state.flight.to.x;
  bobber.y = WATER_Y;
  bobber.sink = 0;
  bobber.alert = 0;
  bobber.ripple = 1;
  state.day.casts += 1;
  state.phase = 'soak';
  state.bite.kind = null;
  state.bite.spotted = false;
  // The depth band this distance reaches decides the species table for the bite.
  const distanceFraction = Math.min(1, Math.max(0, (bobber.x - 520) / 660));
  state.bite.band = bandForSpot(state.day.spot, distanceFraction);
  state.bite.waitSeconds = biteWait(state);
  state.bite.waited = 0;
  state.splash.push({ x: bobber.x, y: WATER_Y, t: 0, life: 0.7, r: 2, speed: 90 });
  if (state.sfx) state.sfx('plop');
}

/**
 * Seconds until this cast's bite, from the bait speed, the spot and the time of day: base 3..26 s,
 * bait speeds 1.0 (worm) to 1.9 (shrimp) shorten it, the spot's feeding rate nudges it, and
 * dusk/night fish come a little sooner.
 */
export function biteWait(state) {
  const speed = castBiteSpeed(state.meta);
  const base = BITE.minSeconds + state.rng() * (BITE.maxSeconds - BITE.minSeconds);
  return (base / speed) * spotBiteFactor(state.day.spot) * timeBiteFactor(state);
}

/** The bait's bite-speed multiplier (worm 1.0 .. shrimp 1.9, from config). */
export function castBiteSpeed(meta) {
  return BAITS[meta.gear.bait]?.biteSpeed ?? 1.0;
}

/** Feeding rate per spot: the weed-choked Reed Bank bites quickest, the deep Channel slowest. */
function spotBiteFactor(spotKey) {
  return { reed: 0.85, pier: 1.0, channel: 1.2 }[spotKey] ?? 1.0;
}

/** Dusk and night fish hungrier: bites come a little sooner. */
function timeBiteFactor(state) {
  const m = state.day.minute;
  if (m >= 1020) return 0.8; // dusk + night
  if (m >= 600 && m < 900) return 1.0; // noon
  return 0.95; // dawn
}