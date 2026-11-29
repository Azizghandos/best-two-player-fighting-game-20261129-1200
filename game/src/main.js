// Dusk Bridge Clash — the match state machine and the game loop.
// Phases: menu -> versus -> intro -> fight -> roundEnd -> (next round or
// matchEnd). The loop runs on a fixed 1/60 tick so the fight plays the same
// on any machine; rendering reads the simulation clock, never the wall
// clock, so a screenshot scene replays exactly.
//
// Screenshot mode: ?shot=fight|special|block|ko stages a deterministic
// scene through shots.js, steps it forward, renders once and sets
// window.__shotReady for the capture script.

import {
  STAGE_W, STAGE_H, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, mulberry32,
} from './config.js';
import {
  makeFighter, makeParticles, resetFighterForRound, stepFight, stepParticles,
  tryAttack, tryJump, noteMoveTap,
} from './fighters.js';
import { stepAI } from './ai.js';
import { drawGame, MENU_BUTTONS } from './render.js';
import { applyShot } from './shots.js';
import { attachInput, createInput, refreshHeld } from './input.js';
import { sfx, unlockAudio, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = STAGE_W;
canvas.height = STAGE_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const SHOT_MODE = shotName !== null;

function makeGame() {
  return {
    phase: 'menu',
    phaseT: 0,
    round: 1,
    mode: '2p',
    time: 0, // simulation clock; rendering animates from this, never Date
    timeLeft: ROUND_TIME,
    p1: makeFighter('ember', 420, 1),
    p2: makeFighter('tide', 860, -1),
    projectiles: [],
    particles: makeParticles(),
    hitstop: 0,
    shakeT: 0,
    shakeMag: 0,
    rng: mulberry32(20261129),
    roundWinner: null,
    roundEndKind: null,
    matchWinner: null,
    mouse: { x: -1, y: -1 },
  };
}

const game = makeGame();
const input = createInput();

function startVersus(mode) {
  game.mode = mode;
  game.round = 1;
  game.p1.wins = 0;
  game.p2.wins = 0;
  game.p2.ai = mode === '1p';
  game.p1.ai = false;
  game.phase = 'versus';
  game.phaseT = 0;
  game.time = 0;
  game.rng = mulberry32(20261129 + game.round);
  resetFighterForRound(game.p1, 420, 1);
  resetFighterForRound(game.p2, 860, -1);
  game.projectiles = [];
  game.particles = [];
  game.hitstop = 0;
  game.shakeT = 0;
  game.timeLeft = ROUND_TIME;
  unlockAudio();
}

function startRound() {
  game.phase = 'intro';
  game.phaseT = 0;
  game.timeLeft = ROUND_TIME;
  game.rng = mulberry32(20261129 + game.round * 7);
  resetFighterForRound(game.p1, 420, 1);
  resetFighterForRound(game.p2, 860, -1);
  game.projectiles = [];
  game.particles = [];
  game.hitstop = 0;
  game.shakeT = 0;
  game.roundWinner = null;
  game.roundEndKind = null;
}

function endRound(winner, kind) {
  game.phase = 'roundEnd';
  game.phaseT = 0;
  game.roundWinner = winner;
  game.roundEndKind = kind;
  if (winner) {
    winner.wins += 1;
    winner.state = 'win';
    winner.stateT = 0;
    const loser = winner === game.p1 ? game.p2 : game.p1;
    loser.state = 'ko';
    loser.stateT = 0;
    loser.y = GROUND_Y;
    loser.vx = 0;
    sfx.ko();
    game.shakeT = 0.4;
    game.shakeMag = 9;
  } else {
    sfx.bell();
  }
}

function endMatch(winner) {
  game.phase = 'matchEnd';
  game.phaseT = 0;
  game.matchWinner = winner;
  sfx.roundWin();
}

function toMenu() {
  game.phase = 'menu';
  game.phaseT = 0;
  game.p1.wins = 0;
  game.p2.wins = 0;
  game.p2.ai = false;
  resetFighterForRound(game.p1, 420, 1);
  resetFighterForRound(game.p2, 860, -1);
  game.projectiles = [];
  game.particles = [];
  game.hitstop = 0;
  game.shakeT = 0;
  game.timeLeft = ROUND_TIME;
}

function menuClick(x, y) {
  for (const b of MENU_BUTTONS) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      startVersus(b.id === 'mode1' ? '1p' : '2p');
      return true;
    }
  }
  return false;
}

function onAction(ev) {
  unlockAudio();
  if (ev.type === 'mute') {
    setMuted(!isMuted());
    return;
  }
  if (SHOT_MODE) return; // screenshot scenes ignore live input

  if (ev.type === 'click') {
    game.mouse.x = input.mouse.clickX;
    game.mouse.y = input.mouse.clickY;
    if (game.phase === 'menu') menuClick(input.mouse.clickX, input.mouse.clickY);
    return;
  }
  if (ev.type === 'escape') {
    if (game.phase !== 'menu') toMenu();
    return;
  }
  if (ev.type === 'rematch') {
    if (game.phase === 'matchEnd' || game.phase === 'roundEnd') startVersus(game.mode);
    return;
  }
  if (game.phase === 'menu') {
    if (ev.type === 'mode1') startVersus('1p');
    else if (ev.type === 'mode2' || ev.type === 'confirm') startVersus('2p');
    return;
  }
  if (game.phase === 'matchEnd') {
    if (ev.type === 'confirm') startVersus(game.mode);
    return;
  }
  if (game.phase !== 'fight') return;

  const fighter = ev.player === 1 ? game.p1 : game.p2;
  if (ev.type === 'moveTap') {
    noteMoveTap(fighter, ev.dir, game.time);
  } else if (ev.type === 'jump') {
    tryJump(fighter);
  } else if (ev.type === 'jab' || ev.type === 'kick' || ev.type === 'special') {
    tryAttack(fighter, ev.type, game.time);
  }
}

attachInput(input, canvas, () => game.time, onAction);

// Keep the canvas fitted to the window (letterboxed, logical 1280x720).
function fitCanvas() {
  const scale = Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  canvas.style.width = `${Math.floor(STAGE_W * scale)}px`;
  canvas.style.height = `${Math.floor(STAGE_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const STEP = 1 / 60;
let last = performance.now();
let acc = 0;

function update(dt) {
  game.phaseT += dt;
  if (game.phase === 'versus') {
    if (game.phaseT >= 1.5) startRound();
    return;
  }
  if (game.phase === 'intro') {
    if (game.phaseT >= 0.9) {
      game.phase = 'fight';
      game.phaseT = 0;
      sfx.bell();
    }
    return;
  }
  if (game.phase === 'roundEnd') {
    // Let the KO banner breathe, then the next round or the match result.
    // Sparks and dust keep drifting while the banner is up.
    stepParticles(game.particles, dt);
    if (game.phaseT >= 2.4) {
      if (game.roundWinner && game.roundWinner.wins >= ROUNDS_TO_WIN) {
        endMatch(game.roundWinner);
      } else {
        game.round += 1;
        startRound();
      }
    }
    return;
  }
  if (game.phase !== 'fight') return;

  // Timer.
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    const winner = game.p1.hp === game.p2.hp ? null
      : game.p1.hp > game.p2.hp ? game.p1 : game.p2;
    endRound(winner, 'time');
    return;
  }

  // CPU drives player 2 in one-player mode.
  refreshHeld(input);
  if (game.p2.ai) stepAI(game, game.p2, game.p1, input.p2, dt);

  stepFight(game, { p1: input.p1, p2: input.p2 }, dt);

  // A fighter at zero health ends the round.
  if (game.p1.hp <= 0 || game.p2.hp <= 0) {
    const winner = game.p1.hp <= 0 ? game.p2 : game.p1;
    endRound(winner, 'ko');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += elapsed;
  let n = 0;
  while (acc >= STEP && n < 5) {
    update(STEP);
    acc -= STEP;
    n++;
  }
  if (n === 5) acc = 0;
  drawGame(ctx, game);
}

// Screenshot mode: stage the scene, step it, render once, signal readiness.
if (SHOT_MODE) {
  const plan = applyShot(game, shotName);
  // The scene's own steps already ran inside applyShot; render the frame.
  drawGame(ctx, game);
  window.__shotReady = true;
  window.__game = game;
} else {
  window.__game = game;
  requestAnimationFrame(frame);
}
