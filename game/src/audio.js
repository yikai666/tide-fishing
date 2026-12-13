// WebAudio procedural sounds: plop on the cast, a reel click while reeling, the line scream, the
// snap, the catch chime and a few ambient touches. Everything is synthesised from oscillators and
// noise; no audio files, no network. The audio context is created on the first user gesture so
// autoplay policies never block the game.

let ctx = null;
let master = null;

/** Lazily build the shared audio context and master gain (call on a user gesture). */
export function ensureAudio() {
  if (ctx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

function now() {
  return ctx.currentTime;
}

function tone(freq, start, dur, type = 'sine', vol = 0.3, glideTo = null) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function noise(start, dur, vol = 0.3, filterFreq = 3000) {
  if (!ctx) return;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  src.start(start);
}

/** Play one named sound effect. Safe to call from any phase. */
export function play(name) {
  if (!ctx) return;
  const t = now();
  switch (name) {
    case 'cast': {
      // A swish and a distant plop.
      noise(t, 0.25, 0.12, 1800);
      tone(300, t + 0.18, 0.35, 'sine', 0.16, 90);
      tone(120, t + 0.45, 0.06, 'sine', 0.2);
      break;
    }
    case 'plop': {
      tone(180, t, 0.08, 'sine', 0.25, 70);
      tone(90, t + 0.02, 0.1, 'sine', 0.18, 45);
      break;
    }
    case 'bite': {
      // Two quick watery plinks.
      tone(720, t, 0.07, 'triangle', 0.2, 940);
      tone(940, t + 0.09, 0.09, 'triangle', 0.2, 1400);
      noise(t, 0.12, 0.1, 2400);
      break;
    }
    case 'hook': {
      tone(220, t, 0.12, 'square', 0.16, 330);
      tone(330, t + 0.1, 0.16, 'square', 0.16, 220);
      break;
    }
    case 'reel': {
      // A woodpecker tick while reeling.
      tone(700, t, 0.02, 'square', 0.07, 800);
      break;
    }
    case 'run': {
      // The line scream: a high wavering tone while the fish runs hard.
      tone(1600, t, 0.35, 'sawtooth', 0.07, 1200);
      break;
    }
    case 'snap': {
      noise(t, 0.1, 0.5, 5200);
      tone(500, t, 0.12, 'square', 0.12, 120);
      break;
    }
    case 'catch': {
      // A little rising arpeggio.
      tone(523, t, 0.16, 'triangle', 0.18);
      tone(659, t + 0.14, 0.16, 'triangle', 0.18);
      tone(784, t + 0.28, 0.3, 'triangle', 0.2);
      break;
    }
    case 'coin': {
      tone(988, t, 0.09, 'square', 0.1);
      tone(1319, t + 0.08, 0.12, 'square', 0.1);
      break;
    }
    case 'ui': {
      tone(440, t, 0.05, 'sine', 0.12, 520);
      break;
    }
    case 'deny': {
      tone(180, t, 0.14, 'square', 0.14, 140);
      break;
    }
    case 'clicks': {
      // A reel handle click: short percussion.
      tone(420, t, 0.03, 'square', 0.1, 380);
      break;
    }
    default:
      break;
  }
}

/** A tiny screen-reader-friendly label for audio status (not shown visually). */
export function audioStatus() {
  return ctx ? 'audio on' : 'audio off';
}