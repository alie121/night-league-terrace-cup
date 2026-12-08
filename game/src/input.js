// Keyboard and mouse input, read once per frame. Pass and shoot are
// measured: holding the key charges power, releasing it strikes the ball,
// so a tap is a short lay-off and a hold is a driven ball into space.
import { PASS } from './config.js';

export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_TACKLE = 'tackle';
export const ACTION_SWITCH = 'switch';
export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';

/** Key map: every control has a primary key and an alternative. */
const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyJ: ACTION_PASS, Space: ACTION_PASS,
  KeyK: ACTION_SHOOT, ShiftLeft: ACTION_SHOOT, ShiftRight: ACTION_SHOOT,
  KeyL: ACTION_TACKLE,
  KeyE: ACTION_SWITCH,
  KeyQ: 'quit',
  Escape: ACTION_PAUSE,
  Enter: ACTION_CONFIRM,
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const state = {
    held, pressed,
    mouse: { x: 0, y: 0, clicked: false },
    /** Seconds the pass key has been held, for the power meter. */
    passCharge: 0,
    /** Seconds the shoot key has been held, for height and curve. */
    shootCharge: 0,
  };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (!held.has(action)) pressed.add(action);
    held.add(action);
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) held.delete(action);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
    state.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
  }
  function onMouseDown(event) {
    onMouseMove(event);
    state.mouse.clicked = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  /** Movement direction from the held keys, normalised. */
  state.moveVector = function moveVector() {
    let x = 0;
    let y = 0;
    if (held.has('left')) x -= 1;
    if (held.has('right')) x += 1;
    if (held.has('up')) y -= 1;
    if (held.has('down')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;
      y *= Math.SQRT1_2;
    }
    return { x, y };
  };

  /** Advance the charge timers; call once per step with the step length. */
  state.tickCharges = function tickCharges(dt) {
    if (held.has(ACTION_PASS)) state.passCharge = Math.min(PASS.chargeSeconds, state.passCharge + dt);
    if (held.has(ACTION_SHOOT)) state.shootCharge = Math.min(PASS.chargeSeconds, state.shootCharge + dt);
  };

  /** Power 0..1 of the pass being charged, for the meter and the release. */
  state.passPower = function passPower() {
    return Math.min(1, state.passCharge / PASS.chargeSeconds);
  };
  /** Power 0..1 of the shot being charged. */
  state.shootPower = function shootPower() {
    return Math.min(1, state.shootCharge / PASS.chargeSeconds);
  };

  /** True once for the frame the key went down; cleared at the end of the frame. */
  state.wasPressed = function wasPressed(action) {
    return pressed.has(action);
  };
  /** True while the key is held down. */
  state.isHeld = function isHeld(action) {
    return held.has(action);
  };
  /** Clear the per-frame presses and the mouse click after the frame is read. */
  state.endFrame = function endFrame() {
    pressed.clear();
    state.mouse.clicked = false;
  };

  return state;
}
