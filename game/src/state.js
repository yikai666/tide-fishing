// The game state object and its transitions. One state holds the persistent meta (coins, gear,
// discovered species) and the live day (time, spot, casts, the bobber, the fight, the HUD feeds).
// The mechanic modules (cast, bite, reel) do the per-phase maths; this file owns what happens when.
import { CAST, DAY, HOOKS, SAVE_KEY, SPOTS } from './config.js';
import { createFightFish } from './fish.js';
import { chargeStep, fireCast, flightStep } from './cast.js';
import { biteStep } from './bite.js';
import { fightStep } from './reel.js';

export const PHASE = {
  IDLE: 'idle',
  CHARGE: 'charge',
  FLIGHT: 'flight',
  SOAK: 'soak',
  BITE: 'bite',
  FIGHT: 'fight',
  LANDED: 'landed',
  MISSED: 'missed',
  SNAPPED: 'snapped',
};

export const SCREEN = {
  PLAY: 'play',
  SHOP: 'shop',
  JOURNAL: 'journal',
};

const TOAST_TIME = 1.8;

// --------------------------------------------------------------------------- save / load

function defaultMeta() {
  return {
    coins: 60,
    gear: { rod: 'starter', line: 'twine', hook: 'rusty', bait: 'worm' },
    discovered: [],
    unlocked: ['reed'],
    totalCatches: 0,
    days: 0,
  };
}

function loadSave() {
  const meta = defaultMeta();
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (typeof saved.coins === 'number') meta.coins = saved.coins;
      if (saved.gear) meta.gear = { ...meta.gear, ...saved.gear };
      if (Array.isArray(saved.discovered)) meta.discovered = saved.discovered;
      if (Array.isArray(saved.unlocked)) meta.unlocked = saved.unlocked;
      if (typeof saved.totalCatches === 'number') meta.totalCatches = saved.totalCatches;
      if (typeof saved.days === 'number') meta.days = saved.days;
    }
  } catch {
    // Fresh start when storage is blocked or the save is unreadable.
  }
  return meta;
}

function persistSave(meta) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(meta));
  } catch {
    // Storage can be off (private windows): progress then lasts this visit only.
  }
}

// --------------------------------------------------------------------------- day helpers

function newDay(number) {
  return {
    number,
    minute: 360,
    spot: 'reed',
    casts: 0,
    bites: 0,
    catches: 0,
    misses: 0,
    snaps: 0,
    coinsEarned: 0,
    speciesCount: {},
    biggest: null, // { species, length }
  };
}

function fillBait(state) {
  state.bait.left = state.bait.max;
}

// --------------------------------------------------------------------------- the state

export function createState(random, options = {}) {
  const meta = options.fresh ? defaultMeta() : loadSave();
  const day = newDay(meta.days + 1);
  const state = {
    meta,
    day,
    phase: PHASE.IDLE,
    screen: SCREEN.PLAY,
    prevScreen: null, // where the shop returned from (journal or play)
    forcedJournal: false,
    charge: { power: 0 },
    flight: { t: 0, from: { x: 0, y: 0 }, to: { x: 0, y: 0 } },
    bobber: { x: 0, y: 0, sink: 0, ripple: 0, alert: 0, dip: 0 },
    bite: { waitSeconds: 0, waited: 0, timer: 0, kind: null, spotted: false, band: 'shallow' },
    fight: null,
    card: null, // shown after a catch: { fish, species, newSpecies }
    toast: null, // { text, t }
    msg: null, // transient status over the water, e.g. "Missed!"
    msgT: 0,
    splash: [],
    ripples: [],
    ambient: { fish: [], timer: 0 },
    bait: { left: 10, max: 10 },
    keepnet: [], // this day's catches: { species, length, weight, coins }
    fishShadow: null, // big shadow approaching while soaking (cover mood)
    rng: random,
    onSfx: null, // the loop plugs the audio sink in here
  };

  /** Play a named sound through whatever sink the loop attached. */
  function sfx(name) {
    if (state.onSfx) state.onSfx(name);
  }
  state.sfx = sfx;

  // ------------------------------------------------------------------- stats & flow

  function toast(text) {
    state.toast = { text, t: TOAST_TIME };
  }

  function msg(text, seconds) {
    state.msg = text;
    state.msgT = seconds;
  }

  /** Take a charge click: begin charging anywhere idle/missed/snapped; hook in a bite; dismiss a catch. */
  function startCharge() {
    if (state.screen !== SCREEN.PLAY) return;
    if (state.phase === PHASE.IDLE || state.phase === PHASE.MISSED || state.phase === PHASE.SNAPPED) {
      if (state.bait.left <= 0) {
        toast('Out of bait — press R to restock');
        return;
      }
      state.phase = PHASE.CHARGE;
      state.charge.power = 0;
      state.fishShadow = null;
      state.msg = null;
      state.msgT = 0;
    } else if (state.phase === PHASE.BITE) {
      tryHook();
    } else if (state.phase === PHASE.LANDED) {
      dismissCard();
    }
  }

  function dismissCard() {
    if (state.card) {
      state.card = null;
      state.phase = PHASE.IDLE;
      maybeEndDay();
    }
  }

  function releaseCharge() {
    if (state.phase === PHASE.CHARGE) {
      state.bait.left -= 1;
      sfx('cast');
      fireCast(state);
    }
  }

  function tryHook() {
    if (state.phase !== PHASE.BITE) return;
    const hook = HOOKS[state.meta.gear.hook];
    if (state.rng() <= hook.grip) {
      const fish = createFightFish(state, state.bite.kind, state.rng);
      fish.maxStamina = fish.stamina;
      fish.tension = 0;
      fish.snapHold = 0;
      fish.slackHold = 0;
      fish.wasScreaming = false;
      state.fight = fish;
      state.phase = PHASE.FIGHT;
      state.day.bites += 1;
      state.bite.spotted = false;
      state.bobber.alert = 0;
      sfx('hook');
    } else {
      state.day.misses += 1;
      state.phase = PHASE.MISSED;
      state.bite.kind = null;
      state.bite.spotted = false;
      state.bobber.alert = 0;
      msg('The hook slipped', 1.6);
      sfx('miss');
    }
  }

  function cancelCast() {
    if (state.phase === PHASE.SOAK || state.phase === PHASE.FLIGHT) {
      state.day.casts += 1;
      state.day.misses += 1;
      state.phase = PHASE.IDLE;
      state.bobber.alert = 0;
      state.fishShadow = null;
      toast('Reeled in — nothing yet');
    }
  }

  function maybeEndDay() {
    if (state.day.casts >= DAY.castsPerDay) {
      state.forcedJournal = true;
      state.screen = SCREEN.JOURNAL;
    }
  }

  function openShop() {
    if (state.screen === SCREEN.PLAY && state.phase === PHASE.LANDED) dismissCard();
    if (state.screen === SCREEN.PLAY && state.phase !== PHASE.FIGHT && state.phase !== PHASE.CHARGE) {
      state.prevScreen = SCREEN.PLAY;
      state.screen = SCREEN.SHOP;
    } else if (state.screen === SCREEN.SHOP) {
      state.screen = state.prevScreen === SCREEN.JOURNAL ? SCREEN.JOURNAL : SCREEN.PLAY;
      state.prevScreen = null;
    } else if (state.screen === SCREEN.JOURNAL) {
      state.prevScreen = SCREEN.JOURNAL;
      state.screen = SCREEN.SHOP;
    }
  }

  function openJournal() {
    if (state.screen === SCREEN.PLAY && state.phase === PHASE.LANDED) dismissCard();
    if (state.screen === SCREEN.PLAY && state.phase !== PHASE.FIGHT && state.phase !== PHASE.CHARGE) {
      state.screen = SCREEN.JOURNAL;
    } else if (state.screen === SCREEN.JOURNAL) {
      state.screen = SCREEN.PLAY;
    }
  }

  function nextDay() {
    state.meta.days += 1;
    state.day = newDay(state.meta.days + 1);
    fillBait(state);
    state.keepnet = [];
    state.forcedJournal = false;
    state.screen = SCREEN.PLAY;
    state.phase = PHASE.IDLE;
    state.card = null;
    state.fight = null;
    state.fishShadow = null;
    persistSave(state.meta);
  }

  function setSpot(key) {
    if (!SPOTS[key] || state.screen !== SCREEN.PLAY) return;
    const spot = SPOTS[key];
    if (!state.meta.unlocked.includes(key)) {
      if (state.meta.coins >= spot.unlockCost) {
        state.meta.coins -= spot.unlockCost;
        state.meta.unlocked.push(key);
        toast(`${spot.name} unlocked`);
        sfx('coin');
        persistSave(state.meta);
      } else {
        toast(`Need ${spot.unlockCost} coins to open ${spot.name}`);
        return;
      }
    }
    if (state.phase === PHASE.SOAK || state.phase === PHASE.FLIGHT) cancelCast();
    state.day.spot = key;
    state.msg = null;
    state.msgT = 0;
  }

  function buyRestock() {
    if (state.meta.coins < CAST.restockCost) {
      toast('Not enough coins');
      return false;
    }
    state.meta.coins -= CAST.restockCost;
    state.bait.left = state.bait.max;
    toast('Bait pouch restocked');
    persistSave(state.meta);
    return true;
  }

  // ------------------------------------------------------------------- the fixed step

  function step(dt, held) {
    // Ambient: drifting fish shadows under the surface.
    state.ambient.timer -= dt;
    if (state.ambient.timer <= 0) {
      state.ambient.timer = 5 + state.rng() * 9;
      state.ambient.fish.push({
        x: state.rng() < 0.5 ? -80 : 1360,
        depth: 0.15 + state.rng() * 0.4,
        size: 0.6 + state.rng() * 0.8,
        speed: (18 + state.rng() * 24) * (state.rng() < 0.5 ? 1 : -1),
        t: state.rng() * 10,
        gone: false,
      });
    }
    for (let i = state.ambient.fish.length - 1; i >= 0; i -= 1) {
      const f = state.ambient.fish[i];
      f.x += f.speed * dt;
      f.t += dt;
      if (f.x < -140 || f.x > 1420) state.ambient.fish.splice(i, 1);
    }

    // The big pre-bite shadow drifts toward the bobber.
    if (state.fishShadow) {
      state.fishShadow.x += (state.bobber.x - state.fishShadow.x) * dt * 0.8;
      state.fishShadow.t += dt;
      if (state.phase !== PHASE.SOAK && state.phase !== PHASE.BITE) state.fishShadow = null;
    }

    // Toast and transient messages tick down.
    if (state.toast) {
      state.toast.t -= dt;
      if (state.toast.t <= 0) state.toast = null;
    }
    if (state.msgT > 0) {
      state.msgT -= dt;
      if (state.msgT <= 0) {
        state.msg = null;
        state.msgT = 0;
      }
    }

    // In a frozen shot scene the gameplay is mid-action and stays there: keep the ambient drift
    // and the transient messages ticking, but freeze the clock, the phases and the meters.
    if (state.shotFrozen) return;

    // The day's quota is spent: the journal comes up once the last cast has resolved
    // (idle, a missed bite, or a snapped line), and again if it is closed early.
    if (
      state.screen === SCREEN.PLAY &&
      state.day.casts >= DAY.castsPerDay &&
      (state.phase === PHASE.IDLE || state.phase === PHASE.MISSED || state.phase === PHASE.SNAPPED)
    ) {
      state.forcedJournal = true;
      state.screen = SCREEN.JOURNAL;
      return;
    }

    // The in-game clock: minutesPerStep in-game minutes per real second while on the water.
    if (state.screen === SCREEN.PLAY) {
      state.day.minute += DAY.minutesPerStep * dt;
      if (state.day.minute >= DAY.endMinute) {
        state.day.minute = DAY.endMinute;
        if (state.phase !== PHASE.FIGHT && state.screen !== SCREEN.JOURNAL) {
          state.forcedJournal = true;
          state.screen = SCREEN.JOURNAL;
          return;
        }
      }
    }

    // Ripples decay.
    for (let i = state.ripples.length - 1; i >= 0; i -= 1) {
      const r = state.ripples[i];
      r.life -= dt;
      r.r += dt * r.speed;
      if (r.life <= 0) state.ripples.splice(i, 1);
    }
    for (let i = state.splash.length - 1; i >= 0; i -= 1) {
      const s = state.splash[i];
      s.life -= dt;
      if (s.life <= 0) state.splash.splice(i, 1);
    }
    if (state.bobber.alert > 0) state.bobber.alert -= dt;
    if (state.bobber.dip > 0) state.bobber.dip = Math.max(0, state.bobber.dip - dt * 2);

    // Gameplay pauses behind the shop and the journal: no phase advances, no bite timers run.
    if (state.screen !== SCREEN.PLAY) return;

    switch (state.phase) {
      case PHASE.CHARGE:
        chargeStep(state, dt, held);
        break;
      case PHASE.FLIGHT:
        flightStep(state, dt);
        break;
      case PHASE.SOAK:
      case PHASE.BITE:
        biteStep(state, dt);
        break;
      case PHASE.FIGHT:
        fightStep(state, dt, held);
        break;
      default:
        break;
    }
  }

  // The fight results hook back in here (reel.js calls these through the state object).
  state.landed = function landed(fight) {
    const fish = fight;
    state.day.catches += 1;
    state.meta.totalCatches += 1;
    state.day.coinsEarned += fish.coins;
    state.meta.coins += fish.coins;
    state.keepnet.push({ species: fish.species, length: fish.length, weight: fish.weight, coins: fish.coins });
    state.day.speciesCount[fish.species] = (state.day.speciesCount[fish.species] ?? 0) + 1;
    if (!state.day.biggest || fish.length > state.day.biggest.length) {
      state.day.biggest = { species: fish.species, length: fish.length };
    }
    const isNew = !state.meta.discovered.includes(fish.species);
    if (isNew) state.meta.discovered.push(fish.species);
    state.card = { fish, species: fish.species, newSpecies: isNew, t: performance.now() / 1000 };
    state.phase = PHASE.LANDED;
    state.fight = null;
    sfx('catch');
    persistSave(state.meta);
  };

  state.snapped = function snapped() {
    state.day.snaps += 1;
    state.day.misses += 1;
    state.phase = PHASE.SNAPPED;
    state.fight = null;
    msg('Line snapped!', 1.8);
    sfx('snap');
  };

  state.shookOff = function shookOff() {
    state.day.misses += 1;
    state.phase = PHASE.MISSED;
    state.fight = null;
    msg('It shook loose', 1.8);
    sfx('miss');
  };

  // One in-game minute as shown on the clock (config has the spans).
  // ------------------------------------------------------------------- the public handle
  return {
    state,
    startCharge,
    releaseCharge,
    tryHook,
    cancelCast,
    dismissCard,
    openShop,
    openJournal,
    nextDay,
    setSpot,
    buyRestock,
    step,
    fillBait,
    persistSave,
    toast,
    sfx,
  };
}