// Input for the garden: WASD / arrows walk the gardener, the mouse aims the smart
// tool (click to plant, water, harvest or spray whatever is under the cursor),
// 1/2/3 pick a seed, Space is a wide spray burst, P pauses, H helps, M mutes.
// Touch: left stick walks, a tap on the right side uses the tool there.

export function createInput(canvas, field) {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    aimX: field.width / 2,
    aimY: field.height / 2,
    toolHeld: false,
    usingTouch: false,
  };
  const edges = { tool: false, spray: false, seed: -1, start: false, pause: false, mute: false, help: false };
  const touchMove = { id: null, ox: 0, oy: 0, x: 0, y: 0 };

  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * field.width,
      y: ((clientY - rect.top) / rect.height) * field.height,
    };
  }

  function refreshMove() {
    let x = 0;
    let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    if (touchMove.id !== null) {
      const dx = touchMove.x - touchMove.ox;
      const dy = touchMove.y - touchMove.oy;
      const len = Math.hypot(dx, dy);
      if (len > 8) {
        x = dx / Math.max(len, 46);
        y = dy / Math.max(len, 46);
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    state.moveX = x;
    state.moveY = y;
  }

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(key);
    if (key === ' ') edges.spray = true;
    if (key === '1') edges.seed = 0;
    if (key === '2') edges.seed = 1;
    if (key === '3') edges.seed = 2;
    if (key === 'enter') edges.start = true;
    if (key === 'p' || key === 'escape') edges.pause = true;
    if (key === 'm') edges.mute = true;
    if (key === 'h') edges.help = true;
    refreshMove();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.key.toLowerCase());
    refreshMove();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    state.toolHeld = false;
    refreshMove();
  });

  canvas.addEventListener('mousemove', (event) => {
    const pos = toField(event.clientX, event.clientY);
    state.aimX = pos.x;
    state.aimY = pos.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const pos = toField(event.clientX, event.clientY);
    state.aimX = pos.x;
    state.aimY = pos.y;
    if (event.button === 0) {
      state.toolHeld = true;
      edges.tool = true;
      edges.start = true;
    }
    if (event.button === 2) edges.spray = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) state.toolHeld = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('wheel', (event) => {
    edges.seed = event.deltaY > 0 ? 1 : -2;
    event.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchstart', (event) => {
    state.usingTouch = true;
    for (const touch of event.changedTouches) {
      const pos = toField(touch.clientX, touch.clientY);
      if (pos.x < field.width * 0.4 && touchMove.id === null) {
        touchMove.id = touch.identifier;
        touchMove.ox = pos.x;
        touchMove.oy = pos.y;
        touchMove.x = pos.x;
        touchMove.y = pos.y;
      } else {
        state.aimX = pos.x;
        state.aimY = pos.y;
        edges.tool = true;
        state.toolHeld = true;
      }
    }
    edges.start = true;
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', (event) => {
    for (const touch of event.changedTouches) {
      const pos = toField(touch.clientX, touch.clientY);
      if (touchMove.id === touch.identifier) {
        touchMove.x = pos.x;
        touchMove.y = pos.y;
      } else {
        state.aimX = pos.x;
        state.aimY = pos.y;
      }
    }
    refreshMove();
    event.preventDefault();
  }, { passive: false });
  function touchEnd(event) {
    for (const touch of event.changedTouches) {
      if (touchMove.id === touch.identifier) touchMove.id = null;
    }
    state.toolHeld = false;
    refreshMove();
    event.preventDefault();
  }
  canvas.addEventListener('touchend', touchEnd, { passive: false });
  canvas.addEventListener('touchcancel', touchEnd, { passive: false });

  return {
    state,
    stick: touchMove,
    consumeEdges() {
      const taken = { ...edges };
      edges.tool = false;
      edges.spray = false;
      edges.seed = -1;
      edges.start = false;
      edges.pause = false;
      edges.mute = false;
      edges.help = false;
      return taken;
    },
  };
}
