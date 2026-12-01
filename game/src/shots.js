// Screenshot staging behind ?shot=start|play|wave|end. Each scene plays the
// real rules forward from a fresh world for a fixed time, steered by a pilot
// that chases the nearest ember and flees the nearest wisp, so every frame is
// what a short game really looks like — and the same seed always gives the
// same frame.
import { ARENA, KEEPER, STEP } from './config.js';
import { EV } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 30;
const WAVE_SECONDS = 75;
const END_CHASE_SECONDS = 120;
const END_IDLE_SECONDS = 480;

/** Steer at the nearest ember — a live sun ember first — and away from wisps. */
function pilot(state, cautious) {
  const p = state.player;
  // A sun ember is worth chasing only when no wisp is close: crossing the
  // field for one while hunted is how careless keepers die.
  let nearestWisp = Infinity;
  for (const w of state.wisps) {
    nearestWisp = Math.min(nearestWisp, Math.hypot(w.x - p.x, w.y - p.y));
  }
  let target = null;
  let targetDist = Infinity;
  if (nearestWisp > 240) {
    for (const s of state.suns) {
      if (s.life < 2) continue;
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (d < targetDist) { targetDist = d; target = s; }
    }
  }
  if (!target) {
    for (const e of state.embers) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < targetDist) { targetDist = d; target = e; }
    }
  }
  let move = { x: 0, y: 0 };
  if (target) {
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    move = { x: dx / len, y: dy / len };
  }
  // Flee the closest wisp when it gets near; a cautious pilot flees sooner.
  let threat = null;
  let threatDist = Infinity;
  for (const w of state.wisps) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < threatDist) { threatDist = d; threat = w; }
  }
  const fleeAt = cautious ? 190 : 130;
  if (threat && threatDist < fleeAt) {
    const dx = p.x - threat.x;
    const dy = p.y - threat.y;
    const len = Math.hypot(dx, dy) || 1;
    move = { x: dx / len, y: dy / len };
  }
  // Keep inside the field with a margin.
  if (p.x < 60) move.x = Math.max(move.x, 0.6);
  if (p.x > ARENA.width - 60) move.x = Math.min(move.x, -0.6);
  if (p.y < 110) move.y = Math.max(move.y, 0.6);
  if (p.y > ARENA.height - 60) move.y = Math.min(move.y, -0.6);
  const len = Math.hypot(move.x, move.y) || 1;
  return { x: move.x / len, y: move.y / len };
}

function simulate(world, seconds, cautious) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, pilot(world.state, cautious), false, null);
    if (events & EV.over) return true;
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
    const chaseSteps = Math.floor(END_CHASE_SECONDS / STEP);
    for (let i = 0; i < chaseSteps; i += 1) {
      const events = world.step(STEP, pilot(world.state, false), false, null);
      if (events & EV.over) break;
    }
    if (world.state.lives > 0) {
      const stillSteps = Math.floor(END_IDLE_SECONDS / STEP);
      for (let i = 0; i < stillSteps; i += 1) {
        const events = world.step(STEP, { x: 0, y: 0 }, false, null);
        if (events & EV.over) break;
      }
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  for (let i = 0; i < Math.floor(START_SECONDS / STEP); i += 1) world.ambient(STEP);
  return { screen: SCREEN_TITLE, best: 0 };
}
