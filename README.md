# FLIPFALL — 12 waves, 9 power-ups, gravity-flip x2 score

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/erzav31/flipfall/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/erzav31/flipfall/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original arcade wave shooter for [make.fun — best-arcade-game-20261201-2000](https://make.fun/c/best-arcade-game-20261201-2000). Static files only, no network requests, keyboard + mouse in a desktop browser.

## The game

Pilot the kite-skiff through a shaft. Shoot everything that falls. **SPACE flips gravity**: the ship docks to the ceiling, foes rise from below instead — and every point is worth **double**. Chain kills fast for a **combo up to x8**; graze a bullet for **near miss +50**. A foe that slips past the line costs a life. 3 lives, 3 credits.

- **12 waves** that escalate in count, speed and health; a **TIDEWYRM boss** guards waves 3, 6, 9 and 12
- **9 power-ups**: spread, rapid, shield, magnet, slow-mo, bomb, pierce, drone, overdrive
- **6 enemy kinds**: mote, darter, weaver, splitter (breaks in two), bulwark, boss
- Full HUD: score on top, lives + credits in the corner, wave number, combo meter, wave progress, boss HP bar, power-up rack, event ticker, accuracy and max combo
- Instant restart with **R**, pause with **P**, mute with **M**; synthesised sound, no audio files

## Controls

| Input | Action |
|---|---|
| ← → / A D / mouse | Move |
| Z / hold click | Fire |
| Space / F / right-click | Flip gravity (score x2, shield off) |
| R | Instant restart |
| P / M | Pause / mute |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshot scenes (real renders of the game's own code, same seed replays the same frame):

- `?shot=play&seed=1` — wave 7, gravity inverted, dense end-state
- `?shot=boss&seed=1` — wave 3 TIDEWYRM boss fight
- `?shot=end&seed=1` — game over with final score and run stats
- `?shot=start&seed=1` — title screen

## Layout

- `game/index.html` — page + canvas
- `game/src/config.js` — tuning, enemy roster, power-ups, wave table
- `game/src/random.js` — seeded RNG
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — simulation: waves, collisions, combo, flip
- `game/src/render.js` — field, HUD, screens
- `game/src/audio.js` — synthesised sound effects
- `game/src/shots.js` — screenshot staging (autopilot plays the real rules)
- `game/src/main.js` — boot + game loop
- `main.ts` — hands the entry in (copies game/ + screenshots/, writes dossier.json)
