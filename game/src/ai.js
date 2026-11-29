// Dusk Bridge Clash — a simple CPU opponent for one-player mode.
// It re-decides every few hundred milliseconds: close in when far, strike
// when in reach, guard when the other fighter winds up, and spend meter on a
// projectile when the distance is right. It plays by the same rules and the
// same input path as a human: it only ever sets held keys and queues attacks.

import { tryAttack, tryJump, tryDash } from './fighters.js';

const REACT = 0.28; // seconds between decisions

/** Drive one fighter for a tick. Returns nothing; mutates `input` + fighter. */
export function stepAI(game, me, foe, input, dt) {
  me.aiT -= dt;
  const dist = Math.abs(foe.x - me.x);
  const toward = foe.x > me.x ? 1 : -1;

  // Hold the current plan until the timer runs out.
  if (me.aiT > 0 && me.aiPlan) {
    input.move = me.aiPlan.move;
    input.block = me.aiPlan.block;
    return;
  }

  const plan = { move: 0, block: false };
  const r = game.rng();

  // Guard first: if the foe is mid-swing and close, block sometimes.
  if (foe.attack && foe.attack.phase !== 'recover' && dist < 190 && r < 0.5) {
    plan.block = true;
    me.aiT = 0.22 + r * 0.2;
    me.aiPlan = plan;
    input.move = 0;
    input.block = true;
    return;
  }

  // Dodge an incoming projectile by jumping or blocking.
  const incoming = game.projectiles.find((p) => p.owner === foe);
  if (incoming && Math.abs(incoming.x - me.x) < 300) {
    if (r < 0.5) {
      tryJump(me);
    } else {
      plan.block = true;
    }
    me.aiT = 0.3;
    me.aiPlan = plan;
    input.move = plan.move;
    input.block = plan.block;
    return;
  }

  if (dist > 300) {
    // Far: walk in, dash in sometimes, or throw a projectile when meter is up.
    if (me.meter >= 30 && r < 0.35) {
      tryAttack(me, 'special', game.time);
    } else if (r < 0.18) {
      tryDash(me, toward, game.time);
      plan.move = toward;
    } else {
      plan.move = toward;
    }
    me.aiT = REACT + r * 0.25;
  } else if (dist > 120) {
    // Mid range: close in, jump in now and then, or fire from here.
    if (me.meter >= 30 && r < 0.22) {
      tryAttack(me, 'special', game.time);
    } else if (r < 0.16) {
      tryJump(me);
      plan.move = toward;
    } else {
      plan.move = toward;
    }
    me.aiT = REACT + r * 0.2;
  } else {
    // In reach: strike, vary the attack, sometimes step back to breathe.
    if (r < 0.45) {
      tryAttack(me, 'jab', game.time);
    } else if (r < 0.72) {
      tryAttack(me, 'kick', game.time);
    } else if (r < 0.82) {
      plan.move = -toward; // back off a step
    } else {
      plan.block = true; // bait: hold guard a beat
    }
    me.aiT = 0.2 + r * 0.25;
  }

  me.aiPlan = plan;
  input.move = plan.move;
  input.block = plan.block;
}
