// Reel: the fight. Tension rises while the left button is held and falls when released; too much
// tension for too long snaps the line, too slack for too long lets the fish shake off. The fish
// runs (tension spikes, the line screams), tires, and reeling brings it in. A stamina bar shows
// how much fight is left.
import { REEL, RODS, WATER_Y } from './config.js';
import { stepFight } from './fish.js';
import { snapThreshold, screamThreshold } from './tackle.js';

/** How fast the tension bar climbs while reeling, per rod. */
export function rodFeel(meta) {
  return RODS[meta.gear.rod].feel;
}

/**
 * One fixed step of the fight. `held` is whether the reel button is down. Mutates state.fight:
 * tension, metres, stamina, the snap/slack timers; fires the landed/snapped/shook-off callbacks
 * through state (already bound). Returns nothing.
 */
export function fightStep(state, dt, held) {
  const fight = state.fight;
  if (!fight) return;
  const snap = snapThreshold(state.meta);

  // The fish pulls against the line (metres per second from its pattern: 0 while calm).
  const pull = stepFight(fight, dt, state.rng);

  // A running fish spools line OUT (metres grow) — this is what makes the reel scream.
  fight.metres = Math.min(90, fight.metres + pull * REEL.lineSpool * dt);

  // Tension: reeling adds (scaled by the rod's feel); the fish's pull spikes it; releasing drops it.
  if (held) {
    fight.tension = Math.min(1, fight.tension + REEL.tensionRise * rodFeel(state.meta) * dt);
    // Reeling brings the fish in when it isn't pulling hard enough to hold its ground.
    const gain = Math.max(0, REEL.reelIn - pull * REEL.lineSpool);
    fight.metres = Math.max(0, fight.metres - gain * dt);
  } else {
    fight.tension = Math.max(0, fight.tension - REEL.tensionFall * dt);
  }
  // A running fish spikes the tension: this is the line scream the player hears and sees.
  if (pull > 0) {
    fight.tension = Math.min(1, fight.tension + REEL.runTension * pull * dt);
  }

  // Stamina: runs drain it. The first time it empties, the fish is spent: it can no longer run
  // (stepFight gates its runs on `tired`), and you can reel it in. After the cooldown it catches
  // its breath; once partly recovered it rejoins the fight.
  if (pull > 0) {
    fight.stamina = Math.max(0, fight.stamina - REEL.tireRate * pull * dt);
  }
  if (fight.stamina <= 0 && !fight.exhausted) {
    fight.exhausted = true;
    fight.tired = Math.max(fight.tired, REEL.tiredCooldown);
  } else if (fight.exhausted) {
    if (fight.tired <= 0) {
      fight.stamina = Math.min(fight.maxStamina, fight.stamina + REEL.tireRecover * dt);
      if (fight.stamina >= fight.maxStamina * 0.4) fight.exhausted = false;
    }
  } else if (fight.tired <= 0 && pull === 0) {
    fight.stamina = Math.min(fight.maxStamina, fight.stamina + REEL.tireRecover * dt * 0.5);
  }

  // The fight's pose advances for the renderer.
  fight.tail += dt * 7;
  fight.depth = 0.5 + 0.2 * Math.sin(fight.tail * 0.7);
  fight.x = metresToX(fight.metres);
  fight.y = WATER_Y + fight.depth * 150;

  // Landing: when the fish is alongside the dock and spent (stamina empty or nearly), the net goes
  // in. A lively fish at the dock just runs back out, so the fight must wind it down first.
  if (fight.metres <= 6 && (fight.exhausted || fight.stamina <= 0.12 * fight.maxStamina)) {
    fight.closeTimer = (fight.closeTimer ?? 0) + dt;
    if (fight.closeTimer >= 1.0) {
      state.landed(fight);
      return;
    }
  } else {
    fight.closeTimer = 0;
  }

  // Snap: sustained red tension.
  if (fight.tension >= snap) {
    fight.snapHold = (fight.snapHold ?? 0) + dt;
    if (fight.snapHold >= REEL.snapHold) {
      state.snapped();
      return;
    }
  } else {
    fight.snapHold = 0;
  }

  // Slack: sustained near-zero tension well offshore lets an active fish shake off (a spent one
  // is too tired to pull free).
  if (fight.tension <= 0.05 && fight.metres > 9 && !fight.exhausted) {
    fight.slackHold = (fight.slackHold ?? 0) + dt;
    if (fight.slackHold >= REEL.slackHold) {
      state.shookOff();
      return;
    }
  } else {
    fight.slackHold = 0;
  }

  // A fish visibly surging churns a splash now and then.
  if (fight.splashTimer <= 0 && pull > 0.45 && fight.jump <= 0) {
    fight.splashTimer = 0.3;
    state.splash.push({ x: fight.x + 24, y: WATER_Y, t: 0, life: 0.5, r: 4, speed: 80 });
  }
}

/** Metres-to-screen-x for the fight fish: the dock sits near the cast origin's x. */
export function metresToX(metres) {
  // 90 m of line maps onto the water's width from the dock; keep the fish on screen.
  return Math.min(1230, Math.max(250, 210 + (metres / 90) * 980));
}

/** True while the fight's tension is in the line-scream zone. */
export function isScreaming(state) {
  return Boolean(state.fight) && state.fight.tension >= screamThreshold(state.meta);
}