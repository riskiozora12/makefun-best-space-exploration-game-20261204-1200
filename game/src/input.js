// VOID CHART — input.js: keyboard and mouse, kept in one place so the game
// loop and the autopilot read the same shape. No game logic lives here.

export function createInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, worldX: 0, worldY: 0, clicked: false, clickedWorld: null },
    waypoint: null,      // {x, y} in world space, or null
    targetBody: null,    // planet the autopilot should fly to and scan
    interact: false,     // E pressed this frame (consumed by the loop)
    mine: false,         // F held
    brake: false,        // Space held
  };
}

export function attachInput(input, canvas, toWorld) {
  const down = (event) => {
    if (event.repeat) return;
    input.keys.add(event.code);
    if (event.code === 'KeyE') input.interact = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  };
  const up = (event) => input.keys.delete(event.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = event.clientX - rect.left;
    input.mouse.y = event.clientY - rect.top;
    const w = toWorld(input.mouse.x, input.mouse.y);
    input.mouse.worldX = w.x;
    input.mouse.worldY = w.y;
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const w = toWorld(event.clientX - rect.left, event.clientY - rect.top);
    input.mouse.clicked = true;
    input.mouse.clickedWorld = w;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function readControl(input) {
  const k = input.keys;
  const turn = (k.has('KeyA') || k.has('ArrowLeft') ? -1 : 0) + (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0);
  return {
    thrust: k.has('KeyW') || k.has('ArrowUp'),
    turn,
    brake: k.has('Space'),
    mine: k.has('KeyF'),
  };
}

export function consumeClick(input) {
  const clicked = input.mouse.clickedWorld;
  input.mouse.clicked = false;
  input.mouse.clickedWorld = null;
  return clicked;
}
