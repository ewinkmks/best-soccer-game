// Keyboard and pointer input. Held keys give a steering direction; one-shot
// presses (shoot, pass, start, pause) are queued as flags and taken once by
// the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const SHOOT = new Set(['Space']);
const PASS = new Set(['KeyX', 'ShiftLeft', 'ShiftRight']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target, toLogical) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let shootHeld = false;
  let actions = 0;
  let mouseAim = null;
  let clickShoot = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SHOOT.has(event.code)) {
      if (!event.repeat) { shootHeld = true; actions |= ACTION_CONFIRM; }
      event.preventDefault();
      return;
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SHOOT.has(event.code)) shootHeld = false;
  });
  window.addEventListener('blur', () => {
    up = false; down = false; left = false; right = false; shootHeld = false;
  });
  // A click shoots toward the click: the loop turns it into a charged shot.
  target.addEventListener('pointerdown', (event) => {
    const aim = toLogical ? toLogical(event.clientX, event.clientY) : null;
    if (aim) {
      clickShoot = aim;
      mouseAim = aim;
    }
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    mouseAim = toLogical ? toLogical(event.clientX, event.clientY) : null;
  });

  return {
    /** Steering: x and y in -1..1, plus whether to sprint (auto, far from ball). */
    move() {
      return {
        x: (right ? 1 : 0) - (left ? 1 : 0),
        y: (down ? 1 : 0) - (up ? 1 : 0),
        sprinting: false,
      };
    },
    shootHeld() { return shootHeld; },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClickShoot() {
      const taken = clickShoot;
      clickShoot = null;
      return taken;
    },
    mouseAim() { return mouseAim; },
  };
}
