// Keyboard + mouse input, read once per frame. Movement keys give a unit
// vector; the confirm / shoot / pass actions are edge-triggered and consumed
// with takeActions(), so holding a key never double-fires.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let mouseX = 640;
  let mouseY = 360;
  let mouseSeen = false;

  function press(action) {
    queued |= action;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (MOVE_KEYS[event.code]) {
      held.add(event.code);
      event.preventDefault();
      return;
    }
    if (event.code === 'Space') {
      press(ACTION_SHOOT);
      event.preventDefault();
    } else if (event.code === 'KeyF' || event.code === 'KeyE') {
      press(ACTION_PASS);
    } else if (event.code === 'Enter') {
      press(ACTION_CONFIRM);
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      press(ACTION_PAUSE);
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    mouseY = ((event.clientY - rect.top) / rect.height) * 720;
    mouseSeen = true;
  }

  function onMouseDown(event) {
    // Only the primary button shoots; right-clicks and wheel clicks do not.
    if (event.button !== 0) return;
    onMouseMove(event);
    press(ACTION_SHOOT);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const move = MOVE_KEYS[code];
        if (move) {
          x += move[0];
          y += move[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    aim() {
      return { x: mouseX, y: mouseY, seen: mouseSeen };
    },
  };
}
