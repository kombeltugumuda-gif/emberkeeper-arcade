// Every pixel of EMBERKEEPER is drawn here on one canvas: the hollow, the HUD,
// the keeper's lantern, the wisps, and the title, pause and game-over screens.
// Nothing loads from outside the game: shapes, gradients and text only.
import { ARENA, HUD_H, MAX_FLAMES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const TYPEFACE = 'Verdana, sans-serif';

/** A rounded-corner path, filled or stroked by the caller. */
function box(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A soft radial glow that fades to nothing at its edge. */
function aura(ctx, x, y, radius, colour, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, colour);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** A teardrop flame pointing up. */
function flameShape(ctx, x, y, size, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.bezierCurveTo(x + size * 0.8, y - size * 0.25, x + size * 0.55, y + size * 0.5, x, y + size * 0.5);
  ctx.bezierCurveTo(x - size * 0.55, y + size * 0.5, x - size * 0.8, y - size * 0.25, x, y - size);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  /** One line of text: size, weight, colour, position and alignment in one call. */
  function label(text, x, y, size, weight, colour, align = 'center') {
    ctx.font = `${weight} ${size}px ${TYPEFACE}`;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }

  function paintBackground(state) {
    const bg = ctx.createLinearGradient(0, 0, 0, ARENA.height);
    bg.addColorStop(0, '#1a1338');
    bg.addColorStop(0.55, '#100c28');
    bg.addColorStop(1, '#070512');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);

    // The hollow's floor: two low ridges the keeper walks above.
    for (const [base, amp, phase, colour] of [[-18, 10, 2.4, '#17123a'], [-30, 14, 0.7, '#130f33']]) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(0, ARENA.height);
      for (let x = 0; x <= ARENA.width; x += 48) {
        ctx.lineTo(x, ARENA.height + base - Math.sin(x * 0.008 + phase) * amp);
      }
      ctx.lineTo(ARENA.width, ARENA.height);
      ctx.closePath();
      ctx.fill();
    }

    for (const star of state.stars) {
      const twinkle = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(state.time * star.speed + star.phase));
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = '#cdd6ff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function paintHud(state, best) {
    ctx.fillStyle = 'rgba(8, 6, 22, 0.72)';
    ctx.fillRect(0, 0, ARENA.width, HUD_H);
    ctx.fillStyle = 'rgba(255, 214, 106, 0.35)';
    ctx.fillRect(0, HUD_H - 2, ARENA.width, 2);

    // Wave, top left.
    label('WAVE', 22, 17, 13, 700, '#9d94d8', 'left');
    label(String(state.wave), 22, 42, 26, 700, '#ffffff', 'left');

    // Score, top centre, the biggest number on the screen.
    label('SCORE', ARENA.width / 2, 17, 13, 700, '#9d94d8');
    label(String(state.score).padStart(6, '0'), ARENA.width / 2, 42, 30, 700, '#ffd76a');
    label(`BEST ${Math.max(best, state.score)}`, ARENA.width / 2, 58, 11, 700, '#8b83b8');

    // Lives: flames counted in the top-right corner.
    label('FLAMES', ARENA.width - 22, 17, 13, 700, '#9d94d8', 'right');
    for (let i = 0; i < MAX_FLAMES; i += 1) {
      const x = ARENA.width - 30 - i * 30;
      const lit = i < state.lives;
      if (lit) aura(ctx, x, 42, 20, 'rgba(255, 150, 60, 0.55)', 0.9);
      flameShape(ctx, x, 42, lit ? 11 : 9, lit ? '#ff9e3d' : '#3a3358');
      if (lit) flameShape(ctx, x, 44, 5, '#ffe9a8');
    }

    // Streak meter under the score while a run is hot.
    if (state.streak > 1) {
      const w = 130;
      const frac = state.streakLeft / 2.5;
      label(`COMBO x${state.streak}`, ARENA.width / 2, HUD_H + 18, 15, 700, '#ffd76a');
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      box(ctx, ARENA.width / 2 - w / 2, HUD_H + 26, w, 5, 2);
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      box(ctx, ARENA.width / 2 - w / 2, HUD_H + 26, w * Math.max(0, frac), 5, 2);
      ctx.fill();
    }
  }

  function paintEmbers(state) {
    for (const e of state.embers) {
      // Each ember breathes: its glow swells and shrinks with its phase.
      const breathe = 1 + 0.22 * Math.sin(e.phase * 2.2);
      aura(ctx, e.x, e.y, 24 * breathe, 'rgba(255, 190, 60, 0.5)', 0.9);
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * breathe, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(e.x - 2.5, e.y - 2.5, e.radius * 0.4, 0, TAU);
      ctx.fill();
    }
    for (const s of state.suns) {
      const blink = s.life < 1.5 ? (Math.sin(s.phase * 10) > 0 ? 1 : 0.35) : 1;
      ctx.globalAlpha = blink;
      aura(ctx, s.x, s.y, 52, 'rgba(255, 240, 150, 0.65)', 0.95);
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, TAU);
      ctx.fill();
      // Six rays that turn slowly as the sun ember hangs in the air.
      ctx.strokeStyle = '#fff8c9';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU + s.phase * 0.5;
        ctx.beginPath();
        ctx.moveTo(s.x + Math.cos(a) * (s.radius + 4), s.y + Math.sin(a) * (s.radius + 4));
        ctx.lineTo(s.x + Math.cos(a) * (s.radius + 13), s.y + Math.sin(a) * (s.radius + 13));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const h of state.hearts) {
      const blink = h.life < 1.5 ? (Math.sin(h.phase * 10) > 0 ? 1 : 0.35) : 1;
      ctx.globalAlpha = blink;
      aura(ctx, h.x, h.y, 30, 'rgba(255, 110, 140, 0.5)', 0.9);
      ctx.fillStyle = '#ff6e8c';
      ctx.beginPath();
      ctx.arc(h.x - 5, h.y - 2, 6, 0, TAU);
      ctx.arc(h.x + 5, h.y - 2, 6, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(h.x - 11, h.y - 1);
      ctx.lineTo(h.x, h.y + 11);
      ctx.lineTo(h.x + 11, h.y - 1);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function paintWisps(state) {
    for (const w of state.wisps) {
      const squash = 1 + 0.08 * Math.sin(w.sway * 2);
      aura(ctx, w.x, w.y, 44, 'rgba(150, 60, 220, 0.4)', 0.85);
      // A teardrop body, narrow at the top, instead of a plain ellipse.
      ctx.fillStyle = '#241a3e';
      ctx.beginPath();
      ctx.moveTo(w.x, w.y - w.radius * squash);
      ctx.bezierCurveTo(w.x + w.radius * 0.95, w.y - w.radius * 0.4, w.x + w.radius * 0.9, w.y + w.radius * 0.75, w.x, w.y + w.radius * 0.85);
      ctx.bezierCurveTo(w.x - w.radius * 0.9, w.y + w.radius * 0.75, w.x - w.radius * 0.95, w.y - w.radius * 0.4, w.x, w.y - w.radius * squash);
      ctx.fill();
      ctx.strokeStyle = '#7b4fd0';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Two red eyes always face the keeper, so the threat reads at a glance.
      const dx = state.keeper.x - w.x;
      const dy = state.keeper.y - w.y;
      const len = Math.hypot(dx, dy) || 1;
      const ex = (dx / len) * 4;
      const ey = (dy / len) * 4;
      ctx.fillStyle = '#ff3b4e';
      ctx.beginPath();
      ctx.arc(w.x - 6 + ex, w.y - 3 + ey, 3.4, 0, TAU);
      ctx.arc(w.x + 6 + ex, w.y - 3 + ey, 3.4, 0, TAU);
      ctx.fill();
    }
  }

  function paintKeeper(state) {
    const k = state.keeper;
    const blink = k.shield > 0 && k.dashLeft <= 0 ? (Math.sin(state.time * 22) > 0 ? 0.35 : 1) : 1;
    ctx.globalAlpha = blink;
    // The lantern's fading wake.
    for (let i = 0; i < k.wake.length; i += 1) {
      const t = k.wake[i];
      const frac = 1 - i / k.wake.length;
      ctx.globalAlpha = blink * frac * 0.35;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 13 * frac + 2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = blink;
    aura(ctx, k.x, k.y, 74, 'rgba(255, 170, 60, 0.5)', 0.9);
    // Lantern body: a hooded keeper whose glass belly glows from within.
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(k.x, k.y - 4, 12, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    box(ctx, k.x - 11, k.y - 6, 22, 24, 8);
    ctx.fill();
    ctx.strokeStyle = '#7a5a22';
    ctx.lineWidth = 2.5;
    box(ctx, k.x - 11, k.y - 6, 22, 24, 8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(k.x - 11, k.y + 2);
    ctx.lineTo(k.x + 11, k.y + 2);
    ctx.moveTo(k.x - 10, k.y + 10);
    ctx.lineTo(k.x + 10, k.y + 10);
    ctx.stroke();
    flameShape(ctx, k.x, k.y + 4, 7, '#ff9e3d');
    flameShape(ctx, k.x, k.y + 6, 3.5, '#ffe9a8');
    // Dash cooldown ring: a full ring means the dash is ready again.
    if (k.dashReadyIn > 0) {
      const frac = 1 - k.dashReadyIn / 1.1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(k.x, k.y, 24, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function paintFx(state) {
    for (const pt of state.sparks) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.colour;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.labels) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      label(f.text, f.x, f.y, 16, 700, f.colour);
    }
    ctx.globalAlpha = 1;
  }

  function paintBanner(state) {
    if (state.bannerT <= 0) return;
    ctx.globalAlpha = Math.min(1, state.bannerT);
    label(state.bannerLabel, ARENA.width / 2, ARENA.height / 2 - 40, 44, 700, '#ffd76a');
    if (state.bannerLabel.startsWith('WAVE')) {
      label('The hollow grows darker…', ARENA.width / 2, ARENA.height / 2 - 12, 16, 700, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(5, 3, 16, ${alpha})`;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10, 7, 28, 0.88)';
    box(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 106, 0.5)';
    ctx.lineWidth = 2;
    box(ctx, x, y, w, h, 18);
    ctx.stroke();
  }

  function paintTitle(state, best) {
    dim(0.45);
    // Embers drift behind the title so the menu already feels alive.
    paintEmbers(state);
    aura(ctx, ARENA.width / 2, 190, 150, 'rgba(255, 170, 60, 0.35)', 0.9);
    label('EMBERKEEPER', ARENA.width / 2, 200, 62, 700, '#ffd76a');
    label('Keep the lantern lit. Gather the embers. Outrun the dark.', ARENA.width / 2, 242, 19, 700, '#e8e2ff');
    panel(ARENA.width / 2 - 255, 282, 510, 172);
    label('MOVE  —  WASD or Arrow keys', ARENA.width / 2, 318, 16, 700, '#ffffff');
    label('DASH  —  Space or Click (toward the mouse)', ARENA.width / 2, 348, 16, 700, '#ffffff');
    label('GRAB embers to build a COMBO  •  SUN embers pay 50', ARENA.width / 2, 378, 16, 700, '#ffffff');
    label('CLEAR a wave for a bonus  •  3 flames, then the dark wins', ARENA.width / 2, 408, 16, 700, '#ffffff');
    label('DODGE the shadow wisps — they turn slowly, so run!', ARENA.width / 2, 438, 16, 700, '#ffffff');
    label('Press ENTER or CLICK to play', ARENA.width / 2, 498, 20, 700, '#ffd76a');
    if (best > 0) {
      label(`BEST SCORE  ${best}`, ARENA.width / 2, 532, 15, 700, '#9d94d8');
    }
    label('P pause   •   M mute   •   R restart', ARENA.width / 2, 598, 12, 400, '#6d649e');
  }

  function paintPaused() {
    dim(0.6);
    label('PAUSED', ARENA.width / 2, ARENA.height / 2 - 58, 48, 700, '#ffffff');
    label('WASD / arrows move  •  Space or click dashes', ARENA.width / 2, ARENA.height / 2 - 8, 18, 700, '#9d94d8');
    label('Grab embers for COMBO  •  SUN embers pay 50', ARENA.width / 2, ARENA.height / 2 + 22, 18, 700, '#9d94d8');
    label('Press P or ESC to keep playing', ARENA.width / 2, ARENA.height / 2 + 62, 18, 700, '#e8e2ff');
  }

  function paintOver(state, best) {
    dim(0.55);
    panel(ARENA.width / 2 - 260, 148, 520, 334);
    label('GAME OVER', ARENA.width / 2, 222, 52, 700, '#ff5d73');
    label('The dark takes the hollow… for now.', ARENA.width / 2, 258, 17, 700, '#e8e2ff');
    label('FINAL SCORE', ARENA.width / 2, 303, 14, 700, '#9d94d8');
    label(String(state.score), ARENA.width / 2, 360, 54, 700, '#ffd76a');
    label(`WAVE ${state.wave}  •  BEST COMBO x${state.bestStreak}  •  ${state.collected} EMBERS`, ARENA.width / 2, 396, 17, 700, '#ffffff');
    const isBest = state.score > 0 && state.score >= best;
    label(isBest ? '★ NEW BEST SCORE ★' : `BEST  ${best}`, ARENA.width / 2, 428, 16, 700, isBest ? '#ffd76a' : '#9d94d8');
    label('Press R, ENTER or CLICK to play again', ARENA.width / 2, 460, 18, 700, '#ffffff');
  }

  function draw(state, screen, best) {
    ctx.save();
    if (state.tremor > 0) {
      const mag = state.tremor * 14;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    paintBackground(state);
    paintEmbers(state);
    paintWisps(state);
    if (screen !== SCREEN_TITLE) paintKeeper(state);
    paintFx(state);
    paintHud(state, best);
    paintBanner(state);
    if (state.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 60, 80, ${state.hitFlash * 0.5})`;
      ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    }
    ctx.restore();
    if (screen === SCREEN_TITLE) paintTitle(state, best);
    else if (screen === SCREEN_PAUSED) paintPaused();
    else if (screen === SCREEN_OVER) paintOver(state, best);
  }

  return { draw };
}
