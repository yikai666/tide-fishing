// Mouse and keyboard. The mouse drives cast (hold to charge), hook (click in the bite window) and
// reel (hold while fighting); the keyboard mirrors it: Space starts a charge / releases it,
// E clicks in a bite window / holds to reel. `1`-`3` select spots, `B` opens the shop, `J` opens
// the journal, `Space` starts the next day, `R` restarts the cast. Everything also works through
// the HUD buttons (hud.js keeps the button list).
import { buttonAt } from './hud.js';
import { shopItemAt, buyItem } from './shop.js';
import { ensureAudio } from './audio.js';

export const MODE = {
  POINTER: 'pointer',
  KEYBOARD: 'keyboard',
};

export function createInput(game, canvas) {
  const input = {
    mode: MODE.POINTER,
    held: false, // left button or Space held
    hover: { x: 0, y: 0 },
  };

  function pointerPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 800,
    };
  }

  function press() {
    ensureAudio();
    input.mode = MODE.POINTER;
    input.held = true;
  }

  function release() {
    input.held = false;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    const pos = pointerPos(event);
    input.hover = pos;
    if (game.state.screen === 'shop') {
      const item = shopItemAt(pos.x, pos.y);
      if (item) buyItem(game, item.slot, item.key);
      return;
    }
    const button = buttonAt(pos.x, pos.y);
    if (button) {
      handleButton(game, button);
      return;
    }
    press();
    game.startCharge();
  });

  canvas.addEventListener('pointermove', (event) => {
    input.hover = pointerPos(event);
  });

  window.addEventListener('pointerup', (event) => {
    if (event.button !== 0) return;
    if (input.held) {
      release();
      game.releaseCharge();
    } else if (game.state.phase === 'bite') {
      // A click released over empty water inside the bite window tries the hook.
      const pos = pointerPos(event);
      const button = buttonAt(pos.x, pos.y);
      if (!button && game.state.screen !== 'shop') game.tryHook();
    }
  });

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    const phase = game.state.phase;
    const screen = game.state.screen;

    if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3') {
      const spot = ['reed', 'pier', 'channel'][Number(code.slice(-1)) - 1];
      event.preventDefault();
      game.setSpot(spot);
      return;
    }
    if (code === 'KeyB') {
      event.preventDefault();
      game.openShop();
      return;
    }
    if (code === 'KeyJ') {
      event.preventDefault();
      game.openJournal();
      return;
    }
    if (code === 'Space') {
      event.preventDefault();
      ensureAudio();
      input.mode = MODE.KEYBOARD;
      // Holding Space re-fires keydown; only the first press acts, the keyup releases.
      if (event.repeat) return;
      if (screen === 'journal') {
        game.nextDay();
      } else if (phase === 'landed') {
        game.dismissCard();
      } else if (phase === 'idle' || phase === 'missed' || phase === 'snapped') {
        input.held = true;
        game.startCharge();
      } else if (phase === 'charge') {
        input.held = false;
        game.releaseCharge();
      } else if (phase === 'bite') {
        game.tryHook();
      } else if (phase === 'fight') {
        input.held = true;
      }
      return;
    }
    if (code === 'KeyR') {
      event.preventDefault();
      if (phase === 'soak' || phase === 'flight') game.cancelCast();
      else if (screen === 'journal') game.nextDay();
      else if (phase === 'idle' || phase === 'missed' || phase === 'snapped') {
        if (game.buyRestock()) {
          // Restock also clears a lingering miss state for a fresh cast.
          game.state.phase = 'idle';
        }
      }
      return;
    }
    if (code === 'KeyE' && phase === 'bite') {
      event.preventDefault();
      game.tryHook();
      return;
    }
    if (code === 'KeyE' && phase === 'fight') {
      event.preventDefault();
      input.held = true;
    }
    if (code === 'Escape' && screen === 'shop') {
      event.preventDefault();
      game.openShop();
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.code === 'Space' || event.code === 'KeyE') {
      const wasHeld = input.held;
      input.held = false;
      if (game.state.phase === 'charge') game.releaseCharge();
      else if (game.state.phase === 'fight' && wasHeld) {
        // Releasing the reel: tension starts to fall.
      }
    }
  });

  window.addEventListener('blur', () => {
    // Let go of everything on blur (a key released while hidden never sends keyup): the held
    // button stops reeling, and a stuck charge releases so the game is never soft-locked.
    input.held = false;
    if (game.state.phase === 'charge') game.releaseCharge();
  });

  return input;
}

function handleButton(game, button) {
  switch (button.kind) {
    case 'spot':
      game.setSpot(button.key);
      break;
    case 'shop':
      game.openShop();
      break;
    case 'journal':
      game.openJournal();
      break;
    case 'nextday':
      if (game.state.screen === 'journal') game.nextDay();
      else if (game.state.phase === 'landed') game.dismissCard();
      break;
    case 'restock':
      if (game.state.phase === 'idle' || game.state.phase === 'missed' || game.state.phase === 'snapped') {
        game.buyRestock();
      }
      break;
    case 'bait':
      if (game.state.phase === 'idle' || game.state.phase === 'missed' || game.state.phase === 'snapped') {
        game.buyRestock();
      }
      break;
    default:
      break;
  }
}