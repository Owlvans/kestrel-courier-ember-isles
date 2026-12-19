// Keyboard + mouse input. Held keys live in `keys`; one-shot actions are
// queued in `pressed` and drained once per frame by the game loop.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, seen: false };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'KeyF', 'KeyG', 'KeyH',
    'KeyM', 'KeyP', 'KeyR', 'Enter', 'Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4',
  ]);

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    mouse.seen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouse.down = true;
    mouse.seen = true;
    pressed.add('Pointer');
    canvas.setPointerCapture?.(event.pointerId);
  });
  canvas.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    keys,
    mouse,
    held: (...codes) => codes.some((code) => keys.has(code)),
    /** True once per physical press; drains the queue entry. */
    consume(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    drainFrame() { pressed.clear(); },
  };
}
