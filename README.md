# Sunset Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/hiepbui91/best-racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/hiepbui91/best-racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A top-down arcade racer for make.fun's best racing game bounty. Four cars,
three laps, one sunset circuit: a hairpin, a fast S and a long home straight
past the grandstands. Brake early for the corners, drift the hairpin, keep
it on the asphalt — off-track grass bleeds your speed, and the wall scrapes
it away faster. Three AI rivals rubber-band to stay close for the whole race.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network requests, no build step, all sounds
synthesized with WebAudio.

- **↑ / W** — accelerate, **↓ / S** — brake / reverse
- **← → / A D** — steer, **Space** — drift
- **P** — pause, **M** — mute, **R** — restart, **Enter / click** — start

The HUD shows the lap counter, last and best lap times, live position
(P1–P4), a big speed readout in km/h, the race timer and a minimap. Eight
checkpoint gates per lap must be passed in order, so cutting a corner never
counts a lap. Finish all three laps for the results board with lap times.

## Layout

- `game/` — the game: `index.html` plus `src/` (`config`, `track`, `car`,
  `ai`, `audio`, `particles`, `hud`, `main` — one job each)
- `screenshots/` — 4 real renders of the game in a browser (title, mid-race,
  final lap at the flag, results)
- `main.ts` — the make.fun entrypoint: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
