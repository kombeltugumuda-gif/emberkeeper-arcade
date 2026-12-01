// The rules of EMBERKEEPER, second draft. A lantern keeper gathers embers in
// a dark hollow while shadow wisps close in: gather fast to build a streak,
// dash through danger, and survive each wave. Clearing a wave pays a bonus;
// every wave adds wisps and speed; a touch costs a flame. A step returns the
// list of things that happened ('pickup', 'sun', 'heart', 'hit', 'wave',
// 'over', 'dash') so the loop can play the right sounds.
import { ARENA, BEST_KEY, COMBO, EMBER, FLAMES, HEART, HUD_H, KEEPER, MAX_FLAMES, SUN_EMBER, WAVE_BONUS, WAVE_QUOTA, WISP } from './config.js';

const TAU = Math.PI * 2;

/** Distance between two points. */
function between(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Pick a point on a ring around the keeper, clamped inside the arena. */
function ringSpot(random, keeper, inner, outer) {
  const angle = random.range(0, TAU);
  const dist = random.range(inner, outer);
  const x = Math.min(ARENA.width - 24, Math.max(24, keeper.x + Math.cos(angle) * dist));
  const y = Math.min(ARENA.height - 24, Math.max(HUD_H + 24, keeper.y + Math.sin(angle) * dist));
  return { x, y };
}

/** A point well away from the keeper, tried a few times, then taken as-is. */
function farSpot(random, keeper, minDist) {
  for (let tries = 0; tries < 12; tries += 1) {
    const at = ringSpot(random, keeper, minDist, 520);
    if (between(at.x, at.y, keeper.x, keeper.y) >= minDist) return at;
  }
  return ringSpot(random, keeper, minDist, 520);
}

export function createWorld(random) {
  const state = newState();

  function newState() {
    return {
      score: 0,
      lives: FLAMES,
      wave: 1,
      collected: 0,
      streak: 0,
      streakLeft: 0,
      bestStreak: 0,
      time: 0,
      emberIn: 0,
      wispIn: 1.2,
      sunIn: SUN_EMBER.spawnEvery,
      heartIn: HEART.spawnEvery,
      bannerT: 0,
      bannerLabel: '',
      tremor: 0,
      hitFlash: 0,
      keeper: {
        x: ARENA.width / 2,
        y: ARENA.height / 2 + 60,
        vx: 0,
        vy: 0,
        lookX: 0,
        lookY: -1,
        shield: 0,
        dashLeft: 0,
        dashReadyIn: 0,
        dashX: 0,
        dashY: 0,
        wake: [],
      },
      embers: [],
      wisps: [],
      suns: [],
      hearts: [],
      sparks: [],
      labels: [],
      stars: [],
    };
  }

  function banner(text, seconds = 2.0) {
    state.bannerLabel = text;
    state.bannerT = seconds;
  }

  function sparks(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, TAU);
      const v = random.range(speed * 0.3, speed);
      state.sparks.push({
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

  function label(x, y, text, colour) {
    state.labels.push({ x, y, text, colour, life: 1.1, maxLife: 1.1 });
  }

  /** Score points, multiplied by the streak, and float the gain on screen. */
  function scorePoints(points, x, y, tag) {
    const gained = points * Math.max(1, state.streak);
    state.score += gained;
    label(x, y - 14, `+${gained}${tag ? ` ${tag}` : ''}`, '#ffd76a');
    return gained;
  }

  function dropEmber() {
    const at = farSpot(random, state.keeper, 90);
    state.embers.push({
      x: at.x, y: at.y,
      radius: EMBER.radius,
      phase: random.range(0, TAU),
      driftX: random.range(-EMBER.drift, EMBER.drift),
      driftY: random.range(-EMBER.drift, EMBER.drift),
    });
  }

  function dropWisp() {
    // Pick a side, then a point along it, and let the wisp drift in from there.
    const side = random.int(0, 3);
    const along = random.range(0, 1);
    let x;
    let y;
    if (side === 0) { x = along * ARENA.width; y = HUD_H + 8; }
    else if (side === 1) { x = along * ARENA.width; y = ARENA.height - 8; }
    else if (side === 2) { x = 8; y = HUD_H + 8 + along * (ARENA.height - HUD_H - 16); }
    else { x = ARENA.width - 8; y = HUD_H + 8 + along * (ARENA.height - HUD_H - 16); }
    state.wisps.push({
      x, y,
      radius: WISP.radius,
      vx: 0,
      vy: 0,
      speed: WISP.baseSpeed + WISP.speedPerWave * (state.wave - 1) + random.range(-8, 14),
      sway: random.range(0, TAU),
      swayRate: random.range(1.2, 2.4),
    });
  }

  function dropSun() {
    const at = farSpot(random, state.keeper, 140);
    state.suns.push({ x: at.x, y: at.y, radius: SUN_EMBER.radius, life: SUN_EMBER.lifetime, phase: random.range(0, TAU) });
  }

  function dropHeart() {
    const at = farSpot(random, state.keeper, 140);
    state.hearts.push({ x: at.x, y: at.y, radius: HEART.radius, life: HEART.lifetime, phase: random.range(0, TAU) });
  }

  /** A touch costs a flame, breaks the streak and shakes the screen. */
  function takeHit() {
    state.lives -= 1;
    state.keeper.shield = KEEPER.graceAfterHit;
    state.streak = 0;
    state.streakLeft = 0;
    state.tremor = 0.45;
    state.hitFlash = 0.35;
    sparks(state.keeper.x, state.keeper.y, '#ff5d73', 26, 260);
    return state.lives <= 0 ? 'over' : 'hit';
  }

  /** Move the keeper; a dash bursts toward the keys, the pointer, or the way
   *  the keeper already faces. Returns 'dash' when a dash starts. */
  function moveKeeper(dt, move, dash, pointer) {
    const k = state.keeper;
    if (dash && k.dashReadyIn <= 0 && k.dashLeft <= 0) {
      let dx = move.x;
      let dy = move.y;
      if (dx === 0 && dy === 0 && pointer && pointer.inside) {
        dx = pointer.x - k.x;
        dy = pointer.y - k.y;
      }
      if (dx === 0 && dy === 0) { dx = k.lookX; dy = k.lookY; }
      const len = Math.hypot(dx, dy) || 1;
      k.dashX = dx / len;
      k.dashY = dy / len;
      k.dashLeft = KEEPER.dashTime;
      k.dashReadyIn = KEEPER.dashCooldown;
      k.shield = Math.max(k.shield, KEEPER.dashTime + 0.08);
      return 'dash';
    }
    if (k.dashLeft > 0) {
      k.dashLeft -= dt;
      k.vx = k.dashX * KEEPER.dashSpeed;
      k.vy = k.dashY * KEEPER.dashSpeed;
    } else {
      k.vx = move.x * KEEPER.speed;
      k.vy = move.y * KEEPER.speed;
      if (move.x !== 0 || move.y !== 0) {
        k.lookX = move.x;
        k.lookY = move.y;
      }
    }
    k.x = Math.min(ARENA.width - KEEPER.radius, Math.max(KEEPER.radius, k.x + k.vx * dt));
    k.y = Math.min(ARENA.height - KEEPER.radius, Math.max(HUD_H + KEEPER.radius, k.y + k.vy * dt));
    k.wake.unshift({ x: k.x, y: k.y });
    if (k.wake.length > KEEPER.trail) k.wake.pop();
    return null;
  }

  function spawnTick(dt) {
    state.emberIn -= dt;
    if (state.emberIn <= 0 && state.embers.length < EMBER.onField) {
      dropEmber();
      state.emberIn = EMBER.spawnEvery;
    }
    const wanted = Math.min(WISP.maxCount, WISP.startCount + WISP.perWave * (state.wave - 1));
    state.wispIn -= dt;
    if (state.wispIn <= 0 && state.wisps.length < wanted) {
      dropWisp();
      state.wispIn = Math.max(0.7, WISP.spawnEvery - state.wave * 0.12);
    }
    state.sunIn -= dt;
    if (state.sunIn <= 0) {
      dropSun();
      state.sunIn = SUN_EMBER.spawnEvery;
    }
    state.heartIn -= dt;
    if (state.heartIn <= 0) {
      if (state.lives < MAX_FLAMES) dropHeart();
      state.heartIn = HEART.spawnEvery;
    }
  }

  function collectEmbers(dt, done) {
    const k = state.keeper;
    for (let i = state.embers.length - 1; i >= 0; i -= 1) {
      const e = state.embers[i];
      e.phase += dt * 2;
      e.x += Math.sin(e.phase) * e.driftX * dt * 0.2;
      e.y += Math.cos(e.phase * 0.8) * e.driftY * dt * 0.2;
      if (between(e.x, e.y, k.x, k.y) >= e.radius + KEEPER.radius) continue;
      state.embers.splice(i, 1);
      state.streak = Math.min(COMBO.max, state.streak + 1);
      state.streakLeft = COMBO.window;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      scorePoints(EMBER.value, e.x, e.y, state.streak > 1 ? `x${state.streak}` : '');
      sparks(e.x, e.y, '#ffcf4d', 10, 160);
      state.collected += 1;
      done.push('pickup');
      if (state.collected % WAVE_QUOTA === 0) {
        state.wave += 1;
        const bonus = WAVE_BONUS * state.wave;
        state.score += bonus;
        label(ARENA.width / 2, ARENA.height / 2 + 40, `WAVE BONUS +${bonus}`, '#ffd76a');
        banner(`WAVE ${state.wave}`);
        done.push('wave');
      }
    }
  }

  function collectSpecials(dt, done) {
    const k = state.keeper;
    for (let i = state.suns.length - 1; i >= 0; i -= 1) {
      const s = state.suns[i];
      s.life -= dt;
      s.phase += dt * 3;
      if (s.life <= 0) { state.suns.splice(i, 1); continue; }
      if (between(s.x, s.y, k.x, k.y) < s.radius + KEEPER.radius) {
        state.suns.splice(i, 1);
        scorePoints(SUN_EMBER.value, s.x, s.y, 'SUN!');
        sparks(s.x, s.y, '#fff3b0', 22, 240);
        done.push('sun');
      }
    }
    for (let i = state.hearts.length - 1; i >= 0; i -= 1) {
      const h = state.hearts[i];
      h.life -= dt;
      h.phase += dt * 3;
      if (h.life <= 0) { state.hearts.splice(i, 1); continue; }
      if (between(h.x, h.y, k.x, k.y) < h.radius + KEEPER.radius) {
        state.hearts.splice(i, 1);
        state.lives = Math.min(MAX_FLAMES, state.lives + 1);
        label(h.x, h.y - 14, '+1 FLAME', '#ff8fa3');
        sparks(h.x, h.y, '#ff8fa3', 16, 200);
        done.push('heart');
      }
    }
  }

  /** One wisp's steering: chase where the keeper will be, wobble sideways,
   *  turn at a limited rate, and keep a little distance from other wisps so
   *  they spread out instead of stacking on one spot. */
  function steerWisp(w, dt) {
    const k = state.keeper;
    w.sway += dt * w.swayRate;
    const aheadX = k.x + k.vx * 0.35;
    const aheadY = k.y + k.vy * 0.35;
    const dx = aheadX - w.x;
    const dy = aheadY - w.y;
    const len = Math.hypot(dx, dy) || 1;
    const sideX = -dy / len;
    const sideY = dx / len;
    const wob = Math.sin(w.sway) * WISP.wobble;
    let wantX = (dx / len) * w.speed + sideX * wob * 30;
    let wantY = (dy / len) * w.speed + sideY * wob * 30;
    for (const other of state.wisps) {
      if (other === w) continue;
      const d = between(w.x, w.y, other.x, other.y);
      if (d > 0 && d < 52) {
        wantX += ((w.x - other.x) / d) * 46;
        wantY += ((w.y - other.y) / d) * 46;
      }
    }
    const turn = 1 - Math.exp(-2.0 * dt);
    w.vx += (wantX - w.vx) * turn;
    w.vy += (wantY - w.vy) * turn;
    w.x += w.vx * dt;
    w.y += w.vy * dt;
  }

  /** Wisps hunt the keeper, but they steer with a limited turn rate and a
   *  wobble, so their path stays readable and a quick keeper can break away:
   *  every death has a clear reason, and none feels cheap. */
  function huntWisps(dt) {
    const k = state.keeper;
    for (const w of state.wisps) {
      steerWisp(w, dt);
      if (k.shield <= 0 && between(w.x, w.y, k.x, k.y) < w.radius + KEEPER.radius - 4) {
        return takeHit();
      }
    }
    return null;
  }

  function fadeFx(dt) {
    for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
      const pt = state.sparks[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      if (pt.life <= 0) state.sparks.splice(i, 1);
    }
    for (let i = state.labels.length - 1; i >= 0; i -= 1) {
      const f = state.labels[i];
      f.life -= dt;
      f.y -= 34 * dt;
      if (f.life <= 0) state.labels.splice(i, 1);
    }
  }

  /** One fixed step of play. `move` is the normalised move vector, `dash` a dash request. */
  function step(dt, move, dash, pointer) {
    const done = [];
    state.time += dt;
    const k = state.keeper;

    if (state.bannerT > 0) state.bannerT -= dt;
    if (state.tremor > 0) state.tremor -= dt;
    if (state.hitFlash > 0) state.hitFlash -= dt;
    if (k.shield > 0) k.shield -= dt;
    if (k.dashReadyIn > 0) k.dashReadyIn -= dt;

    // The streak ticks down; when it lapses the multiplier falls back to x1.
    if (state.streak > 0) {
      state.streakLeft -= dt;
      if (state.streakLeft <= 0) {
        state.streak = 0;
        state.streakLeft = 0;
      }
    }

    const dashed = moveKeeper(dt, move, dash, pointer);
    if (dashed) done.push(dashed);
    spawnTick(dt);
    collectEmbers(dt, done);
    collectSpecials(dt, done);
    const hit = huntWisps(dt);
    if (hit) {
      done.push(hit);
      if (hit === 'over') return done;
    }
    fadeFx(dt);
    return done;
  }

  /** The title screen's drift: embers float and wisps circle, but nothing can
   *  hurt the keeper — the menu is a diorama, not a game in progress. */
  function ambient(dt) {
    state.time += dt;
    state.emberIn -= dt;
    if (state.emberIn <= 0 && state.embers.length < 8) {
      const at = farSpot(random, state.keeper, 60);
      state.embers.push({
        x: at.x, y: at.y, radius: EMBER.radius, phase: random.range(0, TAU),
        driftX: random.range(-EMBER.drift, EMBER.drift),
        driftY: random.range(-EMBER.drift, EMBER.drift),
      });
      state.emberIn = 0.8;
    }
    for (const e of state.embers) {
      e.phase += dt * 2;
      e.x += Math.sin(e.phase) * e.driftX * dt * 0.2;
      e.y += Math.cos(e.phase * 0.8) * e.driftY * dt * 0.2;
    }
    // Each wisp circles the hollow on its own ellipse, slow and harmless.
    while (state.wisps.length < 3) {
      dropWisp();
      const w = state.wisps[state.wisps.length - 1];
      w.orbitX = random.range(180, 330);
      w.orbitY = random.range(110, 190);
      w.orbitRate = random.range(0.15, 0.35);
      w.orbitPhase = random.range(0, TAU);
    }
    const cx = ARENA.width / 2;
    const cy = (HUD_H + ARENA.height) / 2;
    for (const w of state.wisps) {
      const angle = state.time * w.orbitRate + w.orbitPhase;
      w.x = cx + Math.cos(angle) * w.orbitX;
      w.y = cy + Math.sin(angle) * w.orbitY;
    }
    for (let i = state.sparks.length - 1; i >= 0; i -= 1) {
      const pt = state.sparks[i];
      pt.life -= dt;
      if (pt.life <= 0) state.sparks.splice(i, 1);
    }
  }

  return {
    state,
    reset() {
      const stars = state.stars;
      Object.assign(state, newState());
      state.stars = stars;
    },
    /** Build the fixed starfield once per world so it never flickers between frames. */
    seedStars() {
      const made = [];
      for (let i = 0; i < 110; i += 1) {
        made.push({
          x: random.range(0, ARENA.width),
          y: random.range(0, ARENA.height),
          size: random.range(0.6, 2.2),
          phase: random.range(0, TAU),
          speed: random.range(0.4, 1.6),
        });
      }
      state.stars = made;
    },
    step,
    ambient,
    showBanner: banner,
    burst: sparks,
    floater: label,
    get best() {
      let stored = 0;
      try {
        const raw = window.localStorage.getItem(BEST_KEY);
        stored = raw === null ? 0 : Number(raw);
      } catch {
        stored = 0;
      }
      return Number.isFinite(stored) ? Math.max(0, Math.floor(stored)) : 0;
    },
    saveBest(value) {
      try {
        window.localStorage.setItem(BEST_KEY, String(Math.floor(value)));
      } catch {
        // Storage can be off: the best score then lasts this visit only.
      }
    },
  };
}
