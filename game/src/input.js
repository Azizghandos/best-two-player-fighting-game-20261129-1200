// Dusk Bridge Clash — keyboard and mouse input.
// Player 1 owns the left of the keyboard, Player 2 the right; the mouse
// works the menu buttons. Keys are tracked by `code` so layouts do not
// matter, and every press is also queued as an edge event (attack, jump,
// dash) so a tap is never lost between fixed ticks.

export function createInput() {
  return {
    keys: new Set(), // codes currently held
    queue: [], // edge events: { player, action, now }
    p1: { move: 0, block: false },
    p2: { move: 0, block: false },
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };
}

const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'block',
  KeyF: 'jab', KeyG: 'kick', KeyH: 'special',
};
const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'block',
  KeyK: 'jab', KeyL: 'kick', Period: 'special',
};

function heldMove(input, player) {
  const left = player === 1 ? 'KeyA' : 'ArrowLeft';
  const right = player === 1 ? 'KeyD' : 'ArrowRight';
  if (input.keys.has(left) && !input.keys.has(right)) return -1;
  if (input.keys.has(right) && !input.keys.has(left)) return 1;
  return 0;
}

function heldBlock(input, player) {
  return input.keys.has(player === 1 ? 'KeyS' : 'ArrowDown');
}

export function refreshHeld(input) {
  input.p1.move = heldMove(input, 1);
  input.p1.block = heldBlock(input, 1);
  input.p2.move = heldMove(input, 2);
  input.p2.block = heldBlock(input, 2);
}

/**
 * Attach listeners. `now` returns the game's clock in seconds; `onAction`
 * receives every edge event the game loop should act on (menu keys too).
 * Returns a detach function.
 */
export function attachInput(input, canvas, now, onAction) {
  const down = (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    refreshHeld(input);
    const p1 = P1_KEYS[e.code];
    const p2 = P2_KEYS[e.code];
    if (p1 === 'left' || p1 === 'right') onAction({ type: 'moveTap', player: 1, dir: p1 === 'left' ? -1 : 1, now: now() });
    if (p2 === 'left' || p2 === 'right') onAction({ type: 'moveTap', player: 2, dir: p2 === 'left' ? -1 : 1, now: now() });
    if (p1 === 'jump' || p1 === 'jab' || p1 === 'kick' || p1 === 'special') {
      onAction({ type: p1, player: 1, now: now() });
    }
    if (p2 === 'jump' || p2 === 'jab' || p2 === 'kick' || p2 === 'special') {
      onAction({ type: p2, player: 2, now: now() });
    }
    if (e.code === 'Enter') onAction({ type: 'confirm', player: 0, now: now() });
    if (e.code === 'Digit1') onAction({ type: 'mode1', player: 0, now: now() });
    if (e.code === 'Digit2') onAction({ type: 'mode2', player: 0, now: now() });
    if (e.code === 'KeyR') onAction({ type: 'rematch', player: 0, now: now() });
    if (e.code === 'KeyM') onAction({ type: 'mute', player: 0, now: now() });
    if (e.code === 'Escape') onAction({ type: 'escape', player: 0, now: now() });
  };
  const up = (e) => {
    input.keys.delete(e.code);
    refreshHeld(input);
  };
  const click = (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const sy = canvas.height / rect.height;
    input.mouse.x = (e.clientX - rect.left) * sx;
    input.mouse.y = (e.clientY - rect.top) * sy;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
    onAction({ type: 'click', player: 0, now: now() });
  };
  const blur = () => {
    input.keys.clear();
    refreshHeld(input);
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('click', click);
  window.addEventListener('blur', blur);
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    canvas.removeEventListener('click', click);
    window.removeEventListener('blur', blur);
  };
}
