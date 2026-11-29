// Dusk Bridge Clash — shared constants and a tiny seeded RNG.
// The game runs on a fixed logical stage of 1280x720; the canvas scales to
// fit the browser window. All times are seconds, all distances pixels.

export const STAGE_W = 1280;
export const STAGE_H = 720;
export const GROUND_Y = 600; // top of the bridge deck: fighters stand here
export const ARENA_LEFT = 90;
export const ARENA_RIGHT = 1190;
export const GRAVITY = 2200;
export const ROUND_TIME = 60; // seconds per round
export const ROUNDS_TO_WIN = 2; // best of 3
export const MAX_HP = 100;
export const MAX_METER = 100;
export const SPECIAL_COST = 30;

// Two fighters, two silhouettes: Ember is slim and quick with flame hair,
// Tide is broad and heavy with a wave crest. Their numbers differ on purpose
// so the match-up has something to learn.
export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'the Spark Striker',
    walkSpeed: 305,
    jumpVel: 830,
    skin: '#f0bd7e',
    cloth: '#e2482e',
    clothDark: '#a92c1a',
    trim: '#ffcf3d',
    hair: '#ff8a00',
    hairTip: '#ffd23e',
    accent: '#ff6a2a',
    projectile: '#ff7a1a',
    jab:   { startup: 0.06, active: 0.08, recover: 0.13, range: 64, damage: 5,  knock: 70,  hitstop: 0.05 },
    kick:  { startup: 0.12, active: 0.10, recover: 0.22, range: 94, damage: 9,  knock: 170, hitstop: 0.08 },
    special: { startup: 0.18, active: 0.02, recover: 0.30, damage: 12, speed: 470, cooldown: 1.6 },
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    title: 'the Wave Warden',
    walkSpeed: 245,
    jumpVel: 770,
    skin: '#d9a06b',
    cloth: '#1f7fb5',
    clothDark: '#14567e',
    trim: '#6fe3e0',
    hair: '#2ea8c9',
    hairTip: '#8ff0e4',
    accent: '#37b6c9',
    projectile: '#2ec8e8',
    jab:   { startup: 0.08, active: 0.08, recover: 0.15, range: 60, damage: 6,  knock: 90,  hitstop: 0.05 },
    kick:  { startup: 0.15, active: 0.11, recover: 0.26, range: 90, damage: 11, knock: 220, hitstop: 0.09 },
    special: { startup: 0.22, active: 0.02, recover: 0.34, damage: 13, speed: 420, cooldown: 1.8 },
  },
};

/** A small deterministic RNG (mulberry32) so screenshot scenes replay exactly. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
