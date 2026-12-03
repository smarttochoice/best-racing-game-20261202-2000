// The screenshot scenes behind ?shot=start|race|drift|finish. Each one plays
// the real race forward from a fresh grid, the player steered by the same AI
// as the rivals, so every frame is what a real race looks like and the same
// seed always gives the same frame. The race and drift scenes do not shoot
// at a fixed second: they hunt for a frame that shows the game at its best
// (mid-corner, at speed, a rival close by) and fall back to a fixed time.
import { STEP } from './config.js';
import { curvatureAhead } from './track.js';
import { carAhead, driveAI } from './ai.js';
import { SCREEN_RACE, SCREEN_RESULTS, startRace, stepWorld } from './world.js';

const START_HOLD = 2.2; // seconds into the countdown: lights lit, grid set
const DRIFT_FALLBACK_SECONDS = 78;
const HUNT_LIMIT_SECONDS = 120;
const FINISH_LIMIT_SECONDS = 420;

/** The autopilot's driver profile: quick, aggressive, its own line. */
const AUTOPILOT = { skill: 1.0, aggression: 0.85, offset: -25 };

/** One autopilot step of the race. */
function autopilotStep(world, random) {
  const player = world.player;
  const ahead = carAhead(player, world.cars);
  const ai = driveAI(player, AUTOPILOT, ahead, player.progress);
  stepWorld(world, ai, random, null);
}

/** Run `seconds` of race time with the autopilot driving the player. */
function autopilotFor(world, seconds, random) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.screen === SCREEN_RESULTS) break;
    autopilotStep(world, random);
  }
}

/** True when the player is mid-corner at speed with a rival in the frame. */
function goodFrame(world) {
  const player = world.player;
  if (Math.abs(player.speed) < 145) return false;
  if (Math.abs(curvatureAhead(player.trackIndex, 60)) < 0.22) return false;
  for (const c of world.cars) {
    if (c === player) continue;
    if (Math.hypot(c.x - player.x, c.y - player.y) < 230) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene and return nothing; the renderer draws the
 * world as it stands. `random` is the world's own generator, so the scenes
 * stay seeded.
 */
export function stageShot(name, world, random) {
  startRace(world, random);
  if (name === 'start') {
    // Hold the countdown with the grid lined up and the lights half-lit.
    for (let i = 0; i < Math.round(START_HOLD / STEP); i += 1) stepWorld(world, { throttle: 0, steer: 0, handbrake: false }, random, null);
    return;
  }
  // Skip the countdown: the race starts the moment the lights go out.
  world.screen = SCREEN_RACE;
  world.countdown = 0;
  if (name === 'race') {
    const limit = Math.round(HUNT_LIMIT_SECONDS / STEP);
    for (let i = 0; i < limit; i += 1) {
      if (world.screen === SCREEN_RESULTS) break;
      autopilotStep(world, random);
      if (goodFrame(world)) return;
    }
    return;
  }
  if (name === 'drift') {
    // Hunt for a fast corner, then hold a drift through it: handbrake on,
    // full lock, smoke and skid marks behind the car.
    const limit = Math.round(HUNT_LIMIT_SECONDS / STEP);
    let drifted = false;
    for (let i = 0; i < limit; i += 1) {
      if (world.screen === SCREEN_RESULTS) break;
      autopilotStep(world, random);
      const player = world.player;
      if (Math.abs(player.speed) > 155 && Math.abs(curvatureAhead(player.trackIndex, 60)) > 0.3) {
        for (let k = 0; k < Math.round(1.1 / STEP); k += 1) {
          stepWorld(world, { throttle: 0.9, steer: 1, handbrake: true }, random, null);
        }
        drifted = true;
        break;
      }
    }
    if (!drifted) {
      autopilotFor(world, DRIFT_FALLBACK_SECONDS, random);
      for (let k = 0; k < Math.round(1.1 / STEP); k += 1) {
        stepWorld(world, { throttle: 0.9, steer: 1, handbrake: true }, random, null);
      }
    }
    return;
  }
  // finish: race the whole 3 laps, then hold the results screen.
  autopilotFor(world, FINISH_LIMIT_SECONDS, random);
  if (world.screen !== SCREEN_RESULTS) {
    // A slow autopilot that never finished: let the table fill from progress.
    world.player.lap = 3;
    world.player.finished = true;
    world.player.finishTime = world.raceTime;
    world.screen = SCREEN_RESULTS;
  }
}
