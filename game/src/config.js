// FLIPFALL — config.js: every number that tunes the game in one place.
// One rule in ten seconds: move, shoot, flip gravity to double your score.
export const FIELD = { width: 1280, height: 800 };
export const STEP = 1 / 60;
export const HUD_TOP = 64;
export const PLAY_TOP = 78;
export const PLAY_BOTTOM = 776;
export const TOTAL_WAVES = 12;
export const START_LIVES = 3;
export const START_CREDITS = 3;
export const COMBO_WINDOW = 2.5;
export const MAX_MULT = 8;
export const FLIP_COOLDOWN = 1.2;
export const FLIP_SCORE_BONUS = 2;
export const NEAR_MISS_POINTS = 50;
export const NEAR_MISS_RADIUS = 26;

export const PLAYER = {
  width: 46,
  height: 30,
  radius: 16,
  speed: 720,
  fireInterval: 0.13,
  bulletSpeed: 900,
  invulnSeconds: 2.0,
};

// Enemy roster: 6 kinds, each with its own shape, speed, health and score.
// Boss waves are 3, 6, 9 and 12; the boss is the TIDEWYRM.
export const ENEMY_KINDS = {
  mote: { hp: 1, score: 100, speed: 85, radius: 14, color: '#ff5d73', label: 'MOTE' },
  darter: { hp: 1, score: 150, speed: 195, radius: 12, color: '#ffb020', label: 'DARTER' },
  weaver: { hp: 2, score: 200, speed: 130, radius: 14, color: '#b78cff', label: 'WEAVER' },
  splitter: { hp: 2, score: 250, speed: 80, radius: 18, color: '#4de3a5', label: 'SPLITTER' },
  bulwark: { hp: 6, score: 400, speed: 55, radius: 24, color: '#ff7ad9', label: 'BULWARK' },
  boss: { hp: 140, score: 5000, speed: 42, radius: 46, color: '#ffd23e', label: 'TIDEWYRM' },
};

// Power-up rack: 9 chips. A kill drops one 12% of the time; touch it to take it.
export const POWERUPS = {
  spread: { key: 'S', color: '#4de3a5', seconds: 12, label: 'SPREAD' },
  rapid: { key: 'R', color: '#ffb020', seconds: 10, label: 'RAPID' },
  shield: { key: 'H', color: '#5dc8ff', seconds: 8, label: 'SHIELD' },
  magnet: { key: 'M', color: '#b78cff', seconds: 10, label: 'MAGNET' },
  slow: { key: 'L', color: '#8ef1ff', seconds: 8, label: 'SLOW-MO' },
  bomb: { key: 'B', color: '#ff5d73', seconds: 0, label: 'BOMB x1' },
  pierce: { key: 'P', color: '#ffe066', seconds: 10, label: 'PIERCE' },
  drone: { key: 'D', color: '#ff9f43', seconds: 14, label: 'DRONE' },
  overdrive: { key: 'O', color: '#ff7ad9', seconds: 6, label: 'OVERDRIVE' },
};
export const POWERUP_KEYS = Object.keys(POWERUPS);
export const POWERUP_DROP_CHANCE = 0.16;

// Wave table: how many of each kind a wave spawns, before the boss on boss waves.
export function waveRoster(wave) {
  const roster = [];
  const add = (kind, count) => { for (let i = 0; i < count; i += 1) roster.push(kind); };
  add('mote', 5 + Math.floor(wave * 1.5));
  add('darter', 2 + Math.floor(wave * 0.7));
  add('weaver', wave >= 2 ? 2 + Math.floor(wave / 2) : 0);
  add('splitter', wave >= 3 ? 1 + Math.floor(wave / 3) : 0);
  add('bulwark', wave >= 4 ? Math.floor(wave / 3) : 0);
  if (wave % 3 === 0) roster.push('boss');
  return roster;
}

// Difficulty curve: enemy speed and health scale gently with the wave.
export function waveSpeedScale(wave) { return 1 + (wave - 1) * 0.05; }
export function waveHpBonus(wave) { return Math.floor((wave - 1) / 4); }
export function waveClearBonus(wave) { return 500 + wave * 250; }
