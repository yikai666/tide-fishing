// Sky: vertical gradient that changes with time of day, sun/moon disc with glow, slow drifting
// clouds, layered mountain silhouettes with atmospheric haze, a treeline. Purely cosmetic; the
// state's minute picks the palette from config.TIMES.
import { FIELD, TIMES } from './config.js';

// Seeded cloud positions: same shape on every frame, drift added in step().
const CLOUDS = [];
for (let i = 0; i < 7; i += 1) {
  CLOUDS.push({
    x: (i * 197 + 40) % 1320,
    y: 40 + ((i * 83) % 120),
    scale: 0.7 + ((i * 37) % 60) / 100,
    speed: 4 + ((i * 13) % 20),
    puff: (i * 29) % 360,
  });
}

export function createSky(random) {
  // Drift speeds stay as configured; the phase is reseeded per session so screenshots differ.
  const drift = { t: random() * 100 };
  return {
    /** The shared drift object the renderer reads; exposes { t }. */
    drift,
    /** Advance the cloud drift by one fixed step. */
    step(dt) {
      drift.t += dt;
      for (const cloud of CLOUDS) {
        cloud.x += cloud.speed * dt;
        if (cloud.x > 1400) cloud.x = -160;
      }
    },
  };
}

/** Draw all the sky: gradient, sun/moon, clouds, mountains, trees. */
export function drawSky(ctx, timeKey, minute, skyDrift) {
  const t = TIMES[timeKey];

  // Vertical gradient sky.
  const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height * 0.38);
  gradient.addColorStop(0, t.skyTop);
  gradient.addColorStop(0.55, t.skyMid);
  gradient.addColorStop(1, t.skyLow);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height * 0.38);

  // Sun or moon: pale disc at dawn/noon/dusk, cooler at night, low near the horizon.
  const isNight = timeKey === 'night';
  const sunX = 880;
  const sunY = 150;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
  glow.addColorStop(0, isNight ? 'rgba(232,236,255,0.55)' : 'rgba(255,236,180,0.55)');
  glow.addColorStop(1, 'rgba(255,236,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = t.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, isNight ? 34 : 42, 0, Math.PI * 2);
  ctx.fill();
  // A thin crescent cut for the night disc.
  if (isNight) {
    ctx.fillStyle = t.skyMid;
    ctx.beginPath();
    ctx.arc(sunX - 16, sunY - 8, 30, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clouds: soft ellipses, the time palette's haze tint, drifting with the skyDrift phase.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (const cloud of CLOUDS) {
    const x = cloud.x + Math.sin(skyDrift + cloud.puff) * 6;
    const y = cloud.y;
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(skyDrift * 0.4 + cloud.puff);
    ctx.beginPath();
    ctx.ellipse(x, y, 58 * cloud.scale, 17 * cloud.scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 30 * cloud.scale, y + 4, 34 * cloud.scale, 12 * cloud.scale, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 34 * cloud.scale, y + 6, 26 * cloud.scale, 10 * cloud.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Layered mountains with atmospheric haze toward the horizon.
  drawMountainLayer(ctx, 0.38 * FIELD.height, t.mountains[0], 340, 120, 0.55, timeKey);
  drawMountainLayer(ctx, 0.38 * FIELD.height, t.mountains[1], 260, 90, 0.75, timeKey, 1);

  // Treeline: a dark band with tiny bumps at the horizon.
  ctx.fillStyle = 'rgba(20,30,34,0.85)';
  const treeY = FIELD.height * 0.38 - 16;
  ctx.beginPath();
  ctx.moveTo(0, treeY + 40);
  for (let x = 0; x <= FIELD.width; x += 18) {
    const bump = Math.sin(x * 0.07) * 7 + Math.sin(x * 0.021 + 2) * 9;
    ctx.lineTo(x, treeY + bump);
  }
  ctx.lineTo(FIELD.width, treeY + 80);
  ctx.lineTo(0, treeY + 80);
  ctx.closePath();
  ctx.fill();

  // Haze band just above the water.
  ctx.fillStyle = t.haze;
  ctx.globalAlpha = 0.5;
  ctx.fillRect(0, FIELD.height * 0.38 - 14, FIELD.width, 26);
  ctx.globalAlpha = 1;
}

/** One mountain layer: a ridge of jagged peaks filling the width at the horizon. */
function drawMountainLayer(ctx, horizonY, colour, basePeak, peakHeight, minRidge, timeKey, layerIndex = 0) {
  ctx.fillStyle = colour;
  ctx.globalAlpha = layerIndex === 0 ? 0.8 : 1;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= FIELD.width; x += 24) {
    const ridge =
      Math.sin(x * 0.006 + layerIndex * 9) * 0.55 +
      Math.sin(x * 0.017 + layerIndex * 3) * 0.45;
    const y = horizonY - (minRidge + peakHeight * (0.5 + 0.5 * ridge));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(FIELD.width, horizonY);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  void timeKey;
}