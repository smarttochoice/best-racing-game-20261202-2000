// Keyboard and mouse, one job: turn device state into a driving input.
// Arrows or WASD to drive, Space to drift (handbrake), P pause, R restart,
// M mute, 1/2/3 pick a car on the title screen. The mouse steers too: hold
// the left button and the car follows the cursor; clicking the title buttons
// starts the race or picks a car. Pointer coordinates are scaled to the
// game's 1280x720 logical canvas, whatever size the window is.
import { VIEW } from './config.js';

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    throttle: 0, steer: 0, handbrake: false,
    mouseSteer: 0, mouseHeld: false,
    pressed: new Set(), // keys pressed since last read, consumed by the game
  };
  const pointer = { x: 0, y: 0 };

  function onKey(e, down) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (down && !e.repeat) input.pressed.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    if (down) keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    else keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  }
  window.addEventListener('keydown', (e) => onKey(e, true));
  window.addEventListener('keyup', (e) => onKey(e, false));
  window.addEventListener('blur', () => keys.clear());

  function scalePointer(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (VIEW.width / rect.width),
      y: (e.clientY - rect.top) * (VIEW.height / rect.height),
    };
  }
  canvas.addEventListener('pointerdown', (e) => {
    input.mouseHeld = true;
    const p = scalePointer(e);
    pointer.x = p.x;
    pointer.y = p.y;
    input.pressed.add('click');
    input.clickX = p.x;
    input.clickY = p.y;
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = scalePointer(e);
    pointer.x = p.x;
    pointer.y = p.y;
  });
  window.addEventListener('pointerup', () => { input.mouseHeld = false; });

  /** Poll the driving input for this frame. `screenX` is the screen x of the player's car, for mouse steering. */
  input.poll = (screenX) => {
    const up = keys.has('ArrowUp') || keys.has('w');
    const down = keys.has('ArrowDown') || keys.has('s');
    const left = keys.has('ArrowLeft') || keys.has('a');
    const right = keys.has('ArrowRight') || keys.has('d');
    input.throttle = up ? 1 : down ? -1 : 0;
    input.steer = (left ? -1 : 0) + (right ? 1 : 0);
    input.handbrake = keys.has(' ');
    if (input.mouseHeld && typeof screenX === 'function') {
      const cx = screenX();
      const dx = (pointer.x - cx) / 240;
      input.steer = Math.max(-1, Math.min(1, dx));
      if (input.throttle === 0) input.throttle = 0.85;
    }
    return input;
  };
  /** True once for a key pressed since the last call, then consumed. */
  input.take = (key) => {
    if (input.pressed.has(key)) { input.pressed.delete(key); return true; }
    return false;
  };
  input.clearPressed = () => input.pressed.clear();
  return input;
}
