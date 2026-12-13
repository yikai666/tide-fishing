// Water: horizon line, reflected sun path, animated ripple bands, a depth gradient from teal to
// near-black, drifting particles, fish shadows moving under the surface. Cosmetic only; the logic
// that decides what lives in the water is in fish.js and bite.js.
import { FIELD, HORIZON, TIMES } from './config.js';

// Seeded ripple bands: horizontal streaks that slide slowly.
const BANDS = [];
for (let i = 0; i < 9; i += 1) {
  BANDS.push({
    y: 0.42 + i * 0.065,
    speed: 8 + ((i * 17) % 26),
    amp: 5 + ((i * 11) % 14),
    period: 0.15 + ((i * 29) % 40) / 100,
  });
}

export function createWater(random) {
  const drift = { t: random() * 100, particles: [] };
  for (let i = 0; i < 26; i += 1) {
    drift.particles.push({
      x: random() * FIELD.width,
      y: 0.45 + random() * 0.5,
      speed: 6 + random() * 12,
      size: 1 + random() * 2.2,
      rise: random() < 0.5 ? 1 : -1,
      alpha: 0.15 + random() * 0.25,
    });
  }
  return {
    /** The shared drift object the renderer reads; exposes { t, particles }. */
    drift,
    step(dt) {
      drift.t += dt;
      for (const p of drift.particles) {
        p.x += p.speed * p.rise * dt;
        if (p.x < -10) p.x = FIELD.width + 10;
        if (p.x > FIELD.width + 10) p.x = -10;
      }
    },
  };
}

/** Draw the whole water body: surface bands, depth gradient, sun path, particles, caustics. */
export function drawWater(ctx, timeKey, waterDrift, sunPathStrength = 1) {
  const t = TIMES[timeKey];
  const top = FIELD.height * HORIZON;
  const depth = FIELD.height - top;

  // Depth gradient: teal to near-black. The top colour shifts with the time of day.
  const gradient = ctx.createLinearGradient(0, top, 0, FIELD.height);
  gradient.addColorStop(0, t.waterTop);
  gradient.addColorStop(0.22, t.waterDeep[0]);
  gradient.addColorStop(1, t.waterDeep[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, top, FIELD.width, depth);

  // Reflected sun path: a softly shimmering column under the sun's x.
  drawSunPath(ctx, 880, top, t.sparkle, waterDrift.t, sunPathStrength);

  // Drifting particles (bubbles / motes).
  const particles = waterDrift.particles;
  for (const p of particles) {
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = t.sparkle;
    ctx.beginPath();
    ctx.arc(p.x, p.y * depth + top, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Slow ripple bands near the surface.
  for (const band of BANDS) {
    const y = top + band.y * depth;
    const wave = Math.sin(waterDrift.t * 2 + band.y * 21);
    ctx.globalAlpha = 0.08 + 0.05 * band.y;
    ctx.fillStyle = '#dff3f5';
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= FIELD.width; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * band.period + waterDrift.t * band.speed) * band.amp);
    }
    ctx.lineTo(FIELD.width, y + 22);
    ctx.lineTo(0, y + 22);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** The glowing path the sun or moon casts on the water. */
function drawSunPath(ctx, sunX, top, colour, t, strength) {
  const segments = 14;
  const width = 10 + strength * 32;
  ctx.fillStyle = colour;
  ctx.globalAlpha = 0.16 * strength;
  for (let i = 0; i < segments; i += 1) {
    const y0 = top + i * 7;
    const w = width * (1 - i / segments) + 6;
    const wave = Math.sin(t * 1.4 + i * 0.9) * (2 + i * 0.14);
    ctx.beginPath();
    ctx.ellipse(sunX + wave, y0, w, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/**
 * Draw the fish shadow silhouettes drifting under the surface (the ambient list and the big one
 * approaching the bait). `fish` is {x, size, depth}; colour is the underwater dark.
 */
export function drawFishShadows(ctx, fishList) {
  for (const f of fishList) {
    if (!f || f.gone) continue;
    const alpha = 0.5 - f.depth * 0.25;
    ctx.fillStyle = `rgba(3, 12, 16, ${alpha.toFixed(2)})`;
    ctx.save();
    ctx.translate(f.x, FIELD.height * HORIZON + 30 + f.depth * 240);
    ctx.scale(f.size, f.size * 0.9);
    // An elongated shadow: body ellipse + tail wedge.
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-44, -10);
    ctx.lineTo(-38, 0);
    ctx.lineTo(-44, 10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(8, 0, 30, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}