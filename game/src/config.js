// EMBERKEEPER — one file for every number that shapes play. Balance lives
// here alone: the world, the renderer and the screenshot staging all read
// these values, so a tuning change is a single edit in this file.
export const STEP = 1 / 60;

export const ARENA = { width: 960, height: 640 };

/** Height of the dark strip at the top where the HUD lives. */
export const HUD_H = 64;

export const KEEPER = {
  radius: 16,
  speed: 265,
  dashSpeed: 620,
  dashTime: 0.16,
  dashCooldown: 1.1,
  graceAfterHit: 2.0,
  trail: 14,
};

export const FLAMES = 3;
export const MAX_FLAMES = 3;

/** Embers gathered before the hollow opens the next wave. */
export const WAVE_QUOTA = 18;

/** Points for clearing a wave: 25 times the wave just reached. */
export const WAVE_BONUS = 25;

export const EMBER = {
  radius: 9,
  value: 10,
  onField: 14,
  spawnEvery: 0.55,
  drift: 12,
};

/** The rare sun ember: big points, a short life, worth crossing the field for. */
export const SUN_EMBER = {
  radius: 15,
  value: 50,
  spawnEvery: 24,
  lifetime: 6,
};

/** A heart ember drifts in rarely and restores one lost flame. */
export const HEART = { radius: 12, spawnEvery: 40, lifetime: 8 };

export const WISP = {
  radius: 17,
  baseSpeed: 64,
  speedPerWave: 11,
  startCount: 2,
  perWave: 1,
  maxCount: 9,
  spawnEvery: 2.8,
  wobble: 1.7,
};

/** Streak rules: each ember inside the window raises the multiplier, to x8. */
export const COMBO = { window: 2.5, max: 8 };

export const BEST_KEY = 'emberkeeper-best';
