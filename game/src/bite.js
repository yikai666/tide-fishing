// Bite: after the cast lands the soak phase waits out `bite.waitSeconds` (bait speed, spot, time
// of day). When the wait ends the bobber dips, a ripple burst plays, the rod tip bends, a "!"
// appears over the float and a window of hook.window seconds opens. Clicking inside the window
// sets the hook (see state.tryHook); missing the window is a missed bite.
import { BITE, WATER_Y } from './config.js';
import { chooseSpecies } from './fish.js';
import { biteWindow } from './tackle.js';

/** The current time-of-day key for the state's in-game minute. */
export function timeOfDay(state) {
  const m = state.day.minute;
  if (m < 540) return 'dawn';
  if (m < 900) return 'noon';
  if (m < 1200) return 'dusk';
  return 'night';
}

/**
 * Advance the soak or bite phase by one fixed step. In soak we wait out the timer; a fish shadow
 * drifts in near the end as a visual promise. In bite the clock ticks down and the window closes.
 */
export function biteStep(state, dt) {
  if (state.phase === 'soak') {
    state.bite.waited += dt;
    // A fish shadow drifts in as the wait nears its end.
    if (state.bite.waited >= state.bite.waitSeconds - 1.4 && !state.fishShadow) {
      state.fishShadow = { x: state.bobber.x + 40, size: 1.1, t: 0 };
    }
    if (state.bite.waited >= state.bite.waitSeconds) {
      beginBite(state);
    }
  } else if (state.phase === 'bite') {
    state.bite.timer -= dt;
    if (state.bite.timer <= 0) {
      missBite(state);
    }
  }
}

/** Open the bite window: pick the species, dip the bobber, ring the ripples. */
function beginBite(state) {
  const speciesKey = chooseSpecies(state.day.spot, state.bite.band, timeOfDay(state), state.meta, state.rng);
  if (speciesKey === null) {
    // No species at this spot/time/band: the cast stays quiet a while longer.
    state.phase = 'soak';
    state.bite.waited = 0;
    state.bite.waitSeconds = 90 + state.rng() * 180;
    return;
  }
  state.bite.kind = speciesKey;
  state.bite.spotted = true;
  state.bite.timer = biteWindow(state.meta);
  state.phase = 'bite';
  state.bobber.alert = biteWindow(state.meta); // the "!" hanging time
  state.bobber.dip = 1;
  // A short sound marks the bite.
  if (state.sfx) state.sfx('bite');
  // The ripple burst: several rings pushed out from the bobber.
  for (let i = 0; i < BITE.ripples; i += 1) {
    state.ripples.push({ x: state.bobber.x, y: WATER_Y, r: 5, speed: 55 + i * 8, life: 0.9 + i * 0.12 });
  }
  state.splash.push({ x: state.bobber.x, y: WATER_Y, t: 0, life: 0.5, r: 3, speed: 130 });
}

/** The window closed without a hook: a missed bite. */
function missBite(state) {
  state.phase = 'missed';
  state.bite.kind = null;
  state.bite.spotted = false;
  state.bobber.alert = 0;
  state.bobber.dip = 0;
  state.fishShadow = null;
  state.msg = 'Too slow — it got away';
  state.msgT = 1.6;
  if (state.sfx) state.sfx('miss');
}