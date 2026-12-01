// EMBERKEEPER boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the renderer paints what is there. The game moves between four screens:
// title, play, paused and game over. A step returns the list of things that
// happened, so the loop can play the right sound for each one.
//
// ?seed=N fixes the field. ?shot=start|play|wave|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.2;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const world = createWorld(createRandom(seed));
world.seedStars();
const renderer = createRenderer(canvas);
const audio = createAudio();

function loadBest() {
  let best = 0;
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (raw !== null) best = Number(raw);
  } catch {
    best = 0;
  }
  return Number.isFinite(best) && best > 0 ? Math.floor(best) : 0;
}

/** Stage a screenshot scene, paint it twice, then flag it ready. */
function stageScene(name) {
  const scene = stageShot(name, world);
  window.__emberkeeper = {
    get state() { return world.state; },
    get screen() { return scene.screen; },
    get best() { return scene.best; },
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function playLoop() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = loadBest();
  let accumulator = 0;
  let last = performance.now();

  function beginRun() {
    world.reset();
    world.seedStars();
    world.showBanner('WAVE 1');
    screen = SCREEN_PLAY;
  }

  function finishRun() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      world.saveBest(best);
    }
    audio.over();
  }

  /** Play a sound for each thing the step reports. */
  function soundFor(events) {
    if (events.includes('pickup')) audio.pickup(world.state.streak);
    if (events.includes('sun')) audio.sun();
    if (events.includes('heart')) audio.heart();
    if (events.includes('hit')) audio.hit();
    if (events.includes('wave')) audio.wave();
    if (events.includes('dash')) audio.dash();
    if (events.includes('over')) finishRun();
  }

  /** One fixed step, by screen: title drifts, play runs, pause waits, over waits. */
  function advance(move, dash) {
    if (screen === SCREEN_TITLE) {
      // The title drifts: embers float and wisps circle behind the menu.
      world.ambient(STEP);
      if (input.hasAction(ACTION_CONFIRM)) {
        audio.unlock();
        beginRun();
      }
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (input.hasAction(ACTION_PAUSE)) {
        screen = SCREEN_PAUSED;
        return;
      }
      soundFor(world.step(STEP, move, dash, input.pointer));
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (input.hasAction(ACTION_PAUSE)) screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_OVER) {
      if (input.hasAction(ACTION_RESTART) || input.hasAction(ACTION_CONFIRM) || input.clicked()) {
        audio.unlock();
        beginRun();
      }
    }
  }

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed;

    const move = input.moveVector();
    const dash = input.takeDash();

    while (accumulator >= STEP) {
      accumulator -= STEP;
      advance(move, dash);
    }

    if (input.hasAction(ACTION_MUTE)) audio.toggleMute();
    renderer.draw(world.state, screen, best);
    input.endFrame();
    requestAnimationFrame(frame);
  }

  // A read-only handle for local testing: the live game can be driven and its
  // score, lives and screen read back from a headless browser.
  window.__emberkeeper = {
    get state() { return world.state; },
    get screen() { return screen; },
    get best() { return best; },
  };

  requestAnimationFrame(frame);
}

if (shot) stageScene(shot);
else playLoop();
