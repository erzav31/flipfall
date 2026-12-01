// FLIPFALL — shots.js: the screenshot scenes behind ?shot=start|play|boss|end.
// Each scene plays the real rules forward from a fresh world at a fixed step,
// steered by a simple autopilot (chase the nearest foe, dodge bullets, grab
// pickups), so the frame is what a real game looks like and the same seed
// always gives the same frame. The cover scene flips gravity once wave 7 is
// reached, so the twist is visible in the shot.
import { FIELD, PLAY_TOP, PLAY_BOTTOM, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
const MAX_PLAY_SECONDS = 240;
const MAX_END_SECONDS = 600;

/** Steer the ship: chase the foe closest to the player line, leading its
 * sideways drift so bullets meet it, dodge incoming bullets, grab pickups. */
function autopilot(state, reckless) {
  const p = state.player;
  let targetX = FIELD.width / 2;
  let bestThreat = Infinity;
  for (const e of state.enemies) {
    // Threat = seconds until this foe crosses the line and costs a life.
    const dist = state.flipped ? e.y - PLAY_TOP : PLAY_BOTTOM - e.y;
    const threat = dist / Math.max(1, e.speed);
    if (threat > bestThreat) continue;
    let vx = 0;
    if (e.kind === 'weaver') vx = Math.sin(e.age * 3 + e.phase) * 110;
    else if (e.kind === 'darter') vx = e.diveTimer <= 0 ? (p.x > e.x ? 150 : -150) : 0;
    else if (e.kind === 'boss') vx = Math.cos(e.age * 0.9) * 420 * 0.9;
    const flightTime = Math.abs(p.y - e.y) / 900;
    bestThreat = threat;
    targetX = Math.max(28, Math.min(FIELD.width - 28, e.x + vx * flightTime));
  }
  if (!reckless) {
    for (const u of state.pickups) {
      if (Math.abs(u.x - p.x) < 320 && Math.abs(u.y - p.y) < 320) targetX = u.x;
    }
    // Dodge: a bullet closing in on our lane pushes us a little way off it.
    for (const b of state.enemyBullets) {
      const dy = state.flipped ? b.y - p.y : p.y - b.y;
      if (dy > 0 && dy < 110 && Math.abs(b.x - p.x) < 26) {
        targetX = p.x + (b.x > p.x ? -70 : 70);
        break;
      }
    }
  }
  const diff = targetX - p.x;
  // Plant and shoot once lined up: moving while firing sprays bullets wide.
  const move = diff > 8 ? 1 : diff < -8 ? -1 : 0;
  return { move, firing: true, flip: false };
}

function simulate(world, seconds, reckless, stopWhen) {
  for (let t = 0; t < seconds; t += SAMPLE) {
    const pilot = autopilot(world.state, reckless);
    const events = world.step(SAMPLE, pilot.move, pilot.firing, pilot.flip);
    if (events & EVENT_OVER) break;
    if (stopWhen && stopWhen(world.state)) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw and the best
 * score to show. Retries with 9 lives when a careful run dies too early:
 * the staging still plays the real rules, it just lasts longer.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'boss' && name !== 'end') {
    world.state.time = 1.2;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const reckless = name === 'end';
  const limit = reckless ? MAX_END_SECONDS : MAX_PLAY_SECONDS;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    // A fresh field per attempt: same seed every time would die identically.
    world.seed = world.seed + attempt * 7919;
    world.reset(attempt === 0 ? undefined : { lives: 9 });
    world.startRun();
    if (name === 'play') {
      simulate(world, limit, false, (s) => s.wave >= 7);
      if (world.state.phase === 'play' && world.state.wave >= 7) {
        world.flipGravity();
        // Let wave 7 fill the field before the frame, so the cover is dense.
        simulate(world, 7, false);
        if (world.state.phase === 'play') return { screen: SCREEN_PLAY, best: world.state.score };
      }
      if (world.state.phase === 'over') continue;
    } else if (name === 'boss') {
      simulate(world, limit, false, (s) => s.boss !== null);
      if (world.state.phase === 'play' && world.state.boss) {
        simulate(world, 3, false);
        return { screen: SCREEN_PLAY, best: world.state.score };
      }
      if (world.state.phase === 'over') continue;
    } else {
      simulate(world, limit, true);
      if (world.state.phase === 'over' && !world.state.victory) {
        return { screen: SCREEN_OVER, best: world.state.score };
      }
      if (world.state.phase === 'over') continue;
    }
    if (world.state.phase === 'play') return { screen: SCREEN_PLAY, best: world.state.score };
  }
  const over = world.state.phase === 'over';
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
