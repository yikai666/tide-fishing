// The day journal / ledger: casts, bites, catches, misses, species caught with counts, biggest
// fish, coins earned, and the day total. A proper ledger with ruled rows, shown after 12 casts or
// when the day ends; Space (or the button) starts the next day.
import { FIELD, FONT, UI_ACCENT, UI_GOLD, UI_MUTED, UI_TEXT } from './config.js';
import { speciesName } from './fish.js';

const LEDGER = { x: 160, y: 90, w: 960, h: 600 };

export function drawJournal(ctx, state, t) {
  const slide = Math.min(1, t * 1.6);
  const y = LEDGER.y - (1 - slide) * 60 * (1 - slide * slide);

  ctx.fillStyle = 'rgba(4, 10, 14, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = 'rgba(10, 22, 28, 0.96)';
  ctx.fillRect(LEDGER.x - 28, y - 28, LEDGER.w + 56, LEDGER.h + 56);
  ctx.strokeStyle = 'rgba(127, 209, 200, 0.6)';
  ctx.lineWidth = 2;
  ctx.strokeRect(LEDGER.x - 26, y - 26, LEDGER.w + 52, LEDGER.h + 52);
  const paperY = y - 20;
  ctx.fillStyle = 'rgba(18, 34, 40, 0.96)';
  ctx.fillRect(LEDGER.x - 20, paperY, LEDGER.w + 40, LEDGER.h + 40);

  const day = state.day;
  const ruled = [];
  ruled.push({ l: 'Day ' + day.number + ' — Fishing Ledger', r: '', head: true });
  ruled.push({ l: '', r: '', rule: true });
  ruled.push({ l: `Casts`, r: `${day.casts}`, });
  ruled.push({ l: `Bites`, r: `${day.bites}`, });
  ruled.push({ l: `Catches`, r: `${day.catches}`, });
  ruled.push({ l: `Misses`, r: `${day.misses}`, });
  ruled.push({ l: `Lines snapped`, r: `${day.snaps}`, });
  ruled.push({ l: '', r: '', rule: true });
  ruled.push({ l: `Species caught`, r: `${Object.keys(day.speciesCount).length}`, });
  ruled.push({ l: `Biggest fish`, r: day.biggest ? `${speciesName(day.biggest.species)} — ${day.biggest.length.toFixed(0)} cm` : '—', });
  ruled.push({ l: '', r: '', rule: true });
  ruled.push({ l: `Coins earned today`, r: `${day.coinsEarned}`, });
  ruled.push({ l: `Day total`, r: `${day.coinsEarned}`, bold: true });

  ctx.fillStyle = UI_TEXT;
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('Day ' + day.number + ' — Fishing Ledger', LEDGER.x + 36, y + 6);

  let ry = y + 52;
  const colX = LEDGER.x + 36;
  const colR = LEDGER.x + LEDGER.w - 36;
  ctx.font = `600 15px ${FONT}`;
  for (const row of ruled) {
    if (row.head) continue;
    if (row.rule) {
      ctx.strokeStyle = 'rgba(127, 209, 200, 0.25)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(colX, ry);
      ctx.lineTo(colR, ry);
      ctx.stroke();
      ry += 8;
      continue;
    }
    ctx.fillStyle = row.bold ? UI_GOLD : UI_TEXT;
    if (row.bold) ctx.font = `700 17px ${FONT}`;
    else ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(row.l, colX, ry);
    ctx.textAlign = 'right';
    ctx.fillText(row.r, colR, ry);
    ry += row.bold ? 30 : 24;
  }

  // Species rows in the ledger's lower panel.
  const speciesY = y + 320;
  ctx.strokeStyle = 'rgba(127, 209, 200, 0.35)';
  ctx.beginPath();
  ctx.moveTo(LEDGER.x + 36, speciesY - 8);
  ctx.lineTo(LEDGER.x + LEDGER.w - 36, speciesY - 8);
  ctx.stroke();
  ctx.fillStyle = UI_MUTED;
  ctx.font = `600 14px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Species', colX, speciesY);
  ctx.textAlign = 'center';
  ctx.fillText('Caught', LEDGER.x + LEDGER.w / 2, speciesY);
  ctx.textAlign = 'right';
  ctx.fillText('Coins', colR, speciesY);

  let sy = speciesY + 26;
  const speciesKeys = Object.keys(day.speciesCount);
  if (speciesKeys.length === 0) {
    ctx.fillStyle = UI_MUTED;
    ctx.font = `500 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('Nothing came to the net today.', colX, sy);
  }
  for (const key of speciesKeys) {
    const count = day.speciesCount[key];
    const coins = day.keepnet.filter((c) => c.species === key).reduce((sum, c) => sum + c.coins, 0);
    ctx.fillStyle = UI_TEXT;
    ctx.font = `500 14px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(speciesName(key), colX, sy);
    ctx.textAlign = 'center';
    ctx.fillText(String(count), LEDGER.x + LEDGER.w / 2, sy);
    ctx.textAlign = 'right';
    ctx.fillText(String(coins), colR, sy);
    sy += 22;
  }

  // Prompts.
  ctx.fillStyle = UI_GOLD;
  ctx.font = `700 18px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Press Space or click NEXT DAY', FIELD.width / 2, y + LEDGER.h + 12);
  ctx.fillStyle = UI_MUTED;
  ctx.font = `500 13px ${FONT}`;
  ctx.fillText('Coins carry across days.  B opens the shop between days.', FIELD.width / 2, y + LEDGER.h + 38);
}