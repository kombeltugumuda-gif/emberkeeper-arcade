// Screenshot staging behind ?shot=start|play|wave|end. Each scene plays the
// real rules forward from a fresh world for a fixed time, steered by a pilot
// that weighs every ember by its payoff against the risk of the nearest wisp,
// so every frame is what a short game really looks like — and the same seed
// always gives the same frame.
import { ARENA, KEEPER, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 30;
const WAVE_SECONDS = 75;
const END_CHASE_SECONDS = 120;
const END_IDLE_SECONDS = 480;

/** Chase the nearest ember, flee the nearest wisp when it gets close, and dash
 *  away when a wisp is about to touch the keeper. The pilot keeps one target
 *  per step — the nearest ember — because ranking embers by payoff flips the
 *  choice between two nearly-equal embers and the keeper hovers between them,
 *  reaching neither. Returns the move and whether to dash this step. */
function createPilot() {
  return function pilot(state, cautious) {
    const k = state.keeper;
    let ember = null;
    let emberDist = Infinity;
    for (const e of state.embers) {
      const d = Math.hypot(e.x - k.x, e.y - k.y);
      if (d < emberDist) { emberDist = d; ember = e; }
    }
    let move = { x: 0, y: 0 };
    if (ember) {
      const dx = ember.x - k.x;
      const dy = ember.y - k.y;
      const len = Math.hypot(dx, dy) || 1;
      move = { x: dx / len, y: dy / len };
    }
    let threat = null;
    let threatDist = Infinity;
    for (const w of state.wisps) {
      const d = Math.hypot(w.x - k.x, w.y - k.y);
      if (d < threatDist) { threatDist = d; threat = w; }
    }
    let dash = false;
    const fleeAt = cautious ? 190 : 130;
    if (threat && threatDist < fleeAt) {
      const dx = k.x - threat.x;
      const dy = k.y - threat.y;
      const len = Math.hypot(dx, dy) || 1;
      move = { x: dx / len, y: dy / len };
      // Dash out when the wisp is nearly on top of the keeper and the dash
      // is ready: the dash also grants a brief shield.
      if (threatDist < 85 && k.dashReadyIn <= 0) dash = true;
    }
    // No wall margin here: the world already clamps the keeper inside the
    // arena, and a margin that pushes the keeper away from the bottom edge
    // fights the chase whenever an ember sits near that edge.
    const len = Math.hypot(move.x, move.y) || 1;
    return { move: { x: move.x / len, y: move.y / len }, dash };
  };
}

function simulate(world, seconds, cautious) {
  const pilot = createPilot();
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const { move, dash } = pilot(world.state, cautious);
    const events = world.step(STEP, move, dash, null);
    if (events.includes('over')) return true;
  }
  return false;
}

/** Play the cautious pilot for up to `seconds`; if it dies, retry shorter. */
function playOut(world, seconds) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    world.reset();
    const over = simulate(world, seconds, true);
    if (!over) return;
    seconds = Math.max(10, seconds - 15);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show. Unknown names stage the title.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playOut(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'wave') {
    playOut(world, WAVE_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'end') {
    // A careless pilot that only chases embers, then stands still once the
    // field gets crowded: the wisps catch it, as they catch any hurried
    // player, and the game ends with a real final score.
    const careless = createPilot();
    const chaseSteps = Math.floor(END_CHASE_SECONDS / STEP);
    for (let i = 0; i < chaseSteps; i += 1) {
      const { move, dash } = careless(world.state, false);
      const events = world.step(STEP, move, dash, null);
      if (events.includes('over')) break;
    }
    if (world.state.lives > 0) {
      const stillSteps = Math.floor(END_IDLE_SECONDS / STEP);
      for (let i = 0; i < stillSteps; i += 1) {
        const events = world.step(STEP, { x: 0, y: 0 }, false, null);
        if (events.includes('over')) break;
      }
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  for (let i = 0; i < Math.floor(START_SECONDS / STEP); i += 1) world.ambient(STEP);
  return { screen: SCREEN_TITLE, best: 0 };
}
