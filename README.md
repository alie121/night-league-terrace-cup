# NIGHT LEAGUE: Terrace Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/alie121/night-league-terrace-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/alie121/night-league-terrace-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

7v7 broadcast football under the lights. Pass into space, chain three
good passes to light FLOW, and take the Terrace Cup home: a semifinal
against the Harbour Blues, then a final against the Kingsport Rovers.

## The twist: pass into space

A pass is measured — tap for a short lay-off, hold for a driven ball —
and it is led ahead of the receiver, so their first touch carries them
into the run. Three successful passes in a row light **FLOW**: stamina
floods back, shots tighten up, and the pass lanes glow amber. Lose the
ball and the chain dies; the press wins it back.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network, no files beyond the game itself. Vanilla
canvas and ES modules; all sound is synthesised WebAudio.

## Controls

- **WASD / arrows** — move (hold to sprint; sprinting drains stamina)
- **J / Space, hold and release** — pass (hold = power, into space)
- **K / Shift, hold and release** — shoot (hold = height and curve)
- **L** — tackle / press
- **E** — switch to the nearest teammate
- **Esc** — pause · **Q** on the pause screen quits to the title

A match is two 5-minute halves with half-time and full-time, throw-ins,
corners and goal kicks, and a penalty shootout if a cup tie ends level.
`?shot=1..4` freezes the four staged moments for screenshots;
`?autoplay=1` lets the autopilot play; `?speed=N` runs the clock faster.

## Layout

- `game/src/config.js` — tuning numbers, teams, pitch
- `game/src/random.js` — the seeded generator (no `Math.random` anywhere)
- `game/src/match.js` — the match state machine and rules
- `game/src/ball-physics.js` — 2D motion plus height, spin, posts, goals
- `game/src/pass-network.js` — measured passes, first touches, shots
- `game/src/flow-meter.js` — the FLOW chain
- `game/src/team-ai.js` — teammates opening space, opponents pressing
- `game/src/goalkeeper.js` — positioning and the dive
- `game/src/match-clock.js` — halves and the clock
- `game/src/pitch-render.js` — terrace, pitch, goals, players, ball
- `game/src/scoreboard-hud.js` — scoreboard, FLOW badge, meters, ticker
- `game/src/pause-menu.js` — title, half-time, full-time stats, penalties
- `game/src/shot-staging.js` — the four deterministic screenshot scenes
- `game/src/crowd-audio.js` — procedural WebAudio
- `game/src/cup-bracket.js` — the four-team Terrace Cup
- `game/src/input.js` — keyboard and mouse, measured pass and shoot

---

<sub>Entered on [make.fun](https://make.fun/?ref=0p8fnd32&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
