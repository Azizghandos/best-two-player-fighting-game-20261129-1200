// Dusk Bridge Clash — everything the player sees, drawn with Canvas 2D.
// The stage is a stone bridge over the sea at dusk, painted fresh each
// frame: sky, low sun, waves, cliffs, deck, pillars and lanterns. Fighters
// are vector figures with distinct silhouettes — Ember slim with flame hair
// and a trailing scarf, Tide broad with a wave crest and a sash — posed from
// their combat state, so a jab, a block and a knockout all read at a glance.

import { STAGE_W, STAGE_H, GROUND_Y, MAX_HP, MAX_METER, SPECIAL_COST, clamp, lerp } from './config.js';

// Menu buttons in logical coordinates; main.js tests clicks against these.
export const MENU_BUTTONS = [
  { id: 'mode1', x: 340, y: 430, w: 280, h: 64, label: '1 PLAYER', sub: 'vs CPU Tide' },
  { id: 'mode2', x: 660, y: 430, w: 280, h: 64, label: '2 PLAYERS', sub: 'local versus' },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// ---------------------------------------------------------------- the stage

function drawStage(ctx, t) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, '#241640');
  sky.addColorStop(0.45, '#6b2d5e');
  sky.addColorStop(0.75, '#e2603c');
  sky.addColorStop(1, '#ffb35c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_W, 560);

  // Low sun and its glow.
  const sunX = 640, sunY = 470;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  glow.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 150, 70, 0.35)');
  glow.addColorStop(1, 'rgba(255, 150, 70, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Slow clouds.
  ctx.fillStyle = 'rgba(255, 190, 150, 0.28)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 317 + t * 12) % 1500) - 110;
    const cy = 90 + i * 52;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 90, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 60, cy + 8, 70, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant cliffs, dark against the sunset.
  ctx.fillStyle = '#3a2350';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(0, 470); ctx.lineTo(120, 430); ctx.lineTo(230, 480); ctx.lineTo(330, 445);
  ctx.lineTo(430, 500); ctx.lineTo(520, 560);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(STAGE_W, 560);
  ctx.lineTo(STAGE_W, 460); ctx.lineTo(1160, 425); ctx.lineTo(1060, 480); ctx.lineTo(960, 450);
  ctx.lineTo(880, 510); ctx.lineTo(800, 560);
  ctx.closePath(); ctx.fill();

  // The sea under the bridge, with travelling wave lines.
  const sea = ctx.createLinearGradient(0, 560, 0, STAGE_H);
  sea.addColorStop(0, '#2c4d7a');
  sea.addColorStop(1, '#12233d');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 560, STAGE_W, STAGE_H - 560);
  ctx.strokeStyle = 'rgba(140, 200, 235, 0.35)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 4; row++) {
    const y = 588 + row * 30;
    ctx.beginPath();
    for (let x = 0; x <= STAGE_W; x += 16) {
      const w = Math.sin((x + t * (30 + row * 14)) * 0.02 + row * 2) * 4;
      if (x === 0) ctx.moveTo(x, y + w); else ctx.lineTo(x, y + w);
    }
    ctx.stroke();
  }
  // Sun glitter on the water.
  ctx.fillStyle = 'rgba(255, 190, 90, 0.25)';
  for (let i = 0; i < 14; i++) {
    const gx = 560 + ((i * 53 + Math.floor(t * 20)) % 160) - 80 + Math.sin(t * 2 + i) * 8;
    ctx.fillRect(gx, 575 + i * 9, 34 - i, 3);
  }

  // Bridge pillars rising out of the sea.
  ctx.fillStyle = '#4a3a52';
  for (const px of [180, 640, 1100]) {
    ctx.fillRect(px - 26, 600, 52, 120);
    ctx.fillStyle = '#5d4a66';
    ctx.fillRect(px - 34, 592, 68, 14);
    ctx.fillStyle = '#4a3a52';
  }

  // The deck: stone slabs with seams, darker at the edges so fighters pop.
  const deck = ctx.createLinearGradient(0, GROUND_Y - 26, 0, GROUND_Y + 46);
  deck.addColorStop(0, '#8d7d6b');
  deck.addColorStop(0.25, '#6f6154');
  deck.addColorStop(1, '#4c4238');
  ctx.fillStyle = deck;
  ctx.fillRect(0, GROUND_Y - 26, STAGE_W, 72);
  ctx.fillStyle = '#7a6a5c';
  ctx.fillRect(0, GROUND_Y - 26, STAGE_W, 8);
  ctx.strokeStyle = 'rgba(40, 30, 22, 0.55)';
  ctx.lineWidth = 2;
  for (let x = 40; x < STAGE_W; x += 120) {
    ctx.beginPath(); ctx.moveTo(x, GROUND_Y - 18); ctx.lineTo(x, GROUND_Y + 46); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, GROUND_Y + 14); ctx.lineTo(STAGE_W, GROUND_Y + 14); ctx.stroke();

  // Rope rails and lantern posts at both ends of the deck.
  ctx.strokeStyle = '#3d2f26';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, GROUND_Y - 96); ctx.quadraticCurveTo(320, GROUND_Y - 60, 640, GROUND_Y - 96); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(640, GROUND_Y - 96); ctx.quadraticCurveTo(960, GROUND_Y - 60, STAGE_W, GROUND_Y - 96); ctx.stroke();
  for (const px of [60, 640, 1220]) {
    ctx.fillStyle = '#3d2f26';
    ctx.fillRect(px - 5, GROUND_Y - 130, 10, 108);
    // Hanging lantern, warm glow.
    const flick = 0.75 + Math.sin(t * 6 + px) * 0.08;
    const lg = ctx.createRadialGradient(px, GROUND_Y - 118, 2, px, GROUND_Y - 118, 34);
    lg.addColorStop(0, `rgba(255, 200, 110, ${0.55 * flick})`);
    lg.addColorStop(1, 'rgba(255, 200, 110, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(px - 34, GROUND_Y - 152, 68, 68);
    ctx.fillStyle = '#ffb84d';
    roundRect(ctx, px - 9, GROUND_Y - 128, 18, 22, 4);
    ctx.fill();
    ctx.fillStyle = '#7a4a12';
    ctx.fillRect(px - 11, GROUND_Y - 132, 22, 5);
  }
}

// ---------------------------------------------------------------- fighters

function drawFighter(ctx, f, t) {
  const s = f.spec;
  const airH = clamp((GROUND_Y - f.y) / 220, 0, 1); // 0 on ground, 1 high jump
  const shadowW = 62 * (1 - airH * 0.45);
  const shadowA = 0.32 * (1 - airH * 0.6);

  // Ground shadow.
  ctx.fillStyle = `rgba(20, 12, 8, ${shadowA})`;
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 10, shadowW, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, f.y);

  if (f.state === 'ko') {
    // Lying flat on the deck, head toward the side that hit them.
    ctx.rotate(-Math.PI / 2 * f.facing);
    ctx.translate(0, 14);
    drawBody(ctx, f, t, { lying: true });
    ctx.restore();
    drawKoStars(ctx, f, t);
    return;
  }

  ctx.scale(f.facing, 1);
  drawBody(ctx, f, t, { lying: false });
  ctx.restore();
}

function drawKoStars(ctx, f, t) {
  // Dizzy stars circling the fallen fighter's head.
  const hx = f.x - f.facing * 78;
  const hy = f.y - 26;
  ctx.fillStyle = '#ffe08a';
  for (let i = 0; i < 3; i++) {
    const a = t * 2.4 + (i * Math.PI * 2) / 3;
    const sx = hx + Math.cos(a) * 22;
    const sy = hy + Math.sin(a) * 10 - 8;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 6); ctx.lineTo(sx + 2, sy - 2); ctx.lineTo(sx + 6, sy);
    ctx.lineTo(sx + 2, sy + 2); ctx.lineTo(sx, sy + 6); ctx.lineTo(sx - 2, sy + 2);
    ctx.lineTo(sx - 6, sy); ctx.lineTo(sx - 2, sy - 2);
    ctx.closePath(); ctx.fill();
  }
}

/**
 * The figure itself, in local space: origin at the feet, facing +x.
 * Poses come from state: idle bob, walk cycle, jump tuck, attack reach,
 * guard crouch, hit lean, win raise. `lying` rotates the whole body flat.
 */
function drawBody(ctx, f, t, { lying }) {
  const s = f.spec;
  const broad = f.id === 'tide';
  const bob = f.state === 'idle' ? Math.sin(t * 3 + f.x) * 2 : 0;
  const crouch = f.state === 'block' ? 10 : 0;
  const lean = f.state === 'hit' ? -0.28 : f.state === 'attack' && f.attack?.kind === 'kick' ? -0.16 : 0.04;
  const hipY = -78 + crouch - bob * 0.4;
  const shoulderY = -124 + crouch * 0.7 - bob;
  const headY = -142 + crouch * 0.7 - bob;
  const flash = f.flashT > 0;
  const skin = flash ? '#ffffff' : s.skin;
  const cloth = flash ? '#ffffff' : s.cloth;
  const clothDark = flash ? '#dddddd' : s.clothDark;

  ctx.save();
  if (lying) ctx.translate(0, 0);
  ctx.rotate(lean);

  // Back leg.
  const walkPhase = f.state === 'walk' ? Math.sin(t * 11 + f.x * 0.05) * 14 : 0;
  const backFootX = -16 - walkPhase * 0.5;
  const backFootY = f.state === 'jump' ? -26 : 0;
  limb(ctx, 0, hipY, -8, hipY + 38, 12, clothDark);
  limb(ctx, -8, hipY + 38, backFootX, backFootY, 11, clothDark);

  // Back arm.
  const guardArm = f.state === 'block';
  limb(ctx, 0, shoulderY, -14, shoulderY + 34, 10, clothDark);
  limb(ctx, -14, shoulderY + 34, guardArm ? 16 : -22, guardArm ? shoulderY + 22 : shoulderY + 52, 9, skin);

  // Torso: a tapered slab, broader for Tide.
  ctx.fillStyle = cloth;
  ctx.beginPath();
  const topW = broad ? 17 : 13;
  const botW = broad ? 19 : 14;
  ctx.moveTo(-botW, hipY);
  ctx.lineTo(-topW, shoulderY);
  ctx.lineTo(topW, shoulderY);
  ctx.lineTo(botW, hipY);
  ctx.closePath();
  ctx.fill();
  // Belt / sash.
  ctx.fillStyle = s.trim;
  ctx.fillRect(-botW, hipY - 8, botW * 2, 6);
  if (f.id === 'tide') {
    // Sash end hanging down the front.
    ctx.fillStyle = s.trim;
    ctx.beginPath();
    ctx.moveTo(6, hipY - 6); ctx.lineTo(16, hipY - 6);
    ctx.lineTo(14, hipY + 26 + Math.sin(t * 4) * 3); ctx.lineTo(4, hipY + 24);
    ctx.closePath(); ctx.fill();
  } else {
    // Ember's scarf trailing behind, waving.
    ctx.strokeStyle = '#c22e18';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, shoulderY + 6);
    const wave = Math.sin(t * 6) * 6;
    ctx.quadraticCurveTo(-26, shoulderY + 2 + wave, -44, shoulderY + 14 + wave * 1.6);
    ctx.stroke();
  }

  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(3, headY, 15, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: determined, or X when knocked out.
  ctx.strokeStyle = '#241a12';
  ctx.lineWidth = 2;
  if (lying) {
    for (const ex of [7, 13]) {
      ctx.beginPath();
      ctx.moveTo(ex - 3, headY - 5); ctx.lineTo(ex + 3, headY + 1);
      ctx.moveTo(ex + 3, headY - 5); ctx.lineTo(ex - 3, headY + 1);
      ctx.stroke();
    }
  } else {
    ctx.beginPath(); ctx.arc(9, headY - 2, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(15, headY - 2, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, headY + 7); ctx.lineTo(14, headY + 7); ctx.stroke();
  }

  // Hair: Ember's flame spikes, Tide's wave crest.
  ctx.fillStyle = flash ? '#ffffff' : s.hair;
  if (f.id === 'ember') {
    ctx.beginPath();
    ctx.moveTo(-12, headY - 4);
    ctx.lineTo(-16, headY - 22); ctx.lineTo(-8, headY - 14);
    ctx.lineTo(-4, headY - 30); ctx.lineTo(2, headY - 16);
    ctx.lineTo(10, headY - 26); ctx.lineTo(12, headY - 12);
    ctx.lineTo(18, headY - 6); ctx.lineTo(12, headY + 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : s.hairTip;
    ctx.beginPath();
    ctx.moveTo(-4, headY - 30); ctx.lineTo(2, headY - 16); ctx.lineTo(10, headY - 26);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-12, headY - 2);
    ctx.quadraticCurveTo(-14, headY - 26, 2, headY - 24);
    ctx.quadraticCurveTo(16, headY - 22, 14, headY - 6);
    ctx.quadraticCurveTo(8, headY - 14, 0, headY - 12);
    ctx.quadraticCurveTo(-6, headY - 10, -12, headY - 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : s.hairTip;
    ctx.beginPath();
    ctx.moveTo(-6, headY - 20); ctx.quadraticCurveTo(4, headY - 26, 12, headY - 14);
    ctx.quadraticCurveTo(4, headY - 18, -6, headY - 20);
    ctx.closePath(); ctx.fill();
  }

  // Front leg.
  const frontFootX = 14 + walkPhase * 0.5;
  const frontFootY = f.state === 'jump' ? -30 : 0;
  if (f.state === 'attack' && f.attack?.kind === 'kick' && f.attack.phase !== 'recover') {
    // Extended kick: foot reaches toward the foe.
    const ext = f.attack.phase === 'active' ? 1 : 0.45;
    const kx = 20 + 58 * ext;
    const ky = hipY + 18 - 46 * ext;
    limb(ctx, 0, hipY, kx * 0.55, hipY + 26 - 20 * ext, 13, cloth);
    limb(ctx, kx * 0.55, hipY + 26 - 20 * ext, kx, ky, 12, cloth);
    ctx.fillStyle = clothDark;
    ctx.beginPath(); ctx.arc(kx + 4, ky, 8, 0, Math.PI * 2); ctx.fill();
  } else {
    limb(ctx, 0, hipY, 8, hipY + 38, 13, cloth);
    limb(ctx, 8, hipY + 38, frontFootX, frontFootY, 12, cloth);
  }

  // Front arm.
  if (f.state === 'attack' && f.attack?.kind === 'jab') {
    const ext = f.attack.phase === 'active' ? 1 : f.attack.phase === 'startup' ? 0.25 : 0.5;
    const fx = 16 + 44 * ext;
    const fy = shoulderY + 14 - 6 * ext;
    limb(ctx, 0, shoulderY, fx * 0.6, shoulderY + 8, 11, cloth);
    limb(ctx, fx * 0.6, shoulderY + 8, fx, fy, 10, skin);
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(fx + 3, fy, 7, 0, Math.PI * 2); ctx.fill();
  } else if (f.state === 'attack' && f.attack?.kind === 'special') {
    // Both palms forward, charging the projectile.
    const ch = f.attack.phase === 'startup' ? 1 : 0.4;
    limb(ctx, 0, shoulderY, 20, shoulderY + 10, 11, cloth);
    limb(ctx, 20, shoulderY + 10, 34, shoulderY + 2, 10, skin);
    ctx.fillStyle = s.projectile;
    ctx.globalAlpha = 0.55 + 0.4 * ch;
    ctx.beginPath(); ctx.arc(40, shoulderY + 2, 10 + 6 * ch, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  } else if (guardArm) {
    limb(ctx, 0, shoulderY, 14, shoulderY + 30, 11, cloth);
    limb(ctx, 14, shoulderY + 30, 26, shoulderY + 6, 10, skin);
  } else if (f.state === 'win') {
    // Victorious fist raised.
    limb(ctx, 0, shoulderY, 10, shoulderY - 34, 11, cloth);
    limb(ctx, 10, shoulderY - 34, 16, shoulderY - 52, 10, skin);
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(16, shoulderY - 54, 7, 0, Math.PI * 2); ctx.fill();
  } else if (f.state === 'hit') {
    limb(ctx, 0, shoulderY, -18, shoulderY - 6, 11, cloth);
    limb(ctx, -18, shoulderY - 6, -30, shoulderY - 22, 10, skin);
  } else {
    // Ready guard: fists up, gently bobbing.
    const guardBob = Math.sin(t * 3 + f.x) * 2;
    limb(ctx, 0, shoulderY, 16, shoulderY + 26, 11, cloth);
    limb(ctx, 16, shoulderY + 26, 26, shoulderY + 4 + guardBob, 10, skin);
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(27, shoulderY + 2 + guardBob, 7, 0, Math.PI * 2); ctx.fill();
  }

  // Guard shimmer while blocking.
  if (guardArm) {
    ctx.strokeStyle = 'rgba(159, 216, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(30, shoulderY + 8, 34, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = 'rgba(159, 216, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(30, shoulderY + 8, 34, -1.1, 1.1);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- projectiles & particles

function drawProjectile(ctx, p, t) {
  const flick = 1 + Math.sin(t * 22 + p.x * 0.05) * 0.12;
  const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r * 1.5 * flick);
  if (p.kind === 'ember') {
    grad.addColorStop(0, '#fff3b0');
    grad.addColorStop(0.45, '#ff8a1a');
    grad.addColorStop(1, 'rgba(226, 60, 20, 0)');
  } else {
    grad.addColorStop(0, '#d8fbff');
    grad.addColorStop(0.45, '#2ec8e8');
    grad.addColorStop(1, 'rgba(20, 90, 160, 0)');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 1.5 * flick, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.kind === 'ember' ? '#ffd23e' : '#aef3ff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 2;
      const len = p.size * 2;
      ctx.beginPath();
      ctx.moveTo(p.x - len, p.y); ctx.lineTo(p.x + len, p.y);
      ctx.moveTo(p.x, p.y - len); ctx.lineTo(p.x, p.y + len);
      ctx.stroke();
    } else if (p.kind === 'dot') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a + 1, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'dust') {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a * 0.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD

function healthBar(ctx, x, y, w, h, frac, flip, color, low) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 8, 16, 0.85)';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  const fw = Math.max(0, (w - 6) * clamp(frac, 0, 1));
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (low) { grad.addColorStop(0, '#ff5a3c'); grad.addColorStop(1, '#ff2a1a'); }
  else { grad.addColorStop(0, '#ffe14d'); grad.addColorStop(1, '#ffb52e'); }
  ctx.fillStyle = grad;
  if (flip) {
    roundRect(ctx, x + w - 3 - fw, y + 3, fw, h - 6, 3);
  } else {
    roundRect(ctx, x + 3, y + 3, fw, h - 6, 3);
  }
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.9)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 5);
  ctx.stroke();
  ctx.restore();
}

function drawHUD(ctx, game) {
  const { p1, p2 } = game;
  ctx.textBaseline = 'alphabetic';

  // Health bars.
  healthBar(ctx, 40, 26, 500, 26, p1.hp / MAX_HP, false, null, p1.hp <= 25);
  healthBar(ctx, 740, 26, 500, 26, p2.hp / MAX_HP, true, null, p2.hp <= 25);
  // Meter bars.
  ctx.fillStyle = 'rgba(10, 8, 16, 0.7)';
  roundRect(ctx, 40, 58, 500, 10, 4); ctx.fill();
  roundRect(ctx, 740, 58, 500, 10, 4); ctx.fill();
  ctx.fillStyle = p1.spec.accent;
  roundRect(ctx, 42, 60, 496 * clamp(p1.meter / MAX_METER, 0, 1), 6, 3); ctx.fill();
  ctx.fillStyle = p2.spec.accent;
  const m2 = 496 * clamp(p2.meter / MAX_METER, 0, 1);
  roundRect(ctx, 740 + 498 - m2, 60, m2, 6, 3); ctx.fill();

  // Names and round pips.
  ctx.font = '700 20px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER  ·  P1', 44, 92);
  ctx.textAlign = 'right';
  ctx.fillText('P2  ·  TIDE', 1236, 92);
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(56 + i * 24, 104, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < p2.wins ? '#ffd23e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(1224 - i * 24, 104, 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.font = '600 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = p1.meter >= SPECIAL_COST ? '#ffd23e' : 'rgba(255,255,255,0.55)';
  ctx.textAlign = 'left';
  ctx.fillText(p1.meter >= SPECIAL_COST ? 'SPECIAL READY — press H' : 'METER', 44, 116);
  ctx.fillStyle = p2.meter >= SPECIAL_COST ? '#7df3ff' : 'rgba(255,255,255,0.55)';
  ctx.textAlign = 'right';
  ctx.fillText(p2.meter >= SPECIAL_COST ? 'SPECIAL READY — press .' : 'METER', 1236, 116);

  // Timer in the middle.
  const low = game.timeLeft <= 10 && game.phase === 'fight';
  ctx.fillStyle = low && Math.floor(game.time * 4) % 2 === 0 ? '#ff3b2d' : 'rgba(10, 8, 16, 0.85)';
  ctx.beginPath(); ctx.arc(640, 48, 36, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(640, 48, 36, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = '700 30px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(game.timeLeft))), 640, 59);

  // Controls reminder at the bottom.
  ctx.font = '600 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.textAlign = 'left';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H special', 40, 706);
  ctx.textAlign = 'right';
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · K jab · L kick · . special', 1240, 706);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.fillText('M mute · R rematch · Esc menu', 640, 706);
}

// ---------------------------------------------------------------- banners & screens

function bannerText(ctx, text, y, size, color, scale) {
  ctx.save();
  ctx.translate(640, y);
  ctx.scale(scale, scale);
  ctx.font = `900 ${size}px "Arial Black", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 10, 5, 0.9)';
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = color;
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawMenu(ctx, game) {
  ctx.fillStyle = 'rgba(16, 10, 28, 0.55)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 64px "Arial Black", system-ui, sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20, 10, 5, 0.9)';
  ctx.strokeText('DUSK BRIDGE CLASH', 640, 150);
  ctx.fillText('DUSK BRIDGE CLASH', 640, 150);
  ctx.fillStyle = '#fff';
  ctx.font = '600 22px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('Ember, the Spark Striker, meets Tide, the Wave Warden —', 640, 196);
  ctx.fillText('two fighters, one stone bridge over the sea at dusk.', 640, 226);

  for (const b of MENU_BUTTONS) {
    const hover = game.mouse.x >= b.x && game.mouse.x <= b.x + b.w
      && game.mouse.y >= b.y && game.mouse.y <= b.y + b.h;
    ctx.fillStyle = hover ? '#ffd23e' : 'rgba(20, 14, 30, 0.9)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.stroke();
    ctx.fillStyle = hover ? '#241408' : '#fff';
    ctx.font = '900 26px "Arial Black", system-ui, sans-serif';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 30);
    ctx.font = '600 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillStyle = hover ? '#5a3a08' : '#ffd23e';
    ctx.fillText(b.sub, b.x + b.w / 2, b.y + 52);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 16px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('Press 1 for one player (CPU Tide) · 2 for two players · Enter starts 2P', 640, 540);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '600 14px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('Best of 3 rounds · 60 second timer · first to 2 round wins takes the bridge', 640, 568);
  ctx.fillText('Double-tap A/D or ←/→ to dash · blocking stops chip damage · specials need 30 meter', 640, 592);
}

function drawVersus(ctx, game) {
  ctx.fillStyle = 'rgba(16, 10, 28, 0.72)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  ctx.textAlign = 'center';
  ctx.font = '900 72px "Arial Black", system-ui, sans-serif';
  ctx.fillStyle = '#ff6a2a';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20, 10, 5, 0.9)';
  ctx.strokeText('EMBER', 380, 330);
  ctx.fillText('EMBER', 380, 330);
  ctx.fillStyle = '#37b6c9';
  ctx.strokeText('TIDE', 900, 330);
  ctx.fillText('TIDE', 900, 330);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 56px "Arial Black", system-ui, sans-serif';
  ctx.strokeText('VS', 640, 330);
  ctx.fillText('VS', 640, 330);
  ctx.fillStyle = '#fff';
  ctx.font = '600 24px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(`ROUND ${game.round}  ·  FIRST TO ${2} ROUND WINS`, 640, 400);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '600 16px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(game.mode === '1p' ? 'One player — Tide is driven by the CPU' : 'Two players — share the keyboard', 640, 440);
}

function drawMatchEnd(ctx, game) {
  ctx.fillStyle = 'rgba(16, 10, 28, 0.78)';
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  const winner = game.matchWinner;
  ctx.textAlign = 'center';
  ctx.font = '900 58px "Arial Black", system-ui, sans-serif';
  ctx.fillStyle = winner.spec.accent;
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20, 10, 5, 0.9)';
  ctx.strokeText(`${winner.name} WINS THE MATCH`, 640, 300);
  ctx.fillText(`${winner.name} WINS THE MATCH`, 640, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '600 24px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(`Rounds: Ember ${game.p1.wins} — ${game.p2.wins} Tide`, 640, 350);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '600 18px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('Press R to run it back · Esc for the menu', 640, 400);
}

// ---------------------------------------------------------------- main draw

export function drawGame(ctx, game) {
  const t = game.time;
  ctx.save();
  if (game.shakeT > 0) {
    const m = game.shakeMag * (game.shakeT / 0.22);
    ctx.translate((game.rng() - 0.5) * m * 2, (game.rng() - 0.5) * m * 2);
  }
  drawStage(ctx, t);
  // Draw the fighter further back first (lower y is further back here: same
  // ground, so draw the one the other faces last is fine — keep p2 first).
  drawFighter(ctx, game.p2, t);
  drawFighter(ctx, game.p1, t);
  for (const p of game.projectiles) drawProjectile(ctx, p, t);
  drawParticles(ctx, game.particles);
  ctx.restore();

  if (game.phase !== 'menu') drawHUD(ctx, game);

  if (game.phase === 'menu') {
    drawMenu(ctx, game);
  } else if (game.phase === 'versus') {
    drawVersus(ctx, game);
  } else if (game.phase === 'intro') {
    bannerText(ctx, `ROUND ${game.round}`, 300, 54, '#fff', 1);
    const s = clamp(1 + (0.9 - game.phaseT) * 0.4, 1, 1.4);
    bannerText(ctx, 'FIGHT!', 400, 84, '#ffd23e', game.phaseT < 0.25 ? s : 1);
  } else if (game.phase === 'roundEnd') {
    const pop = game.phaseT < 0.18 ? 0.6 + (game.phaseT / 0.18) * 0.5 : 1.1 - Math.min(0.1, (game.phaseT - 0.18) * 0.1);
    if (game.roundWinner) {
      bannerText(ctx, game.roundEndKind === 'time' ? 'TIME UP!' : 'K.O.!', 300, 96, '#ff3b2d', pop);
      bannerText(ctx, `${game.roundWinner.name} TAKES ROUND ${game.round}`, 380, 34, '#fff', 1);
    } else {
      bannerText(ctx, 'DRAW', 300, 84, '#fff', pop);
    }
  } else if (game.phase === 'matchEnd') {
    drawMatchEnd(ctx, game);
  }
}
