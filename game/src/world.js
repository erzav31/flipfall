// FLIPFALL — world.js: the whole simulation. One job: advance the game state.
// The player rides the bottom of a shaft; SPACE flips gravity, the ship docks to
// the ceiling, enemies rise from below instead, and every point is worth double.
// Risk pays: kills chain into a combo multiplier up to x8, near misses pay +50.
import {
  FIELD, STEP, PLAY_TOP, PLAY_BOTTOM, TOTAL_WAVES, START_LIVES, START_CREDITS,
  COMBO_WINDOW, MAX_MULT, FLIP_COOLDOWN, FLIP_SCORE_BONUS, NEAR_MISS_POINTS,
  NEAR_MISS_RADIUS, PLAYER, ENEMY_KINDS, POWERUPS, POWERUP_KEYS,
  POWERUP_DROP_CHANCE, waveRoster, waveSpeedScale, waveHpBonus, waveClearBonus,
} from './config.js';
import { makeRandom, pickRandom, rangeRandom, shuffleCopy } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_WAVE_CLEAR = 2;
export const KIND_MOTE = 'mote';
export const KIND_DARTER = 'darter';
export const KIND_WEAVER = 'weaver';
export const KIND_SPLITTER = 'splitter';
export const KIND_BULWARK = 'bulwark';
export const KIND_BOSS = 'boss';

function playerHomeY(flipped) {
  return flipped ? PLAY_TOP + 46 : PLAY_BOTTOM - 46;
}

export class World {
  constructor(seed) {
    this.seed = seed;
    this.rng = makeRandom(seed);
    this.reset();
  }

  reset(options) {
    const lives = options && options.lives ? options.lives : START_LIVES;
    this.state = {
      phase: 'title',
      victory: false,
      time: 0,
      score: 0,
      best: 0,
      lives,
      credits: START_CREDITS,
      wave: 1,
      combo: 0,
      comboTimer: 0,
      mult: 1,
      maxCombo: 0,
      kills: 0,
      shots: 0,
      hits: 0,
      nearMiss: 0,
      flipped: false,
      flipCooldown: 0,
      flipCount: 0,
      powerCounts: { spread: 0, rapid: 0, shield: 0, magnet: 0, slow: 0, bomb: 0, pierce: 0, drone: 0, overdrive: 0 },
      player: {
        x: FIELD.width / 2, y: PLAY_BOTTOM - 46, vx: 0,
        shield: false, invuln: 0, fireTimer: 0, droneTimer: 0,
        timers: { spread: 0, rapid: 0, magnet: 0, slow: 0, pierce: 0, drone: 0, overdrive: 0 },
      },
      bullets: [],
      enemyBullets: [],
      enemies: [],
      pickups: [],
      particles: [],
      floats: [],
      ticker: ['FLIPFALL ready — move, shoot, flip gravity for x2 score'],
      spawnQueue: [],
      spawnTimer: 0,
      waveClearTimer: 0,
      waveBanner: '',
      shake: 0,
      boss: null,
    };
    this.rng = makeRandom(this.seed);
  }

  startRun() {
    this.state.phase = 'play';
    this.startWave(1);
  }

  startWave(wave) {
    const s = this.state;
    s.wave = wave;
    s.spawnQueue = shuffleCopy(this.rng, waveRoster(wave));
    s.spawnTimer = 0.8;
    s.waveClearTimer = 0;
    s.waveBanner = wave % 3 === 0
      ? `WAVE ${wave} — TIDEWYRM BOSS`
      : `WAVE ${wave} / ${TOTAL_WAVES}`;
    this.addTicker(s.waveBanner);
  }

  // Direction enemies travel: +1 down when normal, -1 up when flipped.
  travel() { return this.state.flipped ? -1 : 1; }

  spawnEntryY() { return this.state.flipped ? PLAY_BOTTOM + 20 : PLAY_TOP - 20; }

  spawnEnemy(kind) {
    const s = this.state;
    const def = ENEMY_KINDS[kind];
    const hp = def.hp + (kind === 'boss' ? (s.wave - 3) * 20 : waveHpBonus(s.wave));
    const enemy = {
      kind, x: rangeRandom(this.rng, 50, FIELD.width - 50),
      y: kind === 'boss' ? (this.state.flipped ? PLAY_BOTTOM - 110 : PLAY_TOP + 110) : this.spawnEntryY(),
      vx: 0, hp, maxHp: hp, radius: def.radius, speed: def.speed * waveSpeedScale(s.wave),
      phase: this.rng() * Math.PI * 2, age: 0, shootTimer: rangeRandom(this.rng, 1.2, 2.4),
      diveTimer: 0.6, scored: def.score,
    };
    s.enemies.push(enemy);
    if (kind === 'boss') s.boss = enemy;
    return enemy;
  }

  flipGravity() {
    const s = this.state;
    if (s.phase !== 'play' || s.flipCooldown > 0) return false;
    s.flipped = !s.flipped;
    s.flipCooldown = FLIP_COOLDOWN;
    s.flipCount += 1;
    s.player.y = playerHomeY(s.flipped);
    s.player.shield = false;
    this.burst(s.player.x, s.player.y, '#8ef1ff', 26);
    s.shake = 6;
    this.addTicker(s.flipped ? 'GRAVITY INVERTED — score x2, shield off' : 'GRAVITY NORMAL — score x1');
    return true;
  }

  firePlayerBullet() {
    const s = this.state;
    const p = s.player;
    const dir = -this.travel();
    const spread = p.timers.spread > 0;
    const over = p.timers.overdrive > 0;
    // Twin cannon by default; spread and overdrive add angled outer barrels.
    const barrels = [{ dx: -8, a: 0 }, { dx: 8, a: 0 }];
    if (spread) barrels.push({ dx: -22, a: -0.16 }, { dx: 22, a: 0.16 });
    if (over) barrels.push({ dx: -36, a: -0.32 }, { dx: 36, a: 0.32 });
    for (const barrel of barrels) {
      s.bullets.push({
        x: p.x + barrel.dx, y: p.y + dir * 24, vx: Math.sin(barrel.a) * PLAYER.bulletSpeed,
        vy: Math.cos(barrel.a) * dir * PLAYER.bulletSpeed, radius: 5,
        pierce: p.timers.pierce > 0,
      });
      s.shots += 1;
    }
  }

  fireDroneBullets() {
    const s = this.state;
    const p = s.player;
    const dir = -this.travel();
    for (const side of [-34, 34]) {
      s.bullets.push({ x: p.x + side, y: p.y, vx: 0, vy: dir * PLAYER.bulletSpeed, radius: 4, pierce: false });
      s.shots += 1;
    }
  }

  enemyShoot(enemy) {
    const s = this.state;
    const p = s.player;
    const dir = this.travel();
    const dx = p.x - enemy.x;
    const dy = p.y - enemy.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const speed = 260;
    const shots = enemy.kind === 'boss'
      ? [{ a: -0.35 }, { a: 0 }, { a: 0.35 }]
      : [{ a: 0 }];
    for (const shot of shots) {
      const base = Math.atan2(dy, dx) + shot.a;
      s.enemyBullets.push({
        x: enemy.x, y: enemy.y + dir * enemy.radius,
        vx: Math.cos(base) * speed, vy: Math.sin(base) * speed,
        radius: 6, grazed: false,
      });
    }
  }

  addScore(base, x, y) {
    const s = this.state;
    const points = base * s.mult * (s.flipped ? FLIP_SCORE_BONUS : 1);
    s.score += points;
    if (x !== undefined) this.addFloat(x, y, `+${points}`, '#ffe066');
    return points;
  }

  registerKill() {
    const s = this.state;
    s.kills += 1;
    s.combo += 1;
    s.comboTimer = COMBO_WINDOW;
    if (s.combo > s.maxCombo) s.maxCombo = s.combo;
    s.mult = Math.min(MAX_MULT, 1 + Math.floor(s.combo / 4));
  }

  killEnemy(enemy, index) {
    const s = this.state;
    s.enemies.splice(index, 1);
    if (enemy.kind === 'boss') s.boss = null;
    this.registerKill();
    this.addScore(enemy.scored, enemy.x, enemy.y);
    this.burst(enemy.x, enemy.y, ENEMY_KINDS[enemy.kind].color, enemy.kind === 'boss' ? 60 : 16);
    if (enemy.kind === 'splitter') {
      for (const side of [-24, 24]) {
        const mote = this.spawnEnemy('mote');
        mote.x = enemy.x + side;
        mote.y = enemy.y;
      }
      this.addTicker('SPLITTER broke into 2 MOTES');
    }
    if (this.rng() < POWERUP_DROP_CHANCE) this.dropPowerup(enemy.x, enemy.y);
    if (enemy.kind === 'boss') {
      this.addTicker('TIDEWYRM DOWN — +5,000 base');
      s.shake = 10;
    }
  }

  dropPowerup(x, y) {
    const s = this.state;
    s.pickups.push({ kind: pickRandom(this.rng, POWERUP_KEYS), x, y, age: 0 });
  }

  applyPowerup(kind) {
    const s = this.state;
    const p = s.player;
    s.powerCounts[kind] += 1;
    const def = POWERUPS[kind];
    if (kind === 'bomb') {
      for (const e of s.enemies.slice()) {
        e.hp -= 3;
        if (e.hp <= 0) this.killEnemy(e, s.enemies.indexOf(e));
      }
      s.enemyBullets = [];
      this.addTicker('BOMB — screen cleared, every enemy -3 HP');
      this.addFloat(p.x, p.y - 40, 'BOMB!', '#ff5d73');
      return;
    }
    if (kind === 'shield') p.shield = true;
    else if (def.seconds > 0) p.timers[kind] = def.seconds;
    this.addTicker(`${def.label} taken — ${def.seconds ? `${def.seconds}s` : 'ready'}`);
    this.addFloat(p.x, p.y - 40, def.label, def.color);
  }

  damagePlayer(source) {
    const s = this.state;
    const p = s.player;
    if (s.phase !== 'play' || p.invuln > 0) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = 1.0;
      this.addTicker('SHIELD broke — one hit absorbed');
      this.burst(p.x, p.y, '#5dc8ff', 20);
      return;
    }
    s.lives -= 1;
    s.combo = 0;
    s.mult = 1;
    s.comboTimer = 0;
    p.invuln = PLAYER.invulnSeconds;
    s.shake = 12;
    this.burst(p.x, p.y, '#ff5d73', 34);
    this.addTicker(source === 'crash' ? 'CRASH — hull hit, 1 life lost' : 'HIT — 1 life lost');
    if (s.lives <= 0) {
      s.phase = 'over';
      if (s.score > s.best) s.best = s.score;
      this.addTicker(`GAME OVER — final score ${s.score}`);
    }
  }

  burst(x, y, color, count) {
    const s = this.state;
    for (let i = 0; i < count; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const speed = 60 + this.rng() * 220;
      s.particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.5 + this.rng() * 0.4, color, size: 2 + this.rng() * 3 });
    }
  }

  addFloat(x, y, text, color) {
    this.state.floats.push({ x, y, text, life: 0.9, color });
  }

  addTicker(text) {
    const s = this.state;
    s.ticker.push(text);
    if (s.ticker.length > 4) s.ticker.shift();
  }

  step(dt, move, firing, flip) {
    const s = this.state;
    let events = 0;
    if (s.phase !== 'play') return events;
    s.time += dt;
    const p = s.player;
    const dir = this.travel();
    const slow = p.timers.slow > 0 ? 0.55 : 1;

    if (flip) this.flipGravity();
    if (s.flipCooldown > 0) s.flipCooldown -= dt;
    if (s.comboTimer > 0) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) { s.combo = 0; s.mult = 1; }
    }
    for (const key of Object.keys(p.timers)) if (p.timers[key] > 0) p.timers[key] -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (s.waveClearTimer > 0) s.waveClearTimer -= dt;

    // Player: fixed lane (top or bottom by gravity), moves left/right.
    p.x += move * PLAYER.speed * dt;
    p.x = Math.max(28, Math.min(FIELD.width - 28, p.x));
    const homeY = playerHomeY(s.flipped);
    p.y += (homeY - p.y) * Math.min(1, dt * 14);
    p.fireTimer -= dt;
    const interval = PLAYER.fireInterval * (p.timers.rapid > 0 ? 0.55 : 1) * (p.timers.overdrive > 0 ? 0.5 : 1);
    if (firing && p.fireTimer <= 0) {
      this.firePlayerBullet();
      p.fireTimer = interval;
    }
    if (p.timers.drone > 0) {
      p.droneTimer -= dt;
      if (p.droneTimer <= 0) { this.fireDroneBullets(); p.droneTimer = 0.3; }
    }

    // Spawning.
    if (s.spawnQueue.length > 0) {
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        this.spawnEnemy(s.spawnQueue.shift());
        s.spawnTimer = Math.max(0.5, 1.0 - s.wave * 0.04);
      }
    }

    // Enemies.
    for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
      const e = s.enemies[i];
      e.age += dt;
      e.y += dir * e.speed * slow * dt;
      if (e.kind === 'weaver') e.x += Math.sin(e.age * 3 + e.phase) * 110 * dt;
      if (e.kind === 'darter') {
        e.diveTimer -= dt;
        if (e.diveTimer <= 0) e.x += Math.sign(p.x - e.x) * 150 * dt;
      }
      if (e.kind === 'boss') {
        e.x = FIELD.width / 2 + Math.sin(e.age * 0.9) * 420;
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) { this.enemyShoot(e); e.shootTimer = 1.6; }
      } else if (e.kind === 'bulwark') {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) { this.enemyShoot(e); e.shootTimer = 2.2; }
      }
      // Escaped past the player line: costs a life, as a clear reason for the death.
      const escaped = dir === 1 ? e.y > PLAY_BOTTOM + 30 : e.y < PLAY_TOP - 30;
      if (escaped) {
        s.enemies.splice(i, 1);
        if (e.kind === 'boss') s.boss = null;
        this.addTicker(`${ENEMY_KINDS[e.kind].label} slipped past — 1 life lost`);
        this.damagePlayer('escape');
        continue;
      }
      // Crash into the player.
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      if (Math.hypot(dx, dy) < e.radius + PLAYER.radius) {
        this.killEnemy(e, i);
        this.damagePlayer('crash');
      }
    }

    // Player bullets.
    for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
      const b = s.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < PLAY_TOP - 20 || b.y > PLAY_BOTTOM + 20 || b.x < 0 || b.x > FIELD.width) {
        s.bullets.splice(i, 1);
        continue;
      }
      let consumed = false;
      for (let j = s.enemies.length - 1; j >= 0; j -= 1) {
        const e = s.enemies[j];
        if (Math.hypot(b.x - e.x, b.y - e.y) < b.radius + e.radius) {
          e.hp -= 1;
          s.hits += 1;
          this.burst(b.x, b.y, '#ffe066', 4);
          if (e.hp <= 0) this.killEnemy(e, j);
          if (!b.pierce) { consumed = true; }
          break;
        }
      }
      if (consumed) s.bullets.splice(i, 1);
    }

    // Enemy bullets: hit, or graze for a near-miss bonus.
    for (let i = s.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = s.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < b.radius + PLAYER.radius) {
        s.enemyBullets.splice(i, 1);
        this.damagePlayer('shot');
        continue;
      }
      if (!b.grazed && d < NEAR_MISS_RADIUS + PLAYER.radius) {
        b.grazed = true;
        s.nearMiss += 1;
        s.score += NEAR_MISS_POINTS * s.mult;
        this.addFloat(p.x, p.y - 34, `NEAR MISS +${NEAR_MISS_POINTS * s.mult}`, '#8ef1ff');
      }
      if (b.y < PLAY_TOP - 30 || b.y > PLAY_BOTTOM + 30 || b.x < -20 || b.x > FIELD.width + 20) {
        s.enemyBullets.splice(i, 1);
      }
    }

    // Pickups drift with gravity; magnet pulls them to the ship.
    for (let i = s.pickups.length - 1; i >= 0; i -= 1) {
      const u = s.pickups[i];
      u.age += dt;
      u.y += dir * 90 * dt;
      if (p.timers.magnet > 0) {
        const dx = p.x - u.x;
        const dy = p.y - u.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        u.x += (dx / len) * 320 * dt;
        u.y += (dy / len) * 320 * dt;
      }
      if (Math.hypot(u.x - p.x, u.y - p.y) < 34) {
        s.pickups.splice(i, 1);
        this.applyPowerup(u.kind);
        continue;
      }
      if (u.y < PLAY_TOP - 30 || u.y > PLAY_BOTTOM + 30) s.pickups.splice(i, 1);
    }

    // Particles and floating score text.
    for (let i = s.particles.length - 1; i >= 0; i -= 1) {
      const pt = s.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) s.particles.splice(i, 1);
    }
    for (let i = s.floats.length - 1; i >= 0; i -= 1) {
      const f = s.floats[i];
      f.y -= 34 * dt;
      f.life -= dt;
      if (f.life <= 0) s.floats.splice(i, 1);
    }
    if (s.shake > 0) s.shake = Math.max(0, s.shake - dt * 30);

    // Wave cleared: queue empty and field empty.
    if (s.spawnQueue.length === 0 && s.enemies.length === 0 && s.phase === 'play' && s.waveClearTimer <= 0) {
      const bonus = waveClearBonus(s.wave);
      s.score += bonus;
      this.addTicker(`WAVE ${s.wave} CLEARED — bonus +${bonus}`);
      events |= EVENT_WAVE_CLEAR;
      if (s.wave >= TOTAL_WAVES) {
        s.phase = 'over';
        s.victory = true;
        if (s.score > s.best) s.best = s.score;
        return events | EVENT_OVER;
      }
      s.waveClearTimer = 3;
      s.waveBanner = `WAVE ${s.wave} CLEARED  +${bonus}`;
      const next = s.wave + 1;
      // Delay the next wave by re-arming the banner timer, then start it.
      s.wave = next;
      s.spawnQueue = shuffleCopy(this.rng, waveRoster(next));
      s.spawnTimer = 3;
      s.waveBanner = next % 3 === 0 ? `WAVE ${next} — TIDEWYRM BOSS` : `WAVE ${next} / ${TOTAL_WAVES}`;
    }
    if (s.phase === 'over') events |= EVENT_OVER;
    return events;
  }
}
