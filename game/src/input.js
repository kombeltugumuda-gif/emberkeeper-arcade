// Keyboard and mouse, sampled fresh every frame. Arrows or WASD move, Space or
// a click dashes toward the pointer, Enter confirms, P pauses, R restarts,
// M mutes. A press is only ever reported once: the loop clears it each frame.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';
export const ACTION_DASH = 'dash';

// Each entry: [keys..., action] — one table drives both the lookup and the
// preventDefault list, so a new binding is one line here.
const ACTION_TABLE = [
  [['Enter', ' '], ACTION_CONFIRM],
  [['p', 'P', 'Escape'], ACTION_PAUSE],
  [['r', 'R'], ACTION_RESTART],
  [['m', 'M'], ACTION_MUTE],
];

const ACTION_KEYS = {};
for (const [keys, action] of ACTION_TABLE) {
  for (const key of keys) ACTION_KEYS[key] = action;
}

// Each entry: [keys..., dx, dy].
const MOVE_TABLE = [
  [['ArrowLeft', 'a', 'A'], -1, 0],
  [['ArrowRight', 'd', 'D'], 1, 0],
  [['ArrowUp', 'w', 'W'], 0, -1],
  [['ArrowDown', 's', 'S'], 0, 1],
];

const MOVE_KEYS = {};
for (const [keys, dx, dy] of MOVE_TABLE) {
  for (const key of keys) MOVE_KEYS[key] = [dx, dy];
}

export function createInput(canvas) {
  const down = new Set();
  const tapped = new Set();
  const pointer = { x: 0, y: 0, inside: false };
  let dashArmed = false;

  function trackKey(event) {
    const key = event.key;
    if (MOVE_KEYS[key] || ACTION_KEYS[key] || key === ' ') event.preventDefault();
    if (event.repeat) return;
    down.add(key);
    tapped.add(key);
    if (key === ' ') dashArmed = true;
  }

  function releaseKey(event) {
    down.delete(event.key);
  }

  function forgetKeys() {
    down.clear();
  }

  function trackPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    pointer.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    pointer.inside = true;
  }

  function pressPointer(event) {
    trackPointer(event);
    dashArmed = true;
    tapped.add('__click__');
  }

  // One table wires every listener, so a new binding is one row here.
  const bindings = [
    [window, 'keydown', trackKey],
    [window, 'keyup', releaseKey],
    [window, 'blur', forgetKeys],
    [canvas, 'pointermove', trackPointer],
    [canvas, 'pointerdown', pressPointer],
  ];
  for (const [target, event, handler] of bindings) target.addEventListener(event, handler);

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
