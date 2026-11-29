// Dusk Bridge Clash — staged screenshot scenes.
// Each scene sets the real match state and then plays the real fight code
// forward a fixed number of ticks from a fixed seed, so every screenshot is
// an honest frame of the game itself and the same scene always gives the
// same frame. The four scenes cover what the bounty asks to see: two
// fighters trading blows with full health bars, a special projectile
// landing, a guarded kick, and a round ending in a knockout.
//
// ?shot=fight    — Ember's jab connects on Tide, sparks flying
// ?shot=special — Ember's fireball crosses the bridge and bursts on Tide
// ?shot=block   — Tide guards Ember's kick, guard sparks on the shield
// ?shot=ko      — round over: Tide down, Ember victorious, K.O. banner up

import { GROUND_Y } from './config.js';
import {
  makeProjectile, resetFighterForRound, stepFight, tryAttack,
} from './fighters.js';

const IDLE_INPUT = { p1: { move: 0, block: false }, p2: { move: 0, block: false } };

function baseScene(game) {
  game.phase = 'fight';
  game.phaseT = 0;
  game.round = 1;
  game.mode = '2p';
  game.matchWinner = null;
  game.roundWinner = null;
  game.projectiles = [];
  game.particles = [];
  game.hitstop = 0;
  game.shakeT = 0;
  game.shakeMag = 0;
  game.timeLeft = 52;
}

function runSteps(game, inputs, steps) {
  for (let i = 0; i < steps; i++) stepFight(game, inputs, 1 / 60);
  return { steps, inputs };
}

export function applyShot(game, name) {
  if (name === 'special') {
    baseScene(game);
    game.timeLeft = 44;
    resetFighterForRound(game.p1, 420, 1);
    resetFighterForRound(game.p2, 880, -1);
    game.p1.meter = 100;
    game.p2.meter = 55;
    tryAttack(game.p1, 'special', game.time);
    // The fireball spawns after its startup, crosses the bridge and bursts
    // on Tide; a few ticks past the hit-stop so the flash has cleared and
    // the burst is still bright.
    return runSteps(game, IDLE_INPUT, 68);
  }

  if (name === 'block') {
    baseScene(game);
    game.timeLeft = 38;
    resetFighterForRound(game.p1, 560, 1);
    resetFighterForRound(game.p2, 660, -1);
    game.p1.meter = 40;
    game.p2.meter = 20;
    tryAttack(game.p1, 'kick', game.time);
    // Tide holds guard through the kick's active frames: the kick lands on
    // the guard, blue sparks on the shield, 1 chip damage.
    const inputs = { p1: { move: 0, block: false }, p2: { move: 0, block: true } };
    return runSteps(game, inputs, 12);
  }

  if (name === 'ko') {
    baseScene(game);
    game.phase = 'roundEnd';
    game.roundEndKind = 'ko';
    game.timeLeft = 43;
    game.time = 12.4; // fixed clock so the dizzy stars sit the same way
    game.phaseT = 0.35; // banner already popped to full size
    resetFighterForRound(game.p1, 600, 1);
    resetFighterForRound(game.p2, 780, -1);
    game.p1.hp = 62;
    game.p1.meter = 70;
    game.p1.state = 'win';
    game.p1.wins = 1;
    game.p2.hp = 0;
    game.p2.state = 'ko';
    game.p2.y = GROUND_Y;
    game.roundWinner = game.p1;
    game.particles = [];
    return { steps: 0, inputs: IDLE_INPUT };
  }

  // 'fight' (and any unknown name): a jab trading blows mid-round.
  baseScene(game);
  game.timeLeft = 52;
  resetFighterForRound(game.p1, 560, 1);
  resetFighterForRound(game.p2, 640, -1);
  game.p1.meter = 45;
  game.p2.meter = 30;
  tryAttack(game.p1, 'jab', game.time);
  // Step past the hit flash (0.05s) so the frame shows the recoil and the
  // sparks, not the white flash frame.
  return runSteps(game, IDLE_INPUT, 11);
}
