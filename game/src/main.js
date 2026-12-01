// FLIPFALL — main.js: boots the canvas, runs the loop, wires input and sound.
// ?shot=start|play|boss|end&seed=N renders one staged frame for screenshots;
// without it, the game plays live with keyboard and mouse.
import { FIELD, STEP } from './config.js';
import { World, EVENT_OVER, EVENT_WAVE_CLEAR } from './world.js';
import { renderGame, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import {
  attachInput, readMove, readFiring, consumeFlip, consumeRestart,
  consumePause, consumeMute, clearMouse,
} from './input.js';
import {
  ensureAudio, toggleMute, playShoot, playHit, playExplode, playFlip,
  playPowerup, playWaveClear, playGameOver,
} from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
attachInput(canvas);

function fitCanvas() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;
const world = new World(seed);
let paused = false;
let lastScore = 0;
let lastLives = 3;

function noteSounds(events) {
  const s = world.state;
  if (events & EVENT_WAVE_CLEAR) playWaveClear();
  if (events & EVENT_OVER) playGameOver();
  if (s.score > lastScore && s.kills > 0) playHit();
  if (s.lives < lastLives) playExplode();
  lastScore = s.score;
  lastLives = s.lives;
}

if (shot) {
  // Screenshot mode: stage one real frame, draw it once, signal readiness.
  stageShot(shot, world);
  renderGame(ctx, world);
  window.__flipfallReady = true;
} else {
  let last = performance.now();
  let accumulator = 0;
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Enter' && world.state.phase === 'title') {
      ensureAudio();
      world.startRun();
    }
  });
  canvas.addEventListener('mousedown', () => {
    ensureAudio();
    if (world.state.phase === 'title') world.startRun();
  });
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (consumeMute()) toggleMute();
    if (consumePause() && world.state.phase === 'play') paused = !paused;
    if (consumeRestart()) {
      ensureAudio();
      world.reset();
      world.startRun();
      lastScore = 0;
      lastLives = 3;
      paused = false;
    }
    if (!paused) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const s = world.state;
        if (s.phase === 'play') {
          const flip = consumeFlip();
          if (flip) { ensureAudio(); playFlip(); }
          const events = world.step(STEP, readMove(s.player.x), readFiring(), flip);
          noteSounds(events);
        } else {
          consumeFlip();
        }
      }
    }
    renderGame(ctx, world);
    if (paused && world.state.phase === 'play') {
      ctx.fillStyle = 'rgba(2, 8, 16, 0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED — P TO RESUME', FIELD.width / 2, FIELD.height / 2);
    }
  }
  requestAnimationFrame(frame);
  clearMouse();
  void SCREEN_TITLE;
}
