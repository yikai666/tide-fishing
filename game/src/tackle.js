// Rods, lines, hooks, baits: the four gear slots, stat application to the live rules, and the
// derived numbers the HUD and the shop display (cast power, bite window, snap threshold).
import { BAITS, HOOKS, LINES, RODS } from './config.js';

/** The equipped rod, line, hook and bait objects, read from the meta gear keys. */
export function gearOf(meta) {
  return {
    rod: RODS[meta.gear.rod],
    line: LINES[meta.gear.line],
    hook: HOOKS[meta.gear.hook],
    bait: BAITS[meta.gear.bait],
  };
}

/** Distance multiplier this rod gives: 1.0 for the starter, up to ~1.55 for the Titan. */
export function castPower(meta) {
  return gearOf(meta).rod.castPower;
}

/** Bite window in seconds: the hook's window, stretched a touch by the line's stretch. */
export function biteWindow(meta) {
  const g = gearOf(meta);
  return g.hook.window * (0.9 + 0.2 * g.line.stretch);
}

/** The tension value (0..1) at which the line finally snaps under sustained load. */
export function snapThreshold(meta) {
  return Math.min(1, gearOf(meta).line.snapAt);
}

/** The tension value at which the line starts screaming (just under the snap threshold). */
export function screamThreshold(meta) {
  return Math.min(1, snapThreshold(meta) - 0.12);
}

/** How fast minutes pass toward a bite for this bait. */
export function biteSpeed(meta) {
  return gearOf(meta).bait.biteSpeed;
}

/** The depth band this bait draws species toward, or null. */
export function baitBias(meta) {
  return gearOf(meta).bait.bias;
}

/** A small luck bonus this bait adds when the hook is set. */
export function streakBonus(meta) {
  return gearOf(meta).bait.streakBonus;
}

/** The line colour for the picture on the HUD. */
export function lineColour(meta) {
  return gearOf(meta).line.colour;
}

/** A short label like "Willow" for the gear chip on the HUD. */
export function gearLabels(meta) {
  const g = gearOf(meta);
  return {
    rod: g.rod.short ?? g.rod.name,
    line: g.line.short ?? g.line.name,
    hook: g.hook.short ?? g.hook.name,
    bait: g.bait.short ?? g.bait.name,
  };
}

/** The four gear slots in shop order, each with its options and derived stat lines. */
export function shopRows() {
  return [
    {
      slot: 'rod',
      title: 'Rods',
      options: RODS,
      stat: (key) => {
        const r = RODS[key];
        return [`Cast ${Math.round((r.castPower - 1) * 100)}% farther`, `Tension cap ${Math.round(r.tensionCap * 100)}%`, `Feel ${r.feel.toFixed(2)}x`];
      },
    },
    {
      slot: 'line',
      title: 'Lines',
      options: LINES,
      stat: (key) => {
        const l = LINES[key];
        const windowMult = 0.9 + 0.2 * l.stretch;
        return [`Snaps at ${Math.round(l.snapAt * 100)}%`, `Stretch ${Math.round(l.stretch * 100)}%`, `Window ×${windowMult.toFixed(2)}`];
      },
    },
    {
      slot: 'hook',
      title: 'Hooks',
      options: HOOKS,
      stat: (key) => {
        const h = HOOKS[key];
        return [`Window ${h.window.toFixed(1)}s`, `Grip ${Math.round(h.grip * 100)}%`, `Drop ${h.drop.toFixed(2)}x`];
      },
    },
    {
      slot: 'bait',
      title: 'Baits',
      options: BAITS,
      stat: (key) => {
        const b = BAITS[key];
        const lines = [`Bites ${Math.round(b.biteSpeed * 100)}% speed`];
        if (b.bias) lines.push(`Draws ${b.bias}`);
        else lines.push('No depth bias');
        lines.push(`Streak +${Math.round(b.streakBonus * 100)}%`);
        return lines;
      },
    },
  ];
}