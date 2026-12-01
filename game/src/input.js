// Keyboard and pointer input. Held keys give a movement vector; one-shot
// presses (confirm, gather, eat, build, pause) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost and
// never counted twice. The pointer gives an aim point in field coordinates.

export const ACTION_CONFIRM = 1;
export const ACTION_GATHER = 2;
export const ACTION_EAT = 4;
export const ACTION_FIRE = 8;
export const ACTION_WALL = 16;
export const ACTION_PAUSE = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const GATHER = new Set(['KeyE']);
const EAT = new Set(['KeyF', 'KeyQ']);
const FIRE = new Set(['KeyC']);
const WALL = new Set(['KeyV']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let aimX = 0;
  let aimY = 0;
  let aimSeen = false;

  function press(event, flag) {
    if (!event.repeat) actions |= flag;
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) press(event, ACTION_CONFIRM);
    else if (GATHER.has(event.code)) press(event, ACTION_GATHER);
    else if (EAT.has(event.code)) press(event, ACTION_EAT);
    else if (FIRE.has(event.code)) press(event, ACTION_FIRE);
    else if (WALL.has(event.code)) press(event, ACTION_WALL);
    else if (PAUSE.has(event.code)) press(event, ACTION_PAUSE);
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });

  function fieldPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const point = fieldPoint(event);
    aimX = point.x;
    aimY = point.y;
    aimSeen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = fieldPoint(event);
    aimX = point.x;
    aimY = point.y;
    aimSeen = true;
    // A click is a swing: gather what is under the axe, or strike a wolf.
    actions |= ACTION_CONFIRM | ACTION_GATHER;
  });

  return {
    /** Normalised movement vector {x, y}, each in -1..1. */
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Where the pointer last was, in field coordinates (null until moved). */
    aim() {
      return aimSeen ? { x: aimX, y: aimY } : null;
    },
  };
}
