// The HUD: dark translucent panels with thin light rules — a day/time chip top-left, coins and
// gear top-right, the power arc bottom-centre, a tension bar on the right and a stamina bar for
// the fish. Also the catch card that slides in over the scene and the little buttons the mouse
// can click instead of the keyboard.
import { FIELD, FONT, SPOTS, UI_ACCENT, UI_GOLD, UI_MUTED, UI_TEXT } from './config.js';
import { drawFish, speciesName } from './fish.js';
import { gearLabels, snapThreshold } from './tackle.js';
import { powerArcGeometry } from './cast.js';

export const BUTTONS = [];

/** The layout helper every panel shares: dark translucent card with a thin light rule. */
export function panel(ctx, x, y, w, h, title = '') {
  ctx.fillStyle = 'rgba(8, 18, 26, 0.82)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(127, 209, 200, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
  if (title) {
    ctx.fillStyle = UI_TEXT;
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, x + 14, y + 10);
    ctx.strokeStyle = 'rgba(127, 209, 200, 0.35)';
    ctx.beginPath();
    ctx.moveTo(x + 14, y + 30);
    ctx.lineTo(x + w - 14, y + 30);
    ctx.stroke();
  }
}

/** Draw the top-left day/time chip and the top-right coins/gear chip. */
export function drawTopBar(ctx, state) {
  const day = state.day;
  // Day and time chip.
  panel(ctx, 16, 14, 210, 70);
  ctx.fillStyle = UI_TEXT;
  ctx.font = `700 24px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(dayTimeLabel(day.minute), 30, 24);
  ctx.fillStyle = UI_MUTED;
  ctx.font = `600 14px ${FONT}`;
  ctx.fillText(`Day ${day.number} · ${spotName(day.spot)}`, 30, 58);

  // Coins and gear chip.
  const gear = gearLabels(state.meta);
  panel(ctx, FIELD.width - 16 - 320, 14, 320, 70);
  ctx.fillStyle = UI_GOLD;
  ctx.font = `800 22px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(`Coins  ${state.meta.coins}`, FIELD.width - 30, 24);
  ctx.fillStyle = UI_MUTED;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(`${gear.rod} · ${gear.line} · ${gear.hook} · ${gear.bait}`, FIELD.width - 30, 54);
  // Bait pouch pips beside the coins line.
  ctx.fillStyle = UI_ACCENT;
  ctx.font = `700 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Bait ${state.bait.left}/${state.bait.max}`, FIELD.width - 306, 58);
}

/** The minutes -> "HH:MM" label plus the time-of-day word (same buckets as render.timeOfDayKey). */
export function dayTimeLabel(minutes) {
  const m = Math.round(minutes) % (60 * 24);
  const h = Math.floor(m / 60);
  const min = m % 60;
  const when = h < 9 ? 'Dawn' : h < 15 ? 'Noon' : h < 20 ? 'Dusk' : 'Night';
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}  ${when}`;
}

export function spotName(key) {
  const names = { reed: 'Reed Bank', pier: 'Sunken Pier', channel: 'Deep Channel' };
  return names[key] ?? key;
}

/** The power arc over the angler's head while charging: radius grows with power. */
export function drawPowerArc(ctx, state) {
  const { x, y, r } = powerArcGeometry(state);
  const power = state.charge.power;
  ctx.strokeStyle = 'rgba(127, 209, 200, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  ctx.setLineDash([]);
  // The filled portion shows the charge.
  if (power > 0.02) {
    ctx.strokeStyle = UI_ACCENT;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI * 0.95, Math.PI * 0.95 + power * Math.PI * 1.1);
    ctx.stroke();
  }
  ctx.fillStyle = UI_GOLD;
  ctx.font = `700 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(power * 100)}%`, x, y + r + 26);
}

/** The tension bar on the right edge, with the snap zone marked. */
export function drawTensionBar(ctx, state) {
  const bar = { x: FIELD.width - 34, y: 260, w: 18, h: 260 };
  const tension = state.fight ? state.fight.tension : 0;
  const snap = snapThreshold(state.meta);

  panel(ctx, bar.x - 8, bar.y - 38, 40, bar.h + 54, 'LINE');
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  // Snap zone: the band between the snap threshold and the top.
  const zoneY = bar.y + (1 - snap) * bar.h;
  ctx.fillStyle = 'rgba(214, 69, 65, 0.28)';
  ctx.fillRect(bar.x, zoneY, bar.w, bar.y + bar.h - zoneY);
  // The fill.
  const fillH = tension * bar.h;
  ctx.fillStyle = tension > snap - 0.15 && tension > 0.5 ? '#d64541' : UI_ACCENT;
  ctx.fillRect(bar.x, bar.y + bar.h - fillH, bar.w, fillH);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(bar.x, bar.y, bar.w, bar.h);
  ctx.fillStyle = UI_TEXT;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('TENSION', bar.x + bar.w / 2, bar.y + bar.h + 10);
}

/** The fish's stamina bar: shown during a fight, near the fish. */
export function drawStaminaBar(ctx, state) {
  if (!state.fight) return;
  const fight = state.fight;
  const x = fight.x - 40;
  const y = fight.y - 46;
  const w = 80;
  const h = 8;
  ctx.fillStyle = 'rgba(10, 20, 26, 0.7)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  const frac = Math.max(0, Math.min(1, fight.stamina / fight.maxStamina));
  ctx.fillStyle = frac > 0.4 ? '#7fd1c8' : '#f0a45c';
  ctx.fillRect(x, y, w * frac, h);
  ctx.fillStyle = UI_TEXT;
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('STAMINA', x + w / 2, y - 8);
}

/** The "!" above the bobber during a bite window. */
export function drawBiteAlert(ctx, state, t) {
  if (state.phase !== 'bite' && state.phase !== 'fight') return;
  if (state.bobber.alert <= 0) return;
  const bob = state.bobber;
  const alpha = Math.min(1, state.bobber.alert * 2);
  const bounce = Math.sin((t ?? 0) * 9) * 4;
  ctx.fillStyle = `rgba(255, 209, 102, ${alpha.toFixed(2)})`;
  ctx.font = `900 34px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', bob.x, bob.y - 52 + bounce);
  ctx.strokeStyle = `rgba(20, 30, 36, ${alpha.toFixed(2)})`;
  ctx.lineWidth = 4;
  ctx.strokeText('!', bob.x, bob.y - 52 + bounce);
}

/** The catch card that slides in over the scene after a landing. */
export function drawCatchCard(ctx, state, t) {
  if (!state.card) return;
  const card = state.card;
  const slide = Math.min(1, t * 2.2);
  const y = 220 + (1 - slide) * 900 * (1 - slide * slide);
  const w = 360;
  const h = 320;
  const x = (FIELD.width - w) / 2;

  panel(ctx, x, y, w, h, 'CAUGHT!');
  const fish = card.fish;
  ctx.fillStyle = UI_TEXT;
  ctx.font = `800 26px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(speciesName(fish.species), x + w / 2, y + 74);
  if (card.newSpecies) {
    ctx.fillStyle = UI_GOLD;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText('★ NEW SPECIES ★', x + w / 2, y + 104);
  }
  drawFish(ctx, x + w / 2, y + 176, 150, 1, fish.species);
  ctx.fillStyle = UI_TEXT;
  ctx.font = `600 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${fish.length.toFixed(0)} cm  ·  ${fish.weight.toFixed(1)} kg`, x + w / 2, y + 232);
  ctx.fillStyle = UI_GOLD;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(`+${fish.coins} coins`, x + w / 2, y + 268);
  ctx.fillStyle = UI_MUTED;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText('(click to dismiss)', x + w / 2, y + h - 22);
}

/** The little HUD buttons along the bottom: spot, shop, journal, next-day, restock. */
export function drawButtons(ctx, state, t) {
  BUTTONS.length = 0;
  const bx = 100;
  const by = FIELD.height - 56;
  const bw = 110;
  const bh = 36;
  const labels = [
    ['1 Reed', 'spot', 'reed'],
    ['2 Pier', 'spot', 'pier'],
    ['3 Deep', 'spot', 'channel'],
  ];
  let x = bx;
  for (const [label, kind, key] of labels) {
    BUTTONS.push({ x, y: by, w: bw, h: bh, kind, key });
    const locked = state.meta.coins < (SPOTS[key]?.unlockCost ?? 0) && (SPOTS[key]?.unlockCost ?? 0) > 0;
    btn(ctx, x, by, bw, bh, label, locked ? `LOCK ${SPOTS[key].unlockCost}` : null);
    x += bw + 10;
  }
  x += 20;
  for (const [label, kind, key] of [
    ['B Shop', 'shop', null],
    ['J Day', 'journal', null],
    ['Space Next', 'nextday', null],
    ['R Restock', 'restock', null],
    ['+ Bait', 'bait', null],
  ]) {
    BUTTONS.push({ x, y: by, w: bw, h: bh, kind, key });
    btn(ctx, x, by, bw, bh, label);
    x += bw + 10;
  }
  void t;
}

function btn(ctx, x, y, w, h, label, sub = null) {
  ctx.fillStyle = 'rgba(8, 18, 26, 0.7)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(127, 209, 200, 0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  ctx.fillStyle = UI_TEXT;
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (sub) {
    ctx.fillText(label, x + w / 2, y + h / 2 - 6);
    ctx.fillStyle = UI_GOLD;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText(sub, x + w / 2, y + h / 2 + 9);
  } else {
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  }
}

/** Resolve which button (if any) a point is over. */
export function buttonAt(x, y) {
  for (const b of BUTTONS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}