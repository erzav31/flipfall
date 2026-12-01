// FLIPFALL — input.js: keyboard + mouse, read once per frame.
// Arrows / A D move, Z or mouse hold fires, Space / right-click / F flips gravity,
// R restarts instantly, P pauses, M mutes. Flip is edge-triggered, never held.
const keys = new Set();
let mouseX = null;
let mouseFiring = false;
let flipQueued = false;
let restartQueued = false;
let pauseQueued = false;
let muteQueued = false;

export function attachInput(canvas) {
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'KeyF') { flipQueued = true; event.preventDefault(); }
    if (event.code === 'KeyR') restartQueued = true;
    if (event.code === 'KeyP') pauseQueued = true;
    if (event.code === 'KeyM') muteQueued = true;
    keys.add(event.code);
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 2) { flipQueued = true; return; }
    mouseFiring = true;
  });
  window.addEventListener('mouseup', () => { mouseFiring = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

// -1 left, 0 still, +1 right. Mouse position overrides keys when the mouse moved.
export function readMove(playerX) {
  if (mouseX !== null) {
    const diff = mouseX - playerX;
    if (Math.abs(diff) < 4) return 0;
    return diff > 0 ? 1 : -1;
  }
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  if (left && !right) return -1;
  if (right && !left) return 1;
  return 0;
}

export function readFiring() {
  return keys.has('KeyZ') || keys.has('KeyX') || mouseFiring;
}

export function consumeFlip() {
  const value = flipQueued;
  flipQueued = false;
  return value;
}

export function consumeRestart() {
  const value = restartQueued;
  restartQueued = false;
  return value;
}

export function consumePause() {
  const value = pauseQueued;
  pauseQueued = false;
  return value;
}

export function consumeMute() {
  const value = muteQueued;
  muteQueued = false;
  return value;
}

export function clearMouse() { mouseX = null; }
