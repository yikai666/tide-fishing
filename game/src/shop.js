// The shop screen and purchases. Four gear slots (rod, line, hook, bait), each with its options
// and derived stat lines (tackle.js builds the rows). Buying deducts coins and swaps the meta gear;
// coins carry across days. The screen is drawn over a dimmed scene; the mouse buys on click.
import { FIELD, FONT, UI_ACCENT, UI_GOLD, UI_MUTED, UI_TEXT } from './config.js';
import { shopRows } from './tackle.js';

const CARD = { x: 40, y: 84, w: 1200, h: 636 };
const ITEM_H = 92;

export function drawShop(ctx, state) {
  // Dim the scene behind.
  ctx.fillStyle = 'rgba(4, 10, 14, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  ctx.fillStyle = 'rgba(8, 18, 26, 0.94)';
  ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h);
  ctx.strokeStyle = 'rgba(127, 209, 200, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(CARD.x + 1, CARD.y + 1, CARD.w - 2, CARD.h - 2);

  ctx.fillStyle = UI_TEXT;
  ctx.font = `800 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Tackle Shop', CARD.x + 28, CARD.y + 22);
  ctx.fillStyle = UI_GOLD;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(`Coins: ${state.meta.coins}`, CARD.x + CARD.w - 180, CARD.y + 30);

  ctx.fillStyle = UI_MUTED;
  ctx.font = `500 14px ${FONT}`;
  ctx.fillText(
    'Buy gear — it visibly changes your rod, line, hook and bait on the HUD.  B or click again to close.',
    CARD.x + 28,
    CARD.y + 62,
  );

  const rows = shopRows();
  const col = { x: CARD.x + 36, y: CARD.y + 100, w: (CARD.w - 72 - 3 * 22) / 4, h: CARD.h - 140 };
  for (let i = 0; i < rows.length; i += 1) {
    const rx = col.x + i * (col.w + 22);
    drawColumn(ctx, state, rows[i], rx, col.y, col.w, col.h);
  }
}

function drawColumn(ctx, state, row, x, y, w, h) {
  ctx.fillStyle = 'rgba(13, 26, 34, 0.9)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(127, 209, 200, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  ctx.fillStyle = UI_TEXT;
  ctx.font = `700 18px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(row.title, x + 14, y + 12);

  const keys = Object.keys(row.options);
  let iy = y + 44;
  for (const key of keys) {
    const opt = row.options[key];
    const owned = state.meta.gear[row.slot] === key;
    drawItem(ctx, state, opt, owned, row.stat(key), x + 10, iy, w - 20, ITEM_H - 6);
    iy += ITEM_H;
  }
}

function drawItem(ctx, state, opt, owned, statLines, x, y, w, h) {
  ctx.fillStyle = owned ? 'rgba(127, 209, 200, 0.12)' : 'rgba(255,255,255,0.03)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = owned ? 'rgba(127, 209, 200, 0.7)' : 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  ctx.fillStyle = UI_TEXT;
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(opt.name, x + 12, y + 8);

  ctx.fillStyle = owned ? UI_ACCENT : UI_GOLD;
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(owned ? 'OWNED' : `${opt.cost}`, x + w - 12, y + 8);

  ctx.fillStyle = UI_MUTED;
  ctx.font = `500 12px ${FONT}`;
  ctx.textAlign = 'left';
  let sy = y + 32;
  for (const line of statLines) {
    ctx.fillText('· ' + line, x + 12, sy);
    sy += 17;
  }
  void state;
}

/** Which shop item (if any) is under a point: { slot, key } or null. */
export function shopItemAt(px, py) {
  const rows = shopRows();
  const col = { x: CARD.x + 36, y: CARD.y + 100, w: (CARD.w - 72 - 3 * 22) / 4, h: CARD.h - 140 };
  for (let i = 0; i < rows.length; i += 1) {
    const rx = col.x + i * (col.w + 22);
    if (px < rx || px > rx + col.w || py < col.y || py > col.y + col.h) continue;
    const keys = Object.keys(rows[i].options);
    let iy = col.y + 44;
    for (const key of keys) {
      if (py >= iy && py <= iy + ITEM_H - 6) return { slot: rows[i].slot, key };
      iy += ITEM_H;
    }
  }
  return null;
}

/** Try to buy the item: deduct coins, equip, persist through callbacks. Returns true on success. */
export function buyItem(game, slot, key) {
  const meta = game.state.meta;
  const row = shopRows().find((r) => r.slot === slot);
  if (!row || !row.options[key]) return false;
  const opt = row.options[key];
  if (meta.gear[slot] === key) return false; // already owned
  if (meta.coins < opt.cost) {
    game.toast('Not enough coins');
    game.sfx('deny');
    return false;
  }
  meta.coins -= opt.cost;
  meta.gear[slot] = key;
  game.persistSave(meta);
  game.toast(`${opt.name} equipped`);
  game.sfx('coin');
  return true;
}