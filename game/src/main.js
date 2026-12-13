// Boot: parse ?shot= (cover|fight|catch|journal), ?seed=N and ?fresh=1, build the state, the
// renderer and the ambient drift, then either run the normal game (input + fixed-step loop) or
// compose a deterministic screenshot frame and hand it to the loop to keep animating. Shot frames
// are drawn on load (no input, no waiting for rAF) so a capture always catches the composed scene.
import { createRandom } from './random.js';
import { createState } from './state.js';
import { createRenderer, timeOfDayKey } from './render.js';
import { createInput } from './input.js';
import { createLoop } from './loop.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const fresh = params.get('fresh') === '1' || params.get('fresh') === 'true';
// The canonical shot names and the shots.json legacy names (start/play/end) both compose scenes.
const SHOT_ALIAS = { start: 'cover', play: 'fight', end: 'journal' };
const shotName = ['cover', 'fight', 'catch', 'journal'].includes(shot)
  ? shot
  : SHOT_ALIAS[shot] ?? null;

const canvas = document.getElementById('game');
const random = createRandom(seed);
// Screenshot scenes are always fresh: leftover localStorage must never leak into a shot frame.
const game = createState(random, { fresh: fresh || Boolean(shotName) });

// In shot mode the scene is composed before the loop starts; the loop then keeps animating it.
if (shotName) stageShot(game, shotName);

const renderer = createRenderer(canvas);
const input = createInput(game, canvas);
const loop = createLoop(game, renderer, input);

// Compose the shot frame right now: no input, no waiting for the animation loop.
if (shotName) {
  renderer.draw(game.state, 0.4);
  window.__shotReady = true;
}

// A tiny status line for screen readers; never shown.
const status = document.getElementById('status');
if (status) {
  const when = timeOfDayKey(game.state.day.minute);
  status.textContent = shotName
    ? `Tideline ${shotName} scene, ${when}.`
    : `Tideline. Day ${game.state.day.number}, ${when}. Hold click or Space to charge and cast.`;
}

void loop;