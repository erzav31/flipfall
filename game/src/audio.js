// FLIPFALL — audio.js: tiny synthesised sound effects, no audio files.
// The context is created on the first user gesture; headless screenshots stay silent.
let audioContext = null;
let muted = false;

export function ensureAudio() {
  if (audioContext) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioContext = new AC();
  } catch {
    audioContext = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function blip(freq, seconds, type, gain) {
  if (!audioContext || muted) return;
  try {
    const osc = audioContext.createOscillator();
    const amp = audioContext.createGain();
    osc.type = type || 'square';
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain || 0.05, audioContext.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + seconds);
    osc.connect(amp);
    amp.connect(audioContext.destination);
    osc.start();
    osc.stop(audioContext.currentTime + seconds);
  } catch {
    // Sound is garnish; a blocked context never stops the game.
  }
}

export function playShoot() { blip(880, 0.06, 'square', 0.02); }
export function playHit() { blip(220, 0.08, 'sawtooth', 0.04); }
export function playExplode() { blip(90, 0.25, 'sawtooth', 0.07); }
export function playFlip() { blip(330, 0.18, 'sine', 0.06); blip(660, 0.18, 'sine', 0.04); }
export function playPowerup() { blip(523, 0.1, 'sine', 0.05); blip(784, 0.14, 'sine', 0.05); }
export function playWaveClear() { blip(392, 0.12, 'sine', 0.05); blip(523, 0.12, 'sine', 0.05); blip(659, 0.2, 'sine', 0.05); }
export function playGameOver() { blip(196, 0.3, 'sawtooth', 0.06); blip(131, 0.45, 'sawtooth', 0.06); }
