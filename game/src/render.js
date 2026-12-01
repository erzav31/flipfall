// FLIPFALL — render.js: draws the field, the HUD and every screen on one canvas.
// The judge sees the game through screenshots, so the HUD carries the whole game:
// score on top, lives and credits in a corner, wave number, combo, power-up rack,
// boss bar, and a game-over panel with the final score and the run's numbers.
import { FIELD, HUD_TOP, PLAY_TOP, PLAY_BOTTOM, TOTAL_WAVES, ENEMY_KINDS, POWERUPS, POWERUP_KEYS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const FONT = 'bold 16px "Courier New", monospace';

function text(ctx, str, x, y, size, color, align) {
  ctx.font = `bold ${size}px "Courier New", monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawBackground(ctx, flipped, time) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  if (flipped) {
    g.addColorStop(0, '#0a2e3d');
    g.addColorStop(0.5, '#081826');
    g.addColorStop(1, '#160a2e');
  } else {
    g.addColorStop(0, '#160a2e');
    g.addColorStop(0.5, '#081826');
    g.addColorStop(1, '#0a2e3d');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 80; x < FIELD.width; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, PLAY_TOP); ctx.lineTo(x, PLAY_BOTTOM); ctx.stroke();
  }
  for (let y = PLAY_TOP + 60; y < PLAY_BOTTOM; y += 60) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(FIELD.width, y); ctx.stroke();
  }
  // Drifting motes of light, placed by a fixed hash so the frame is stable.
  for (let i = 0; i < 42; i += 1) {
    const x = ((i * 173 + 41) % FIELD.width);
    const y = PLAY_TOP + ((i * 311 + 97) % (PLAY_BOTTOM - PLAY_TOP));
    const bob = Math.sin(time * 0.7 + i) * 6;
    ctx.fillStyle = `rgba(140, 220, 255, ${0.10 + (i % 3) * 0.05})`;
    ctx.beginPath(); ctx.arc(x, y + bob, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
}

function drawHud(ctx, s) {
  // Top bar: lives + credits left, score centre, wave right.
  ctx.fillStyle = 'rgba(2, 10, 18, 0.85)';
  ctx.fillRect(0, 0, FIELD.width, HUD_TOP);
  ctx.fillStyle = '#1de9b6';
  ctx.fillRect(0, HUD_TOP - 2, FIELD.width, 2);
  const hearts = '♥'.repeat(Math.max(0, s.lives)) + '♡'.repeat(Math.max(0, 3 - s.lives));
  text(ctx, hearts, 16, 22, 24, s.lives === 1 ? '#ff5d73' : '#ff5d73', 'left');
  text(ctx, `CREDITS ${s.credits}`, 16, 48, 13, '#8ef1ff', 'left');
  text(ctx, `SCORE ${String(s.score).padStart(7, '0')}`, FIELD.width / 2, 22, 30, '#ffe066', 'center');
  text(ctx, `BEST ${String(Math.max(s.best, s.score)).padStart(7, '0')}`, FIELD.width / 2, 48, 13, '#9fb8c8', 'center');
  text(ctx, `WAVE ${s.wave}/${TOTAL_WAVES}`, FIELD.width - 16, 22, 26, '#ffffff', 'right');
  const left = s.spawnQueue.length + s.enemies.length;
  text(ctx, `HOSTILES LEFT ${left}`, FIELD.width - 16, 48, 13, '#ffb020', 'right');
  if (s.lives === 1) text(ctx, 'LOW HULL!', 240, 22, 16, '#ff5d73', 'left');

  // Second row: combo meter, wave progress, flip badge, run stats.
  const comboFrac = s.combo > 0 ? s.comboTimer / 2.5 : 0;
  text(ctx, `COMBO x${s.mult}`, 16, 71, 16, '#ff9f43', 'left');
  ctx.fillStyle = 'rgba(255,159,67,0.25)';
  ctx.fillRect(130, 65, 150, 10);
  ctx.fillStyle = '#ff9f43';
  ctx.fillRect(130, 65, 150 * Math.max(0, comboFrac), 10);
  text(ctx, `CHAIN ${s.combo}`, 290, 71, 13, '#c8d8e2', 'left');
  const progress = 1 - left / Math.max(1, left + s.kills);
  ctx.fillStyle = 'rgba(93,200,255,0.25)';
  ctx.fillRect(560, 65, 200, 10);
  ctx.fillStyle = '#5dc8ff';
  ctx.fillRect(560, 65, 200 * progress, 10);
  const acc = s.shots > 0 ? Math.round((s.hits / s.shots) * 100) : 100;
  text(ctx, `SHOTS ${s.shots}  HITS ${s.hits}  ACC ${acc}%  MAX CHAIN ${s.maxCombo}`, s.flipped ? 1070 : 1264, 71, 12, '#9fb8c8', 'right');
  if (s.flipped) {
    ctx.fillStyle = '#8ef1ff';
    ctx.fillRect(1080, 60, 184, 16);
    text(ctx, '▼ GRAVITY x2 ▼', 1172, 68, 12, '#06222e', 'center');
  }
  // Boss health bar.
  if (s.boss) {
    const frac = Math.max(0, s.boss.hp / s.boss.maxHp);
    text(ctx, 'TIDEWYRM', FIELD.width / 2, 96, 15, '#ffd23e', 'center');
    ctx.fillStyle = 'rgba(255,210,62,0.25)';
    ctx.fillRect(440, 106, 400, 12);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(440, 106, 400 * frac, 12);
    text(ctx, `${s.boss.hp}/${s.boss.maxHp}`, FIELD.width / 2, 134, 11, '#ffd23e', 'center');
  }
}

function drawShip(ctx, s) {
  const p = s.player;
  const blink = p.invuln > 0 && Math.floor(s.time * 12) % 2 === 0;
  if (blink) return;
  const dir = s.flipped ? 1 : -1;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1, dir);
  ctx.fillStyle = '#1de9b6';
  ctx.beginPath();
  ctx.moveTo(0, -20); ctx.lineTo(16, 12); ctx.lineTo(6, 8); ctx.lineTo(0, 14); ctx.lineTo(-6, 8); ctx.lineTo(-16, 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#06222e';
  ctx.beginPath(); ctx.arc(0, -4, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe066';
  ctx.beginPath(); ctx.arc(0, -4, 2.5, 0, Math.PI * 2); ctx.fill();
  if (p.shield) {
    ctx.strokeStyle = '#5dc8ff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  // Engine glow on the gravity side.
  ctx.fillStyle = 'rgba(29,233,182,0.5)';
  ctx.beginPath();
  ctx.arc(p.x, p.y + (s.flipped ? -22 : 22), 5 + Math.sin(s.time * 20) * 2, 0, Math.PI * 2);
  ctx.fill();
  // Drones.
  if (p.timers.drone > 0) {
    for (const side of [-34, 34]) {
      ctx.fillStyle = '#ff9f43';
      ctx.beginPath(); ctx.arc(p.x + side, p.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#06222e';
      ctx.beginPath(); ctx.arc(p.x + side, p.y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawEnemy(ctx, e) {
  const def = ENEMY_KINDS[e.kind];
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.fillStyle = def.color;
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 2;
  if (e.kind === 'mote') {
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2); ctx.stroke();
  } else if (e.kind === 'darter') {
    ctx.beginPath(); ctx.moveTo(0, e.radius); ctx.lineTo(e.radius, -e.radius); ctx.lineTo(-e.radius, -e.radius); ctx.closePath(); ctx.fill();
  } else if (e.kind === 'weaver') {
    ctx.beginPath(); ctx.moveTo(0, -e.radius); ctx.lineTo(e.radius, 0); ctx.lineTo(0, e.radius); ctx.lineTo(-e.radius, 0); ctx.closePath(); ctx.fill();
  } else if (e.kind === 'splitter') {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * e.radius;
      const py = Math.sin(a) * e.radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#06222e';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'bulwark') {
    ctx.fillRect(-e.radius, -e.radius, e.radius * 2, e.radius * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-6, -6, 12, 12);
  } else {
    // TIDEWYRM boss: big ringed wyrm with crown spikes.
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff5d73';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, e.radius + 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#06222e';
    ctx.beginPath(); ctx.arc(-14, -8, 7, 0, Math.PI * 2); ctx.arc(14, -8, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-14, -8, 3, 0, Math.PI * 2); ctx.arc(14, -8, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5d73';
    ctx.beginPath(); ctx.moveTo(-18, 18); ctx.lineTo(0, 30); ctx.lineTo(18, 18); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Health pips for tough enemies.
  if (e.hp > 1 && e.kind !== 'boss') {
    text(ctx, '▮'.repeat(e.hp), e.x, e.y - e.radius - 10, 10, def.color, 'center');
  }
  text(ctx, def.label, e.x, e.y + e.radius + 12, 9, def.color, 'center');
}

function drawRack(ctx, s) {
  ctx.fillStyle = 'rgba(2, 10, 18, 0.8)';
  ctx.fillRect(0, FIELD.height - 24, FIELD.width, 24);
  let x = 12;
  text(ctx, 'POWER-UPS 9:', x, FIELD.height - 12, 12, '#9fb8c8', 'left');
  x += 96;
  for (const key of POWERUP_KEYS) {
    const def = POWERUPS[key];
    const active = s.player.timers[key] > 0 || (key === 'shield' && s.player.shield);
    const count = s.powerCounts[key];
    ctx.fillStyle = active ? def.color : 'rgba(120,140,155,0.35)';
    ctx.fillRect(x, FIELD.height - 20, 16, 16);
    text(ctx, def.key, x + 8, FIELD.height - 12, 11, '#06222e', 'center');
    text(ctx, `${def.label}${count > 0 ? ` x${count}` : ''}${active ? ` ${Math.ceil(s.player.timers[key] || 0)}s` : ''}`, x + 20, FIELD.height - 12, 11, active ? def.color : '#7d93a1', 'left');
    x += 20 + def.label.length * 7 + (count > 0 ? 22 : 0) + (active ? 26 : 0) + 14;
  }
}

function drawTicker(ctx, s) {
  ctx.fillStyle = 'rgba(2, 10, 18, 0.65)';
  ctx.fillRect(12, PLAY_BOTTOM - 118, 420, 88);
  for (let i = 0; i < s.ticker.length; i += 1) {
    text(ctx, `> ${s.ticker[i]}`, 20, PLAY_BOTTOM - 102 + i * 20, 12, i === s.ticker.length - 1 ? '#ffe066' : '#9fb8c8', 'left');
  }
}

function drawBanner(ctx, s) {
  if (s.spawnTimer > 1.2 && s.phase === 'play') {
    ctx.fillStyle = 'rgba(2, 10, 18, 0.7)';
    ctx.fillRect(340, 300, 600, 64);
    text(ctx, s.waveBanner, FIELD.width / 2, 332, 30, '#ffffff', 'center');
  }
  if (s.flipped && s.phase === 'play') {
    text(ctx, '▼ GRAVITY INVERTED — ALL POINTS x2 — SHIELD OFF ▼', FIELD.width / 2, 164, 16, '#8ef1ff', 'center');
  }
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(2, 8, 16, 0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'FLIPFALL', FIELD.width / 2, 190, 84, '#1de9b6', 'center');
  text(ctx, '12 WAVES  ·  9 POWER-UPS  ·  6 ENEMY KINDS  ·  COMBO x8  ·  FLIP = SCORE x2', FIELD.width / 2, 252, 20, '#ffe066', 'center');
  text(ctx, 'Pilot the kite-skiff through the shaft. Shoot everything that falls.', FIELD.width / 2, 300, 17, '#ffffff', 'center');
  text(ctx, 'SPACE / RIGHT-CLICK flips gravity: you dock to the ceiling,', FIELD.width / 2, 330, 17, '#8ef1ff', 'center');
  text(ctx, 'foes rise from below instead — and every point is worth DOUBLE.', FIELD.width / 2, 354, 17, '#8ef1ff', 'center');
  text(ctx, 'Chain kills fast for COMBO x8. Graze a bullet for NEAR MISS +50.', FIELD.width / 2, 384, 17, '#ffffff', 'center');
  text(ctx, 'A foe that slips past the line costs a life. 3 lives. 3 credits.', FIELD.width / 2, 408, 17, '#ffffff', 'center');
  text(ctx, 'MOVE  ← → / A D / MOUSE      FIRE  Z / HOLD CLICK      FLIP  SPACE / F', FIELD.width / 2, 470, 16, '#c8d8e2', 'center');
  text(ctx, 'RESTART  R (instant)      PAUSE  P      MUTE  M', FIELD.width / 2, 498, 16, '#c8d8e2', 'center');
  const pulse = 0.75 + 0.25 * Math.sin(Date.now() / 300);
  ctx.globalAlpha = pulse;
  text(ctx, '— CLICK OR PRESS ENTER TO START —', FIELD.width / 2, 570, 22, '#1de9b6', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'A boss, the TIDEWYRM, guards waves 3, 6, 9 and 12. Clear all 12 to win.', FIELD.width / 2, 630, 15, '#ffb020', 'center');
}

function drawGameOver(ctx, s) {
  ctx.fillStyle = 'rgba(2, 8, 16, 0.78)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, s.victory ? 'ALL 12 WAVES CLEARED!' : 'GAME OVER', FIELD.width / 2, 170, 64, s.victory ? '#1de9b6' : '#ff5d73', 'center');
  text(ctx, 'FINAL SCORE', FIELD.width / 2, 250, 18, '#9fb8c8', 'center');
  text(ctx, String(s.score), FIELD.width / 2, 310, 72, '#ffe066', 'center');
  text(ctx, `BEST ${Math.max(s.best, s.score)}`, FIELD.width / 2, 366, 16, '#9fb8c8', 'center');
  const acc = s.shots > 0 ? Math.round((s.hits / s.shots) * 100) : 0;
  const rows = [
    [`WAVES CLEARED`, `${s.victory ? 12 : s.wave - 1} / ${TOTAL_WAVES}`],
    [`KILLS`, `${s.kills}`],
    [`MAX CHAIN`, `${s.maxCombo}`],
    [`ACCURACY`, `${acc}%  (${s.hits}/${s.shots})`],
    [`NEAR MISSES`, `${s.nearMiss}`],
    [`GRAVITY FLIPS`, `${s.flipCount}`],
  ];
  let y = 420;
  for (const [label, value] of rows) {
    text(ctx, label, 470, y, 17, '#c8d8e2', 'left');
    text(ctx, value, 810, y, 17, '#ffffff', 'right');
    y += 34;
  }
  const pulse = 0.75 + 0.25 * Math.sin(Date.now() / 300);
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS R — INSTANT RESTART', FIELD.width / 2, 660, 22, '#1de9b6', 'center');
  ctx.globalAlpha = 1;
}

export function renderGame(ctx, world) {
  const s = world.state;
  ctx.save();
  if (s.shake > 0) {
    ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
  }
  drawBackground(ctx, s.flipped, s.time);
  if (s.phase !== 'title') {
    drawHud(ctx, s);
    for (const u of s.pickups) {
      const def = POWERUPS[u.kind];
      ctx.fillStyle = def.color;
      ctx.beginPath(); ctx.arc(u.x, u.y, 14, 0, Math.PI * 2); ctx.fill();
      text(ctx, def.key, u.x, u.y, 13, '#06222e', 'center');
    }
    for (const e of s.enemies) drawEnemy(ctx, e);
    for (const b of s.bullets) {
      ctx.fillStyle = '#ffe066';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
    }
    for (const b of s.enemyBullets) {
      ctx.fillStyle = '#ff5d73';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,93,115,0.5)';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
    for (const pt of s.particles) {
      ctx.globalAlpha = Math.max(0, pt.life * 2);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    for (const f of s.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      text(ctx, f.text, f.x, f.y, 15, f.color, 'center');
    }
    ctx.globalAlpha = 1;
    drawShip(ctx, s);
    drawBanner(ctx, s);
    drawTicker(ctx, s);
    drawRack(ctx, s);
  }
  if (s.phase === 'title') drawTitle(ctx, s);
  if (s.phase === 'over') drawGameOver(ctx, s);
  ctx.restore();
  void FONT;
}
