// Fixed-step update + render loop: steps the state exactly STEP seconds per tick (several in a
// slow frame, none in a fast one), advances the sky and water drift, throttles the reel-click
// and line-scream sounds, and paints the frame through the renderer.
import { STEP } from './config.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { play } from './audio.js';
import { isScreaming } from './reel.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const REEL_CLICK_EVERY = 0.09;

export function createLoop(game, renderer, input) {
  const state = game.state;
  const sky = createSky(state.rng);
  const water = createWater(state.rng);
  // The renderer watches these two for its animated scenery.
  state.skyDrift = sky.drift;
  state.waterDrift = water.drift;
  // The state's sfx() calls reach the audio module through this sink.
  state.onSfx = play;

  let last = performance.now();
  let accumulator = 0;
  let reelClick = 0;
  let wasScreaming = false;

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      game.step(STEP, input.held);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0; // a very long stall is dropped, not replayed

    const dt = STEP * steps;
    sky.step(dt);
    water.step(dt);

    // Throttled reel-click while the button is held during a fight.
    if (state.phase === 'fight' && input.held) {
      reelClick -= dt;
      if (reelClick <= 0) {
        play('clicks');
        reelClick = REEL_CLICK_EVERY;
      }
    } else {
      reelClick = 0;
    }

    // The line scream turns on at the scream threshold.
    const screaming = state.phase === 'fight' && isScreaming(state);
    if (screaming && !wasScreaming) play('run');
    wasScreaming = screaming;

    renderer.draw(state, now / 1000);
  }

  requestAnimationFrame(frame);
  return { state, sky, water };
}