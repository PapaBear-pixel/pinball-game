// Keyboard, mouse and touch input. Held keys flip the flippers; one-shot presses (start,
// launch, pause) are queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice. The plunger is charged by holding Space (or the
// mouse) and launched by letting go.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const LEFT_FLIPPER = new Set(['KeyZ', 'ArrowLeft', 'KeyA']);
const RIGHT_FLIPPER = new Set(['Slash', 'ArrowRight', 'KeyD']);
const PLUNGER = new Set(['Space', 'Enter']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let leftFlipper = false;
  let rightFlipper = false;
  let charging = false;
  let launchQueued = false;
  let actions = 0;

  function pressPlunger() {
    charging = true;
  }

  function releasePlunger() {
    if (charging) {
      charging = false;
      launchQueued = true;
    }
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT_FLIPPER.has(event.code)) leftFlipper = true;
    else if (RIGHT_FLIPPER.has(event.code)) rightFlipper = true;
    else if (PLUNGER.has(event.code)) {
      if (!event.repeat) {
        pressPlunger();
        actions |= ACTION_CONFIRM;
      }
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_FLIPPER.has(event.code)) leftFlipper = false;
    else if (RIGHT_FLIPPER.has(event.code)) rightFlipper = false;
    else if (PLUNGER.has(event.code)) releasePlunger();
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    leftFlipper = false;
    rightFlipper = false;
    charging = false;
  });

  // Mouse and touch: the half of the table you press flips that flipper; pressing anywhere
  // also confirms (start, restart) and charges the plunger while held.
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    if (x < 640) leftFlipper = true;
    else rightFlipper = true;
    pressPlunger();
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    if (x < 640) leftFlipper = false;
    else rightFlipper = false;
    releasePlunger();
  });

  return {
    /** The flipper and plunger state the world reads every step. */
    state() {
      return { leftFlipper, rightFlipper, charging, launch: launchQueued };
    },
    /** Clear the one-shot launch request after the world has read it. */
    clearLaunch() {
      launchQueued = false;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
