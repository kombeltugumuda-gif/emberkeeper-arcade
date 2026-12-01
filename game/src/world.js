// The rules of EMBERKEEPER. A lantern keeper gathers embers in a dark hollow
// while shadow wisps close in: gather fast to build a streak, dash through
// danger, and survive each wave. Every wave adds wisps and speed, clearing one
// pays a bonus, and a touch costs a flame.
import { ARENA, BEST_KEY, COMBO, EMBER, FLAMES, HEART, HUD_H, KEEPER, MAX_FLAMES, SUN_EMBER, WAVE_BONUS, WAVE_QUOTA, WISP } from './config.js';

/** One bit per thing the loop may want a sound or a banner for. */
export const EV = {
  none: 0,
  pickup: 1,
  sun: 2,
  heart: 4,
  hit: 8,
  wave: 16,
  over: 32,
  dash: 64,
};

const TAU = Math.PI * 2;

function gap(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A point inside the arena, at least `minDist` from the keeper. */
function openSpot(random, player, minDist) {
  for (let tries = 0; tries < 12; tries += 1) {
    const x = random.range(24, ARENA.width - 24);
    const y = random.range(HUD_H + 24, ARENA.height - 24);
    if (gap(x, y, player.x, player.y) >= minDist) return { x, y };
  }
  return { x: random.range(24, ARENA.width - 24), y: random.range(HUD_H + 24, ARENA.height - 24) };
}

export function createWorld(random) {
  const state = fresh();

  function fresh() {
    return {
      score: 0,
      lives: FLAMES,
      wave: 1,
      gathered: 0,
      combo: 0,
      comboTimer: 0,
      bestCombo: 0,
      time: 0,
      emberTimer: 0,
      wispTimer: 1.2,
      sunTimer: SUN_EMBER.spawnEvery,
      heartTimer: HEART.spawnEvery,
      banner: 0,
      bannerText: '',
      shake: 0,
      flash: 0,
      player: {
        x: ARENA.width / 2,
        y: ARENA.height / 2 + 60,
        vx: 0,
        vy: 0,
        faceX: 0,
        faceY: -1,
        grace: 0,
        dashTime: 0,
        dashCooldown: 0,
        dashX: 0,
        dashY: 0,
        trail: [],
      },
      embers: [],
      wisps: [],
      suns: [],
      hearts: [],
      particles: [],
      floaters: [],
      stars: [],
    };
  }

  function showBanner(text, seconds = 2.0) {
    state.bannerText = text;
    state.banner = seconds;
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, TAU);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: random.range(0.3, 0.7),
        maxLife: 0.7,
        size: random.range(2, 5),
        colour,
      });
    }
  }

  function floater(x, y, text, colour) {
    state.floaters.push({ x, y, text, colour, life: 1.1, maxLife: 1.1 });
  }

  /** Score points, multiplied by the streak, and float the gain on screen. */
  function grant(points, x, y, label) {
    const gained = points * Math.max(1, state.combo);
    state.score += gained;
    floater(x, y - 14, `+${gained}${label ? ` ${label}` : ''}`, '#ffd76a');
    return gained;
  }

  function spawnEmber() {
    const at = openSpot(random, state.player, 90);
    state.embers.push({
      x: at.x, y: at.y,
      radius: EMBER.radius,
      phase: random.range(0, TAU),
      driftX: random.range(-EMBER.drift, EMBER.drift),
      driftY: random.range(-EMBER.drift, EMBER.drift),
    });
  }

  function spawnWisp() {
    const edge = random.int(0, 3);
    let x;
    let y;
    if (edge === 0) { x = random.range(0, ARENA.width); y = HUD_H + 8; }
    else if (edge === 1) { x = random.range(0, ARENA.width); y = ARENA.height - 8; }
    else if (edge === 2) { x = 8; y = random.range(HUD_H + 8, ARENA.height - 8); }
    else { x = ARENA.width - 8; y = random.range(HUD_H + 8, ARENA.height - 8); }
    state.wisps.push({
      x, y,
      radius: WISP.radius,
      vx: 0,
      vy: 0,
      speed: WISP.baseSpeed + WISP.speedPerWave * (state.wave - 1) + random.range(-8, 14),
      wobblePhase: random.range(0, TAU),
      wobbleSpeed: random.range(1.2, 2.4),
    });
  }

  function spawnSun() {
    const at = openSpot(random, state.player, 140);
    state.suns.push({ x: at.x, y: at.y, radius: SUN_EMBER.radius, life: SUN_EMBER.lifetime, phase: random.range(0, TAU) });
  }

  function spawnHeart() {
    const at = openSpot(random, state.player, 140);
    state.hearts.push({ x: at.x, y: at.y, radius: HEART.radius, life: HEART.lifetime, phase: random.range(0, TAU) });
  }

  /** A touch costs a flame, breaks the streak and shakes the screen. */
  function loseFlame() {
    state.lives -= 1;
    state.player.grace = KEEPER.graceAfterHit;
    state.combo = 0;
    state.comboTimer = 0;
    state.shake = 0.45;
    state.flash = 0.35;
    burst(state.player.x, state.player.y, '#ff5d73', 26, 260);
    return state.lives <= 0 ? EV.over : EV.hit;
  }

  function movePlayer(dt, move, dash, pointer) {
    const p = state.player;
    let events = EV.none;
    if (dash && p.dashCooldown <= 0 && p.dashTime <= 0) {
      let dx = move.x;
      let dy = move.y;
      if (dx === 0 && dy === 0 && pointer && pointer.inside) {
        dx = pointer.x - p.x;
        dy = pointer.y - p.y;
      }
      if (dx === 0 && dy === 0) { dx = p.faceX; dy = p.faceY; }
      const len = Math.hypot(dx, dy) || 1;
      p.dashX = dx / len;
      p.dashY = dy / len;
      p.dashTime = KEEPER.dashTime;
      p.dashCooldown = KEEPER.dashCooldown;
      p.grace = Math.max(p.grace, KEEPER.dashTime + 0.08);
      events |= EV.dash;
    }
    if (p.dashTime > 0) {
      p.dashTime -= dt;
      p.vx = p.dashX * KEEPER.dashSpeed;
      p.vy = p.dashY * KEEPER.dashSpeed;
    } else {
      p.vx = move.x * KEEPER.speed;
      p.vy = move.y * KEEPER.speed;
      if (move.x !== 0 || move.y !== 0) {
        p.faceX = move.x;
        p.faceY = move.y;
      }
    }
    p.x = Math.min(ARENA.width - KEEPER.radius, Math.max(KEEPER.radius, p.x + p.vx * dt));
    p.y = Math.min(ARENA.height - KEEPER.radius, Math.max(HUD_H + KEEPER.radius, p.y + p.vy * dt));
    p.trail.unshift({ x: p.x, y: p.y });
    if (p.trail.length > KEEPER.trail) p.trail.pop();
    return events;
  }

  function tickSpawns(dt) {
    state.emberTimer -= dt;
    if (state.emberTimer <= 0 && state.embers.length < EMBER.onField) {
      spawnEmber();
      state.emberTimer = EMBER.spawnEvery;
    }
    const wanted = Math.min(WISP.maxCount, WISP.startCount + WISP.perWave * (state.wave - 1));
    state.wispTimer -= dt;
    if (state.wispTimer <= 0 && state.wisps.length < wanted) {
      spawnWisp();
      state.wispTimer = Math.max(0.7, WISP.spawnEvery - state.wave * 0.12);
    }
    state.sunTimer -= dt;
    if (state.sunTimer <= 0) {
      spawnSun();
      state.sunTimer = SUN_EMBER.spawnEvery;
    }
    state.heartTimer -= dt;
    if (state.heartTimer <= 0) {
      if (state.lives < MAX_FLAMES) spawnHeart();
      state.heartTimer = HEART.spawnEvery;
    }
  }

  function gatherEmbers(dt) {
    const p = state.player;
    let events = EV.none;
    for (let i = state.embers.length - 1; i >= 0; i -= 1) {
      const e = state.embers[i];
      e.phase += dt * 2;
      e.x += Math.sin(e.phase) * e.driftX * dt * 0.2;
      e.y += Math.cos(e.phase * 0.8) * e.driftY * dt * 0.2;
      if (gap(e.x, e.y, p.x, p.y) >= e.radius + KEEPER.radius) continue;
      state.embers.splice(i, 1);
      state.combo = Math.min(COMBO.max, state.combo + 1);
      state.comboTimer = COMBO.window;
      state.bestCombo = Math.max(state.bestCombo, state.combo);
      grant(EMBER.value, e.x, e.y, state.combo > 1 ? `x${state.combo}` : '');
      burst(e.x, e.y, '#ffcf4d', 10, 160);
      state.gathered += 1;
      events |= EV.pickup;
      if (state.gathered % WAVE_QUOTA === 0) {
        state.wave += 1;
        const bonus = WAVE_BONUS * state.wave;
        state.score += bonus;
        floater(ARENA.width / 2, ARENA.height / 2 + 40, `WAVE BONUS +${bonus}`, '#ffd76a');
        showBanner(`WAVE ${state.wave}`);
        events |= EV.wave;
      }
    }
    return events;
  }

  function gatherSpecials(dt) {
    const p = state.player;
    let events = EV.none;
    for (let i = state.suns.length - 1; i >= 0; i -= 1) {
      const s = state.suns[i];
      s.life -= dt;
      s.phase += dt * 3;
      if (s.life <= 0) { state.suns.splice(i, 1); continue; }
      if (gap(s.x, s.y, p.x, p.y) < s.radius + KEEPER.radius) {
        state.suns.splice(i, 1);
        grant(SUN_EMBER.value, s.x, s.y, 'SUN!');
        burst(s.x, s.y, '#fff3b0', 22, 240);
        events |= EV.sun;
      }
    }
    for (let i = state.hearts.length - 1; i >= 0; i -= 1) {
      const h = state.hearts[i];
      h.life -= dt;
      h.phase += dt * 3;
      if (h.life <= 0) { state.hearts.splice(i, 1); continue; }
      if (gap(h.x, h.y, p.x, p.y) < h.radius + KEEPER.radius) {
        state.hearts.splice(i, 1);
        state.lives = Math.min(MAX_FLAMES, state.lives + 1);
        floater(h.x, h.y - 14, '+1 FLAME', '#ff8fa3');
        burst(h.x, h.y, '#ff8fa3', 16, 200);
        events |= EV.heart;
      }
    }
    return events;
  }

  /** Wisps hunt the keeper, but they steer with a limited turn rate and a
   *  wobble, so their path stays readable and a quick keeper can break away:
   *  every death has a clear reason, and none feels cheap. */
  function huntWisps(dt) {
    const p = state.player;
    for (const w of state.wisps) {
      w.wobblePhase += dt * w.wobbleSpeed;
      const dx = p.x - w.x;
      const dy = p.y - w.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len;
      const py = dx / len;
      const wob = Math.sin(w.wobblePhase) * WISP.wobble;
      const wantX = (dx / len) * w.speed + px * wob * 30;
      const wantY = (dy / len) * w.speed + py * wob * 30;
      const turn = 1 - Math.exp(-2.0 * dt);
      w.vx += (wantX - w.vx) * turn;
      w.vy += (wantY - w.vy) * turn;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      if (p.grace <= 0 && gap(w.x, w.y, p.x, p.y) < w.radius + KEEPER.radius - 4) {
        return loseFlame();
      }
    }
    return EV.none;
  }

  function tickFx(dt) {
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) state.floaters.splice(i, 1);
    }
  }

  /** One fixed step of play. `move` is the normalised move vector, `dash` a dash request. */
  function step(dt, move, dash, pointer) {
    let events = EV.none;
    state.time += dt;
    const p = state.player;

    if (state.banner > 0) state.banner -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.flash > 0) state.flash -= dt;
    if (p.grace > 0) p.grace -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;

    // The streak ticks down; when it lapses the multiplier falls back to x1.
    if (state.combo > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.comboTimer = 0;
      }
    }

    events |= movePlayer(dt, move, dash, pointer);
    tickSpawns(dt);
    events |= gatherEmbers(dt);
    events |= gatherSpecials(dt);
    const hunted = huntWisps(dt);
    events |= hunted;
    if (hunted === EV.over) return events;
    tickFx(dt);
    return events;
  }

  /** The title screen's drift: embers float and wisps circle, but nothing can
   *  hurt the keeper — the menu is a diorama, not a game in progress. */
  function ambient(dt) {
    state.time += dt;
    state.emberTimer -= dt;
    if (state.emberTimer <= 0 && state.embers.length < 8) {
      const at = openSpot(random, state.player, 60);
      state.embers.push({
        x: at.x, y: at.y, radius: EMBER.radius, phase: random.range(0, TAU),
        driftX: random.range(-EMBER.drift, EMBER.drift),
        driftY: random.range(-EMBER.drift, EMBER.drift),
      });
      state.emberTimer = 0.8;
    }
    for (const e of state.embers) {
      e.phase += dt * 2;
      e.x += Math.sin(e.phase) * e.driftX * dt * 0.2;
      e.y += Math.cos(e.phase * 0.8) * e.driftY * dt * 0.2;
    }
    while (state.wisps.length < 3) spawnWisp();
    for (const w of state.wisps) {
      w.wobblePhase += dt * w.wobbleSpeed;
      const cx = ARENA.width / 2;
      const cy = (HUD_H + ARENA.height) / 2;
      const angle = state.time * 0.25 + w.wobblePhase;
      w.x = cx + Math.cos(angle) * 300;
      w.y = cy + Math.sin(angle) * 170;
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
  }

  return {
    state,
    reset() {
      const stars = state.stars;
      Object.assign(state, fresh());
      state.stars = stars;
    },
    /** Build the fixed starfield once per world so it never flickers between frames. */
    seedStars() {
      state.stars = [];
      for (let i = 0; i < 110; i += 1) {
        state.stars.push({
          x: random.range(0, ARENA.width),
          y: random.range(0, ARENA.height),
          size: random.range(0.6, 2.2),
          phase: random.range(0, TAU),
          speed: random.range(0.4, 1.6),
        });
      }
    },
    step,
    ambient,
    showBanner,
    burst,
    floater,
    get best() {
      try {
        return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
      } catch {
        return 0;
      }
    },
    saveBest(value) {
      try {
        window.localStorage.setItem(BEST_KEY, String(value));
      } catch {
        // Storage can be off: the best score then lasts this visit only.
      }
    },
  };
}
