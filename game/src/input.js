// Keyboard and mouse, sampled fresh every frame. Arrows or WASD move, Space or
// a click dashes toward the pointer, Enter confirms, P pauses, R restarts,
// M mutes. A press is only ever reported once: the loop clears it each frame.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';
export const ACTION_DASH = 'dash';

const ACTION_KEYS = {
  Enter: ACTION_CONFIRM,
  ' ': ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  r: ACTION_RESTART,
  R: ACTION_RESTART,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
};

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  a: [-1, 0],
  A: [-1, 0],
  ArrowRight: [1, 0],
  d: [1, 0],
  D: [1, 0],
  ArrowUp: [0, -1],
  w: [0, -1],
  W: [0, -1],
  ArrowDown: [0, 1],
  s: [0, 1],
  S: [0, 1],
};

export function createInput(canvas) {
  const down = new Set();
  const tapped = new Set();
  const pointer = { x: 0, y: 0, inside: false };
  let dashArmed = false;

  function onKeyDown(event) {
    const key = event.key;
    if (MOVE_KEYS[key] || ACTION_KEYS[key] || key === ' ') event.preventDefault();
    if (event.repeat) return;
    down.add(key);
    tapped.add(key);
    if (key === ' ') dashArmed = true;
  }

  function onKeyUp(event) {
    down.delete(event.key);
  }

  function onBlur() {
    down.clear();
  }

  function onPointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    pointer.inside = true;
  }

  function onPointerDown(event) {
    onPointerMove(event);
    dashArmed = true;
    tapped.add('__click__');
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  return {
    pointer,
    /** Normalised move vector from the keys held down right now. */
    moveVector() {
      let x = 0;
      let y = 0;
      for (const key of down) {
        const vec = MOVE_KEYS[key];
        if (!vec) continue;
        x += vec[0];
        y += vec[1];
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    hasAction(action) {
      for (const key of tapped) {
        if (ACTION_KEYS[key] === action) return true;
      }
      if (action === ACTION_CONFIRM && tapped.has('__click__')) return true;
      if (action === ACTION_DASH && dashArmed) return true;
      return false;
    },
    takeDash() {
      const queued = dashArmed;
      dashArmed = false;
      return queued;
    },
    /** A click counts as a confirm too, so the mouse alone can start a run. */
    clicked() {
      return tapped.has('__click__');
    },
    endFrame() {
      tapped.clear();
      dashArmed = false;
    },
  };
}
