// Dusk Bridge Clash — the fighters and the fight itself.
// A fighter is plain state; stepFight advances two fighters, projectiles and
// particles one fixed tick. Hit resolution lives here so the main loop, the AI
// and the screenshot scenes all drive the same real rules.

import {
  ARENA_LEFT, ARENA_RIGHT, GRAVITY, GROUND_Y, MAX_HP, MAX_METER,
  SPECIAL_COST, FIGHTERS, clamp,
} from './config.js';
import { sfx } from './audio.js';

const BODY_HALF = 26; // half body width, for hit overlap tests
const BODY_TOP = 150; // standing height, for vertical overlap tests

export function makeFighter(id, x, facing) {
  const spec = FIGHTERS[id];
  return {
    id, spec,
    name: spec.name,
    x, y: GROUND_Y, vx: 0, vy: 0,
    facing, // 1 faces right, -1 faces left
    hp: MAX_HP, meter: 0,
    state: 'idle', // idle | walk | jump | attack | block | hit | dash | ko | win
    stateT: 0,
    attack: null, // { kind, t, phase, hasHit, def }
    onGround: true,
    blocking: false,
    specialCooldown: 0,
    dashCooldown: 0,
    dashDir: 0,
    wins: 0,
    lastTapDir: 0,
    lastTapT: -9,
    ai: false,
    aiT: 0,
    aiPlan: null,
    flashT: 0, // white hit flash timer
  };
}

export function resetFighterForRound(f, x, facing) {
  f.x = x; f.y = GROUND_Y; f.vx = 0; f.vy = 0;
  f.facing = facing;
  f.hp = MAX_HP; f.meter = 0;
  f.state = 'idle'; f.stateT = 0;
  f.attack = null; f.onGround = true; f.blocking = false;
  f.specialCooldown = 0; f.dashCooldown = 0; f.flashT = 0;
  f.aiT = 0; f.aiPlan = null;
}

export function makeProjectile(owner, kind, x, y, vx) {
  return { owner, kind, x, y, vx, r: kind === 'ember' ? 15 : 17, life: 1.6, dead: false };
}

export function makeParticles() {
  return [];
}

export function addSparks(particles, x, y, color, n, speed, rng) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const s = speed * (0.4 + rng() * 0.9);
    particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
      life: 0.28 + rng() * 0.18, maxLife: 0.46,
      size: 3 + rng() * 4, color,
    });
  }
  if (particles.length > 320) particles.splice(0, particles.length - 320);
}

export function addBurst(particles, x, y, color, n, rng) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const s = 60 + rng() * 240;
    particles.push({
      kind: 'dot', x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
      life: 0.4 + rng() * 0.4, maxLife: 0.8,
      size: 2 + rng() * 4, color,
    });
  }
  particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, life: 0.3, maxLife: 0.3, size: 8, color });
  if (particles.length > 320) particles.splice(0, particles.length - 320);
}

export function addDust(particles, x, y, n, rng) {
  for (let i = 0; i < n; i++) {
    particles.push({
      kind: 'dust', x: x + (rng() - 0.5) * 30, y: y - rng() * 6,
      vx: (rng() - 0.5) * 90, vy: -30 - rng() * 50,
      life: 0.35 + rng() * 0.25, maxLife: 0.6,
      size: 4 + rng() * 6, color: '#cbb89a',
    });
  }
  if (particles.length > 320) particles.splice(0, particles.length - 320);
}

function startAttack(f, kind) {
  const def = f.spec[kind];
  f.state = 'attack';
  f.stateT = 0;
  f.attack = { kind, t: 0, phase: 'startup', hasHit: false, def };
  f.vx = 0;
}

export function tryAttack(f, kind, now) {
  if (f.state === 'ko' || f.state === 'hit' || f.state === 'win') return false;
  if (f.state === 'attack') return false;
  if (!f.onGround && kind !== 'jab') return false; // only jabs work in the air
  if (kind === 'special') {
    if (f.meter < SPECIAL_COST || f.specialCooldown > 0) return false;
    f.meter -= SPECIAL_COST;
    f.specialCooldown = f.spec.special.cooldown;
  }
  startAttack(f, kind);
  if (kind !== 'special') sfx.whiff();
  return true;
}

export function tryJump(f) {
  if (f.state === 'ko' || f.state === 'hit' || f.state === 'win') return false;
  if (!f.onGround || f.state === 'attack') return false;
  f.vy = -f.spec.jumpVel;
  f.onGround = false;
  f.state = 'jump';
  f.stateT = 0;
  f.blocking = false;
  sfx.jump();
  return true;
}

export function tryDash(f, dir, now) {
  if (f.state === 'ko' || f.state === 'hit' || f.state === 'win') return false;
  if (f.state === 'attack' || f.dashCooldown > 0 || !f.onGround) return false;
  f.state = 'dash';
  f.stateT = 0;
  f.dashDir = dir;
  f.dashCooldown = 0.55;
  f.vx = dir * 640;
  f.facing = dir;
  sfx.dash();
  return true;
}

/** Double-tap detection for dash: call on every movement keydown. */
export function noteMoveTap(f, dir, now) {
  if (f.lastTapDir === dir && now - f.lastTapT < 0.28) {
    f.lastTapDir = 0;
    f.lastTapT = -9;
    return tryDash(f, dir, now);
  }
  f.lastTapDir = dir;
  f.lastTapT = now;
  return false;
}

function applyHit(attacker, defender, damage, knock, hitstop, game) {
  // A defender who is blocking, on the ground and facing the attacker takes
  // a chip hit instead: 1 damage, no stun, a blue guard spark.
  const blocked = defender.blocking && defender.onGround
    && Math.sign(attacker.x - defender.x) === defender.facing;
  if (blocked) {
    defender.hp = Math.max(0, defender.hp - 1);
    defender.vx = Math.sign(attacker.x - defender.x) * 90;
    addSparks(game.particles, defender.x + defender.facing * 34, defender.y - 95, '#9fd8ff', 8, 260, game.rng);
    defender.meter = Math.min(MAX_METER, defender.meter + 4);
    sfx.block();
    game.hitstop = Math.max(game.hitstop, 0.03);
    return;
  }
  defender.hp = Math.max(0, defender.hp - damage);
  defender.vx = Math.sign(attacker.x - defender.x) * knock;
  defender.flashT = 0.05;
  defender.lastHitHeavy = damage >= 9;
  defender.state = 'hit';
  defender.stateT = 0;
  defender.attack = null;
  defender.blocking = false;
  attacker.meter = Math.min(MAX_METER, attacker.meter + (damage >= 9 ? 12 : 7));
  defender.meter = Math.min(MAX_METER, defender.meter + 5);
  addSparks(game.particles, defender.x - Math.sign(attacker.x - defender.x) * 20, defender.y - 100, '#ffe08a', 12, 380, game.rng);
  addBurst(game.particles, defender.x, defender.y - 100, attacker.spec.accent, 6, game.rng);
  game.hitstop = Math.max(game.hitstop, hitstop);
  game.shakeT = Math.max(game.shakeT, damage >= 9 ? 0.22 : 0.12);
  game.shakeMag = damage >= 9 ? 7 : 4;
  if (damage >= 9) sfx.kick(); else sfx.jab();
}

/** One attack's active window: a fist or foot reaches `range` ahead. */
function resolveAttack(attacker, defender, game) {
  const atk = attacker.attack;
  if (!atk || atk.hasHit) return;
  const def = atk.def;
  const reach = def.range + BODY_HALF;
  const dx = defender.x - attacker.x;
  const toward = Math.sign(dx) === attacker.facing || Math.abs(dx) < 10;
  if (!toward || Math.abs(dx) > reach) return;
  const dy = Math.abs(defender.y - attacker.y);
  if (dy > BODY_TOP) return;
  atk.hasHit = true;
  applyHit(attacker, defender, def.damage, def.knock, def.hitstop, game);
}

function stepFighter(f, foe, input, dt, game) {
  f.stateT += dt;
  if (f.flashT > 0) f.flashT -= dt;
  if (f.specialCooldown > 0) f.specialCooldown -= dt;
  if (f.dashCooldown > 0) f.dashCooldown -= dt;

  // Face the foe whenever free to act.
  if (f.state !== 'ko' && f.state !== 'win' && f.state !== 'hit' && f.state !== 'attack') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  switch (f.state) {
    case 'attack': {
      const atk = f.attack;
      atk.t += dt;
      const total = atk.def.startup + atk.def.active + atk.def.recover;
      atk.phase = atk.t < atk.def.startup ? 'startup'
        : atk.t < atk.def.startup + atk.def.active ? 'active' : 'recover';
      if (atk.phase === 'active' && atk.kind !== 'special') resolveAttack(f, foe, game);
      if (atk.kind === 'special' && atk.phase === 'active' && !atk.spawned) {
        atk.spawned = true;
        const px = f.x + f.facing * 46;
        game.projectiles.push(makeProjectile(f, f.id, px, f.y - 105, f.facing * f.spec.special.speed));
        sfx.special();
      }
      if (atk.t >= total) {
        f.state = 'idle';
        f.stateT = 0;
        f.attack = null;
      }
      break;
    }
    case 'hit': {
      const stun = f.lastHitHeavy ? 0.38 : 0.26;
      if (f.stateT >= stun) { f.state = 'idle'; f.stateT = 0; }
      break;
    }
    case 'dash': {
      if (f.stateT >= 0.16) { f.state = 'idle'; f.stateT = 0; f.vx = 0; }
      break;
    }
    case 'ko':
    case 'win':
      f.vx = 0;
      break;
    default: {
      // idle / walk / jump / block: read the held keys.
      const wantBlock = input.block && f.onGround;
      if (wantBlock && f.state !== 'block') { f.state = 'block'; f.stateT = 0; f.vx = 0; }
      if (f.state === 'block' && !wantBlock) { f.state = 'idle'; f.stateT = 0; }
      f.blocking = f.state === 'block';
      if (f.state !== 'block') {
        if (input.move !== 0) {
          f.vx = input.move * f.spec.walkSpeed;
          if (f.onGround) f.state = 'walk';
          f.facing = input.move;
        } else {
          f.vx = 0;
          if (f.onGround) f.state = 'idle';
        }
      }
      if (!f.onGround) f.state = 'jump';
      break;
    }
  }

  // Gravity and ground.
  if (!f.onGround) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y; f.vy = 0; f.onGround = true;
      if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; }
      addDust(game.particles, f.x, GROUND_Y, 4, game.rng);
    }
  }
  f.x += f.vx * dt;
  f.x = clamp(f.x, ARENA_LEFT, ARENA_RIGHT);

  // Bodies cannot pass through each other: push apart on overlap.
  const overlap = (BODY_HALF * 2 + 4) - Math.abs(f.x - foe.x);
  if (overlap > 0 && Math.abs(f.y - foe.y) < BODY_TOP && foe.state !== 'ko') {
    const push = overlap / 2;
    const dir = f.x < foe.x ? -1 : 1;
    f.x = clamp(f.x + dir * push, ARENA_LEFT, ARENA_RIGHT);
    foe.x = clamp(foe.x - dir * push, ARENA_LEFT, ARENA_RIGHT);
  }
}

function stepProjectiles(game, dt) {
  for (const p of game.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
    // A projectile meeting the other fighter lands or is guarded.
    const foe = p.owner === game.p1 ? game.p2 : game.p1;
    if (!p.dead && Math.abs(p.x - foe.x) < BODY_HALF + p.r && Math.abs(p.y - (foe.y - 95)) < 110) {
      p.dead = true;
      const heavy = true;
      foe.lastHitHeavy = heavy;
      applyHit(p.owner, foe, p.owner.spec.special.damage, 200, 0.09, game);
      sfx.projectileHit();
      addBurst(game.particles, p.x, p.y, p.owner.spec.projectile, 10, game.rng);
    }
    // Two projectiles cancel each other in a burst.
    for (const q of game.projectiles) {
      if (q !== p && !q.dead && q.owner !== p.owner && Math.abs(q.x - p.x) < 30 && Math.abs(q.y - p.y) < 40) {
        p.dead = true; q.dead = true;
        addBurst(game.particles, (p.x + q.x) / 2, (p.y + q.y) / 2, '#ffffff', 12, game.rng);
        game.shakeT = Math.max(game.shakeT, 0.15);
        game.shakeMag = 5;
      }
    }
    if (p.x < ARENA_LEFT - 40 || p.x > ARENA_RIGHT + 40 || p.life <= 0) p.dead = true;
    // Trail embers / droplets.
    if (!p.dead && game.rng() < 0.6) {
      game.particles.push({
        kind: 'dot', x: p.x, y: p.y + (game.rng() - 0.5) * 16,
        vx: -p.vx * 0.08, vy: (game.rng() - 0.5) * 40,
        life: 0.3, maxLife: 0.3, size: 3 + game.rng() * 3,
        color: p.owner.spec.projectile,
      });
    }
  }
  game.projectiles = game.projectiles.filter((p) => !p.dead);
}

export function stepParticles(particles, dt) {
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'spark' || p.kind === 'dot') p.vy += 500 * dt;
    if (p.kind === 'dust') { p.vy -= 40 * dt; p.vx *= 0.98; }
    if (p.kind === 'ring') p.size += 260 * dt;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
}

/**
 * Advance one fixed tick of the fight. `inputs` is { p1, p2 } with
 * { move: -1|0|1, block: bool } held-key state. Queued attacks/jumps are
 * consumed by the caller through tryAttack/tryJump before this runs.
 */
export function stepFight(game, inputs, dt) {
  if (game.hitstop > 0) {
    game.hitstop -= dt;
    return;
  }
  stepFighter(game.p1, game.p2, inputs.p1, dt, game);
  stepFighter(game.p2, game.p1, inputs.p2, dt, game);
  stepProjectiles(game, dt);
  stepParticles(game.particles, dt);
  if (game.shakeT > 0) game.shakeT -= dt;
  game.time += dt;
}
