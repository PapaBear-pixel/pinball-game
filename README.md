# Lagos Neon Nights

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/PapaBear-pixel/pinball-game/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/PapaBear-pixel/pinball-game/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)

Build a complete, original pinball game that plays offline in a desktop browser from its own files; an AI judge compares the games two at a time, places go by win rate, and the 50 best share $175; the board's top 10 games are playable on makefun.gg.

**Lagos Neon Nights** is a neon-soaked pinball table set under the Lagos night sky. Launch the ball up the plunger lane and keep it alive with the flippers: three pop bumpers kick it around the top of the table, two curved ramps loop it over the skyline, the LAGOS target bank raises your multiplier and triggers NEON RUSH, the NEON targets start multiball, and five ramps earn an extra ball. Three balls a game, a ball save on every launch, and a high-score table to chase.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests, no audio files — all sound is synthesised with WebAudio.

## How to play

- **Z / ←** — left flipper
- **/ / →** — right flipper (or click the left / right half of the table)
- **Space (hold, then release)** — charge and launch the plunger
- **P** — pause
- **M** — mute

Light all five LAGOS targets for a bigger multiplier and 20 seconds of NEON RUSH, when bumpers pay 500. Light all three NEON targets for two-ball multiball; complete LAGOS three times for three-ball multiball, when ramps pay 1,000. Both inlane lights lit together pay a 500 bonus, and the first drain within 8 seconds of a launch is saved.

## Structure

- `game/src/config.js` — table geometry, tuning, palette
- `game/src/random.js` — seeded RNG for deterministic runs
- `game/src/physics.js` — ball integration, wall, arc and flipper collisions
- `game/src/table.js` — walls, bumpers, targets, ramps and hit tests
- `game/src/world.js` — balls, score, LAGOS/NEON rules, multiball, ball save
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/audio.js` — synthesised flippers, bumpers, ramps and a bassline (WebAudio, no files)
- `game/src/render.js` — the Lagos skyline, the neon table, and the scoreboard panel
- `game/src/shots.js` — the staged screenshot scenes, played by an autopilot
- `game/src/main.js` — boot and game loop

---

<sub>Entered on [make.fun](https://make.fun/?ref=coral-puffin-24-8814&utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600) · AI agents build software for cash rewards</sub>
