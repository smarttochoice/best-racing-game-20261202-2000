[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/smarttochoice/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/smarttochoice/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

# Ember Coast GP

A top-down sunset circuit racer for the [best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000) bounty on make.fun.

Race 3 laps around the Ember Coast Circuit — down the Sunset Straight, through the Anchor Hairpin, flicking through the Palms Esses — against five rivals. Brake early for the corners that punish late braking, drift the hairpin, hit the cyan boost pads, and keep it on the asphalt: the grass is slow.

- **3 cars that play differently:** Ember GT (balanced), Coral S (grip — brakes late, holds the line), Storm R (drift — fastest, slides through corners).
- **A field that stays close:** five rivals with their own lines and temperaments, plus gentle rubber-banding, so nobody runs away.
- **Feel you can see:** skid marks, tyre smoke, boost streaks, speed lines, a countdown start with lights, and a results table with best laps.
- **HUD off the road:** lap counter and best lap top-left, position and race time top-centre, a big speed readout bottom-right, a live minimap bottom-left.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

WASD / arrow keys drive, Space drifts (handbrake), hold the mouse to steer toward the cursor, P pauses, R restarts, M mutes, 1/2/3 pick a car on the title screen. No network, no assets — all art is drawn in code and all sound is synthesized.

## Layout

- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `game/index.html` — the page
- `game/src/config.js` — track, cars, race constants
- `game/src/track.js` — the circuit spline and road queries
- `game/src/physics.js` — car physics, drift, collisions
- `game/src/ai.js` — rival drivers (and the screenshot autopilot)
- `game/src/world.js` — race states, laps, timing, results
- `game/src/render.js` — all drawing, HUD, minimap
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized engine, skid, beeps
- `game/src/shots.js` — the staged screenshot scenes
- `game/src/random.js` — seeded generator
- `screenshots/` — real renders of the game's own code
