// Scene composition order: sky, water, dock and angler, the line and bobber, the fight fish, the
// ripples and splashes, then the HUD and overlays. All art is procedural — no images. The time of
// day palette comes from config.TIMES via the state's minute; the water and sky keep their own
// drifting phases between frames (loop.js advances them).
import { ANGLER_X, FIELD, FONT, RODS, UI_ACCENT, UI_GOLD, UI_MUTED, UI_TEXT, WATER_Y } from './config.js';
import { drawSky } from './sky.js';
import { drawWater, drawFishShadows } from './water.js';
import { drawFish } from './fish.js';
import { drawTopBar, drawPowerArc, drawTensionBar, drawStaminaBar, drawBiteAlert, drawCatchCard, drawButtons } from './hud.js';
import { drawShop } from './shop.js';
import { drawJournal } from './journal.js';
import { metresToX, isScreaming } from './reel.js';

/** The bend of the rod tip, 0..1, from the game phase. */
export function rodBend(state) {
  switch (state.phase) {
    case 'charge':
      return 0.2 + state.charge.power * 0.15;
    case 'flight':
      return 0.22;
    case 'soak':
      return 0.26;
    case 'bite':
      return 0.55;
    case 'fight':
      return 1.0;
    default:
      return 0.12;
  }
}

/** Where the rod tip is, given the bend: pulled toward the water and the line's target. */
export function rodTip(state) {
  const base = { x: 372, y: 166 };
  const bend = rodBend(state);
  const dirX = state.fight ? metresToX(state.fight.metres) : state.bobber.x > 0 ? state.bobber.x : 900;
  const x = base.x + bend * 52 * Math.sign(dirX - base.x || 1);
  // The harder the fight, the more the tip is dragged down — but never below the water line.
  const y = Math.min(WATER_Y - 16, base.y + bend * (30 + bend * 130));
  return { x, y };
}

/** The time-of-day key for an in-game minute (same buckets as bite.js). */
export function timeOfDayKey(minute) {
  if (minute < 540) return 'dawn';
  if (minute < 900) return 'noon';
  if (minute < 1200) return 'dusk';
  return 'night';
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  const fonts = new Map();
  function text(value, x, y, size, colour, align = 'left', weight = 600) {
    const key = `${weight}|${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = colour;
    context.textAlign = align;
    context.textBaseline = 'top';
    context.fillText(value, x, y);
  }

  // ------------------------------------------------------------------ scenery helpers

  function drawReeds() {
    // Foreground reeds at the bottom corners, in front of the water.
    const clusters = [
      { x: 18, count: 5, h: 78 },
      { x: 52, count: 4, h: 62 },
      { x: 1218, count: 5, h: 84 },
      { x: 1252, count: 4, h: 66 },
    ];
    for (const c of clusters) {
      for (let i = 0; i < c.count; i += 1) {
        const x = c.x + i * 9;
        const h = c.h + Math.sin(i * 1.7) * 10;
        context.strokeStyle = '#1d3a30';
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(x, FIELD.height);
        context.quadraticCurveTo(x + 3, FIELD.height - h * 0.6, x + Math.sin(i) * 5, FIELD.height - h);
        context.stroke();
        context.fillStyle = '#27493b';
        context.beginPath();
        context.ellipse(x + Math.sin(i) * 5, FIELD.height - h - 4, 3.5, 9, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawDockAndAngler(state) {
    // Pilings into the water.
    context.fillStyle = '#2a1f18';
    for (const x of [30, 96, 168, 252, 340, 414]) {
      context.fillRect(x, WATER_Y - 4, 12, 152);
    }
    // Deck: planks riding the surface.
    context.fillStyle = '#4a3426';
    context.fillRect(0, WATER_Y - 6, 470, 20);
    context.fillStyle = '#3a281d';
    for (let x = 6; x < 470; x += 24) context.fillRect(x, WATER_Y - 6, 14, 20);
    context.fillStyle = '#57402d';
    context.fillRect(0, WATER_Y - 6, 470, 5);

    // A tackle box and a barrel on the deck; "TIDELINE" painted on it.
    context.fillStyle = '#5b4636';
    context.fillRect(96, WATER_Y - 22, 30, 16);
    context.fillStyle = '#6d5543';
    context.fillRect(120, WATER_Y - 22, 22, 16);
    context.fillStyle = '#3d3f43';
    context.beginPath();
    context.arc(418, WATER_Y - 38, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c9b48a';
    text('TIDELINE', 392, WATER_Y - 48, 12, '#c9b48a', 'left', 700);

    // The angler: a clean dark silhouette holding the rod.
    const ax = ANGLER_X;
    const feetY = WATER_Y - 4;
    context.fillStyle = '#121820';
    // Legs.
    context.fillRect(ax - 9, feetY - 44, 9, 44);
    context.fillRect(ax + 2, feetY - 44, 9, 44);
    // Boots.
    context.fillRect(ax - 11, feetY - 8, 12, 8);
    context.fillRect(ax + 1, feetY - 8, 12, 8);
    // Torso: slight lean toward the water.
    context.beginPath();
    context.moveTo(ax - 12, feetY - 44);
    context.lineTo(ax + 12, feetY - 44);
    context.lineTo(ax + 16, feetY - 92);
    context.lineTo(ax - 8, feetY - 88);
    context.closePath();
    context.fill();
    // Head with a cap brim back.
    context.beginPath();
    context.arc(ax + 2, feetY - 104, 12, 0, Math.PI * 2);
    context.fill();
    context.fillRect(ax - 10, feetY - 108, 26, 5);
    // Leading arm toward the rod.
    context.strokeStyle = '#121820';
    context.lineCap = 'round';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(ax + 8, feetY - 84);
    context.lineTo(ax + 30, feetY - 66);
    context.stroke();
    // The rod: from the hands to the (bent) tip.
    const tip = rodTip(state);
    const rodColour = RODS[state.meta.gear.rod].colour ?? '#b98a4e';
    context.strokeStyle = rodColour;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(ax + 30, feetY - 66);
    context.quadraticCurveTo((ax + 30 + tip.x) / 2, feetY - 66 - 30, tip.x, tip.y);
    context.stroke();
    // Reel at the hands.
    context.fillStyle = '#3a4148';
    context.beginPath();
    context.arc(ax + 30, feetY - 66, 6, 0, Math.PI * 2);
    context.fill();
  }

  function lineColour(state) {
    return { twine: '#cdd3d8', nylon: '#d8e2ec', braid: '#aebfd0', kevlar: '#c9a227' }[state.meta.gear.line] ?? '#cdd3d8';
  }

  function drawBobber(state, t, dipping) {
    const bob = state.bobber;
    const dip = dipping ? Math.sin(t * 9) * 5 : state.bobber.dip * 9;
    const y = WATER_Y + dip + 6;
    // Ripple ring around the bobber.
    context.strokeStyle = 'rgba(226, 242, 244, 0.5)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.ellipse(bob.x, WATER_Y + 6, 16 + Math.sin(t * 3) * 2, 4.5, 0, 0, Math.PI * 2);
    context.stroke();
    // The float itself: red top, white belly.
    context.fillStyle = '#e04f4f';
    context.beginPath();
    context.ellipse(bob.x, y - 3, 8, 6.5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#f4ede2';
    context.beginPath();
    context.ellipse(bob.x, y + 1, 6, 4, 0, 0, Math.PI * 2);
    context.fill();
    // A thin tip sticking up.
    context.strokeStyle = '#c23b3b';
    context.beginPath();
    context.moveTo(bob.x, y - 9);
    context.lineTo(bob.x, y - 15);
    context.stroke();
    // The hook line beneath (brief).
    context.strokeStyle = 'rgba(240, 250, 252, 0.4)';
    context.beginPath();
    context.moveTo(bob.x, y + 4);
    context.lineTo(bob.x, Math.min(WATER_Y + 26, y + 26));
    context.stroke();
  }

  function drawLineAndBobber(state, t) {
    const tip = rodTip(state);
    const phase = state.phase;
    if (phase === 'idle' || phase === 'charge') return;

    if (phase === 'flight') {
      // The line trails from the rod tip as the bobber flies.
      context.strokeStyle = lineColour(state);
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(tip.x, tip.y);
      context.lineTo(state.bobber.x, state.bobber.y);
      context.stroke();
      drawBobber(state, t, false);
      return;
    }

    if (phase === 'fight' && state.fight) {
      // Taut line: from the bent tip to the water entry above the fish, then under.
      const fish = state.fight;
      const entryX = fish.jump > 0 ? fish.x : fish.x + 10;
      const sag = (1 - Math.min(1, fish.tension + 0.15)) * 22;
      context.strokeStyle = lineColour(state);
      context.lineWidth = isScreaming(state) ? 2.5 : 2;
      context.beginPath();
      context.moveTo(tip.x, tip.y);
      context.quadraticCurveTo((tip.x + entryX) / 2, tip.y + 26 + sag, entryX, WATER_Y);
      context.stroke();
      // Underwater segment, faint.
      context.strokeStyle = 'rgba(190, 220, 230, 0.35)';
      context.beginPath();
      context.moveTo(entryX, WATER_Y);
      context.lineTo(fish.x, fish.y);
      context.stroke();
      return;
    }

    // Soak, bite, landed: the bobber floats with a gentle catenary, unless already landed.
    if (phase === 'landed' && state.card) return;
    const sag = 26 + Math.sin(t * 2.2) * 4;
    const cy = (tip.y + WATER_Y) / 2 + sag;
    context.strokeStyle = lineColour(state);
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(tip.x, tip.y);
    context.quadraticCurveTo((tip.x + state.bobber.x) / 2, cy, state.bobber.x, WATER_Y);
    context.stroke();
    drawBobber(state, t, phase === 'bite');
  }

  function drawFightFish(state, t) {
    const fight = state.fight;
    if (!fight) return;
    const scale = 60 + fight.length * 1.5;
    const dir = fight.jump > 0 ? fight.dir : Math.sign(880 - fight.x) || 1;
    const wobble = Math.sin(t * 5 + fight.tail) * 6;
    if (fight.jump > 0) {
      // Leaping: above the surface with a splash trail.
      const arc = Math.sin(Math.min(1, fight.jump * 2)) * 70;
      drawFish(context, fight.x + wobble, WATER_Y - 12 - arc, scale, fight.dir, fight.species);
      return;
    }
    drawFish(context, fight.x + wobble, fight.y, scale, dir, fight.species);
  }

  function drawRipplesAndSplashes(state, t) {
    for (const r of state.ripples) {
      const alpha = Math.min(0.6, Math.max(0, r.life / 1.2) * 0.6);
      context.strokeStyle = `rgba(226, 242, 244, ${alpha.toFixed(2)})`;
      context.lineWidth = 1.5;
      context.beginPath();
      context.ellipse(r.x, r.y + 6, r.r, r.r * 0.28, 0, 0, Math.PI * 2);
      context.stroke();
    }
    for (const s of state.splash) {
      const frac = Math.min(1, 1 - s.life / 0.5);
      const a = Math.max(0, (s.life / 0.5) * (1 - frac));
      context.fillStyle = `rgba(230, 246, 248, ${a.toFixed(2)})`;
      for (let i = 0; i < 5; i += 1) {
        const ang = (i / 5) * Math.PI * 2 + s.t;
        const dx = Math.cos(ang) * (4 + frac * 16);
        const dy = -Math.abs(Math.sin(ang)) * (2 + frac * 10) - 2;
        context.beginPath();
        context.arc(s.x + dx, s.y + dy, 2.2, 0, Math.PI * 2);
        context.fill();
      }
    }
    void t;
  }

  // ------------------------------------------------------------------ the frame

  function draw(state, tAnim) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#06131a';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    const minute = state.day.minute;
    const timeKey = timeOfDayKey(minute);

    drawSky(context, timeKey, minute, state.skyDrift?.t ?? 0);
    drawWater(context, timeKey, state.waterDrift ?? { t: 0, particles: [] });

    // Fish shadows under the surface.
    const ambient = state.ambient.fish.map((f) => ({ x: f.x, depth: f.depth, size: f.size, gone: false }));
    if (state.fishShadow && (state.phase === 'soak' || state.phase === 'bite')) {
      ambient.push({ x: state.fishShadow.x, depth: 0.3, size: state.fishShadow.size ?? 1.4, gone: false });
    }
    drawFishShadows(context, ambient);

    drawRipplesAndSplashes(state, tAnim);
    drawDockAndAngler(state);
    drawLineAndBobber(state, tAnim);
    drawFightFish(state, tAnim);
    drawReeds();

    // HUD.
    drawTopBar(context, state);
    if (state.phase === 'charge') drawPowerArc(context, state);
    drawTensionBar(context, state);
    drawStaminaBar(context, state);
    drawBiteAlert(context, state, tAnim);

    // Catch card over everything (instantly in shot mode, sliding in play).
    if (state.phase === 'landed' && state.card) {
      drawCatchCard(context, state, state.shotFrozen ? 1 : tAnim - (state.card.t ?? 0));
    }

    // Full-screen overlays, then the bottom buttons on top of them so they stay clickable.
    if (state.screen === 'shop') drawShop(context, state);
    else if (state.screen === 'journal') drawJournal(context, state, state.shotFrozen ? 1 : Math.min(1, tAnim * 1.2));
    if (state.screen === 'play' || state.screen === 'journal') drawButtons(context, state, tAnim);

    // Idle hint.
    if (state.phase === 'idle' && state.screen === 'play') {
      context.fillStyle = 'rgba(8, 18, 26, 0.7)';
      context.fillRect(FIELD.width / 2 - 260, 652, 520, 62);
      text('HOLD CLICK to charge · RELEASE to cast', FIELD.width / 2, 660, 17, UI_TEXT, 'center');
      text('1-3 spot · B shop · J journal · R restock bait', FIELD.width / 2, 686, 14, UI_MUTED, 'center');
    }

    // Transient message over the water.
    if (state.msg) {
      context.fillStyle = 'rgba(8, 18, 26, 0.75)';
      context.fillRect(FIELD.width / 2 - 150, 470, 300, 36);
      text(state.msg, FIELD.width / 2, 479, 16, UI_GOLD, 'center');
    }
    if (state.toast) {
      context.fillStyle = 'rgba(8, 18, 26, 0.85)';
      context.fillRect(FIELD.width / 2 - 170, 116, 340, 34);
      text(state.toast.text, FIELD.width / 2, 124, 15, UI_ACCENT, 'center');
    }
  }

  return { draw };
}