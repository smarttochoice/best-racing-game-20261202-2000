# Ember Coast GP

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/smarttochoice/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/smarttochoice/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down 2D sunset circuit racer. Drive the ember-orange #1 car around a
closed coastal loop at golden hour: brake early for the eastern hairpin,
drift the sweepers, and chase the chequered flag over 3 laps against three
rival cars — Teal, Violet and Gold.

## Play

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open the page in a desktop browser. No network, no downloads, no build step:
every file the game loads lives under `game/`, and all sound is synthesised
live with WebAudio.

## Controls

| Key | Action |
| --- | --- |
| ↑ / W | Accelerate |
| ↓ / S | Brake / reverse |
| ← → / A D | Steer |
| Space | Drift (handbrake) |
| P / Esc | Pause |
| M | Mute |
| R | Restart race |
| Enter | Start race |

## The game

- **Track:** a closed coastal loop (~4.9 km) with a hairpin, fast sweepers,
  red/white curbs, a chequered start/finish line and a grandstand in the
  infield — recognisable from a single screenshot.
- **HUD:** lap counter, live position (P1–P4), race timer, best/last lap,
  speed in km/h (up to 259), drift score and a minimap of the whole circuit.
- **Physics:** arcade handling with acceleration, speed-sensitive steering,
  handbrake drift (smoke, skid marks, drift score), off-track slowdown on
  the sand and wall scrapes that cost speed.
- **Rivals:** three AI cars drive the racing line with their own cornering
  pace, so the field stays close for the whole race.
- **Sound:** engine hum that follows speed, tyre hiss while drifting and
  waves washing under the coast — all synthesised, no audio files.

## Layout

```
main.ts            entrypoint: copies game/ + screenshots/ to /output,
                   writes dossier.json via vendor/makefun-game.ts
serve.ts           local static server for play-testing
vendor/            make.fun dossier library (kit copy, unchanged)
game/
  index.html       entry page
  src/world.js     track geometry, checkpoints, decor
  src/physics.js   car physics + autopilot
  src/render.js    top-down sunset rendering, minimap, HUD
  src/audio.js     synthesised engine / skid / waves
  src/main.js      states, input, race loop, lap counting
screenshots/      4 renders of the game's own code (menu, race, drift, finish)
shots.json         the screenshot list
```

## License

MIT — see [LICENSE](LICENSE).
