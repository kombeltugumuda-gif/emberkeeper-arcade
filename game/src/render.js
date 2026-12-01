// Every pixel of EMBERKEEPER is drawn here on one canvas: the hollow, the HUD,
// the keeper's lantern, the wisps, and the title, pause and game-over screens.
// Nothing loads from outside the game: shapes, gradients and text only.
import { ARENA, HUD_H, MAX_FLAMES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;
const FONT = 'Verdana, sans-serif';

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function halo(ctx, x, y, radius, colour, alpha) {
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

function tongue(ctx, x, y, size, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.bezierCurveTo(x + size * 0.75, y - size * 0.2, x + size * 0.5, y + size * 0.55, x, y + size * 0.55);
  ctx.bezierCurveTo(x - size * 0.5, y + size * 0.55, x - size * 0.75, y - size * 0.2, x, y - size);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function paintBackground(state) {
    const bg = ctx.createLinearGradient(0, 0, 0, ARENA.height);
    bg.addColorStop(0, '#191238');
    bg.addColorStop(0.55, '#0f0b26');
    bg.addColorStop(1, '#06040f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);

    // The hollow's floor: soft hills the keeper walks above.
    ctx.fillStyle = '#120e30';
    ctx.beginPath();
    ctx.moveTo(0, ARENA.height);
    for (let x = 0; x <= ARENA.width; x += 60) {
      ctx.lineTo(x, ARENA.height - 26 - Math.sin(x * 0.011 + 1.2) * 12);
    }
    ctx.lineTo(ARENA.width, ARENA.height);
    ctx.closePath();
    ctx.fill();

    for (const star of state.stars) {
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(state.time * star.speed + star.phase));
      ctx.globalAlpha = twinkle * 0.8;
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
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#9d94d8';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('WAVE', 22, 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText(String(state.wave), 22, 42);

    // Score, top centre, the biggest number on the screen.
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9d94d8';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('SCORE', ARENA.width / 2, 18);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), ARENA.width / 2, 42);

    // Best score, small, under the score.
    ctx.fillStyle = '#8b83b8';
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText(`BEST ${Math.max(best, state.score)}`, ARENA.width / 2, 58);

    // Lives: flames counted in the top-right corner.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9d94d8';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('FLAMES', ARENA.width - 22, 18);
    for (let i = 0; i < MAX_FLAMES; i += 1) {
      const x = ARENA.width - 30 - i * 30;
      const lit = i < state.lives;
      if (lit) halo(ctx, x, 42, 20, 'rgba(255, 150, 60, 0.55)', 0.9);
      tongue(ctx, x, 42, lit ? 11 : 9, lit ? '#ff9e3d' : '#3a3358');
      if (lit) tongue(ctx, x, 44, 5, '#ffe9a8');
    }

    // Streak meter under the score while a run is hot.
    if (state.combo > 1) {
      const w = 130;
      const frac = state.comboTimer / 2.5;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd76a';
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`COMBO x${state.combo}`, ARENA.width / 2, HUD_H + 18);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      pill(ctx, ARENA.width / 2 - w / 2, HUD_H + 26, w, 5, 2);
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      pill(ctx, ARENA.width / 2 - w / 2, HUD_H + 26, w * Math.max(0, frac), 5, 2);
      ctx.fill();
    }
  }

  function paintEmbers(state) {
    for (const e of state.embers) {
      const pulse = 1 + 0.18 * Math.sin(e.phase * 2);
      halo(ctx, e.x, e.y, 26 * pulse, 'rgba(255, 190, 60, 0.5)', 0.9);
      ctx.fillStyle = '#ffcf4d';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius * pulse, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.arc(e.x - 2, e.y - 2, e.radius * 0.45, 0, TAU);
      ctx.fill();
    }
    for (const s of state.suns) {
      const blink = s.life < 1.5 ? (Math.sin(s.phase * 10) > 0 ? 1 : 0.35) : 1;
      ctx.globalAlpha = blink;
      halo(ctx, s.x, s.y, 52, 'rgba(255, 240, 150, 0.65)', 0.95);
      ctx.fillStyle = '#ffe66d';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#fff8c9';
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * TAU + s.phase * 0.4;
        ctx.beginPath();
        ctx.moveTo(s.x + Math.cos(a) * (s.radius + 3), s.y + Math.sin(a) * (s.radius + 3));
        ctx.lineTo(s.x + Math.cos(a) * (s.radius + 10), s.y + Math.sin(a) * (s.radius + 10));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    for (const h of state.hearts) {
      const blink = h.life < 1.5 ? (Math.sin(h.phase * 10) > 0 ? 1 : 0.35) : 1;
      ctx.globalAlpha = blink;
      halo(ctx, h.x, h.y, 30, 'rgba(255, 110, 140, 0.5)', 0.9);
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
      const squash = 1 + 0.08 * Math.sin(w.wobblePhase * 2);
      halo(ctx, w.x, w.y, 44, 'rgba(150, 60, 220, 0.4)', 0.85);
      ctx.fillStyle = '#241a3e';
      ctx.beginPath();
      ctx.ellipse(w.x, w.y, w.radius * squash, w.radius / squash, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#7b4fd0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(w.x, w.y, w.radius * squash, w.radius / squash, 0, 0, TAU);
      ctx.stroke();
      // Two red eyes always face the keeper, so the threat reads at a glance.
      const dx = state.player.x - w.x;
      const dy = state.player.y - w.y;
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
    const p = state.player;
    const blink = p.grace > 0 && p.dashTime <= 0 ? (Math.sin(state.time * 22) > 0 ? 0.35 : 1) : 1;
    ctx.globalAlpha = blink;
    // The lantern's fading trail.
    for (let i = 0; i < p.trail.length; i += 1) {
      const t = p.trail[i];
      const frac = 1 - i / p.trail.length;
      ctx.globalAlpha = blink * frac * 0.35;
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 13 * frac + 2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = blink;
    halo(ctx, p.x, p.y, 74, 'rgba(255, 170, 60, 0.5)', 0.9);
    // Lantern body: a little hooded keeper with a warm glass belly.
    ctx.fillStyle = '#2b2118';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 6, 11, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 12, 13, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#7a5a22';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 2, 12, 13, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#7a5a22';
    ctx.beginPath();
    ctx.moveTo(p.x - 12, p.y - 2);
    ctx.lineTo(p.x + 12, p.y - 2);
    ctx.moveTo(p.x - 11, p.y + 7);
    ctx.lineTo(p.x + 11, p.y + 7);
    ctx.stroke();
    tongue(ctx, p.x, p.y + 1, 8, '#ff9e3d');
    tongue(ctx, p.x, p.y + 3, 4, '#ffe9a8');
    // Dash cooldown ring: a full ring means the dash is ready again.
    if (p.dashCooldown > 0) {
      const frac = 1 - p.dashCooldown / 1.1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24, -Math.PI / 2, -Math.PI / 2 + TAU * frac);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function paintFx(state) {
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.colour;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = f.colour;
      ctx.font = `700 16px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function paintBanner(state) {
    if (state.banner <= 0) return;
    const alpha = Math.min(1, state.banner);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 44px ${FONT}`;
    ctx.fillText(state.bannerText, ARENA.width / 2, ARENA.height / 2 - 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(state.bannerText.startsWith('WAVE') ? 'The hollow grows darker…' : '', ARENA.width / 2, ARENA.height / 2 - 12);
    ctx.globalAlpha = 1;
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(5, 3, 16, ${alpha})`;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(10, 7, 28, 0.88)';
    pill(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 214, 106, 0.5)';
    ctx.lineWidth = 2;
    pill(ctx, x, y, w, h, 18);
    ctx.stroke();
  }

  function paintTitle(state, best) {
    dim(0.45);
    // Embers drift behind the title so the menu already feels alive.
    paintEmbers(state);
    ctx.textAlign = 'center';
    halo(ctx, ARENA.width / 2, 190, 150, 'rgba(255, 170, 60, 0.35)', 0.9);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 64px ${FONT}`;
    ctx.fillText('EMBERKEEPER', ARENA.width / 2, 205);
    ctx.fillStyle = '#e8e2ff';
    ctx.font = `700 19px ${FONT}`;
    ctx.fillText('Keep the lantern lit. Gather the embers. Outrun the dark.', ARENA.width / 2, 245);
    panel(ARENA.width / 2 - 250, 285, 500, 168);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('MOVE  —  WASD or Arrow keys', ARENA.width / 2, 322);
    ctx.fillText('DASH  —  Space or Click (toward the mouse)', ARENA.width / 2, 352);
    ctx.fillText('GRAB embers to build a COMBO  •  SUN embers pay 50', ARENA.width / 2, 382);
    ctx.fillText('DODGE the shadow wisps  •  3 flames, then the dark wins', ARENA.width / 2, 412);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('Press ENTER or CLICK to play', ARENA.width / 2, 500);
    if (best > 0) {
      ctx.fillStyle = '#9d94d8';
      ctx.font = `700 15px ${FONT}`;
      ctx.fillText(`BEST SCORE  ${best}`, ARENA.width / 2, 534);
    }
    ctx.fillStyle = '#6d649e';
    ctx.font = `12px ${FONT}`;
    ctx.fillText('P pause   •   M mute   •   R restart', ARENA.width / 2, 600);
  }

  function paintPaused() {
    dim(0.6);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 48px ${FONT}`;
    ctx.fillText('PAUSED', ARENA.width / 2, ARENA.height / 2 - 60);
    ctx.fillStyle = '#9d94d8';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('WASD / arrows move  •  Space or click dashes', ARENA.width / 2, ARENA.height / 2 - 10);
    ctx.fillText('Grab embers for COMBO  •  SUN embers pay 50', ARENA.width / 2, ARENA.height / 2 + 20);
    ctx.fillStyle = '#e8e2ff';
    ctx.fillText('Press P or ESC to keep playing', ARENA.width / 2, ARENA.height / 2 + 60);
  }

  function paintOver(state, best) {
    dim(0.55);
    panel(ARENA.width / 2 - 260, 150, 520, 330);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d73';
    ctx.font = `700 52px ${FONT}`;
    ctx.fillText('GAME OVER', ARENA.width / 2, 225);
    ctx.fillStyle = '#e8e2ff';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('The dark takes the hollow… for now.', ARENA.width / 2, 260);
    ctx.fillStyle = '#9d94d8';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillText('FINAL SCORE', ARENA.width / 2, 305);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `700 54px ${FONT}`;
    ctx.fillText(String(state.score), ARENA.width / 2, 362);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText(`WAVE ${state.wave}  •  BEST COMBO x${state.bestCombo}  •  ${state.gathered} EMBERS`, ARENA.width / 2, 398);
    const isBest = state.score > 0 && state.score >= best;
    ctx.fillStyle = isBest ? '#ffd76a' : '#9d94d8';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText(isBest ? '★ NEW BEST SCORE ★' : `BEST  ${best}`, ARENA.width / 2, 430);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('Press R, ENTER or CLICK to play again', ARENA.width / 2, 462);
  }

  function draw(state, screen, best) {
    ctx.save();
    if (state.shake > 0) {
      const mag = state.shake * 14;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    paintBackground(state);
    paintEmbers(state);
    paintWisps(state);
    if (screen !== SCREEN_TITLE) paintKeeper(state);
    paintFx(state);
    paintHud(state, best);
    paintBanner(state);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(255, 60, 80, ${state.flash * 0.5})`;
      ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    }
    ctx.restore();
    if (screen === SCREEN_TITLE) paintTitle(state, best);
    else if (screen === SCREEN_PAUSED) paintPaused();
    else if (screen === SCREEN_OVER) paintOver(state, best);
  }

  return { draw };
}
