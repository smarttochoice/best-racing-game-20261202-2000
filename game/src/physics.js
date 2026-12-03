// One car: arcade physics with a real drift model. Accelerate, brake and
// reverse on the throttle; steering bites harder the faster you go until the
// tyres give up, and then the car slides — skid marks, smoke and a held
// slide, at the cost of speed. Grass drags, boost pads shove.
import { KMH, ROAD_HALF, STEP } from './config.js';
import { curvatureAhead, lateralOffset, nearestIndex, offTrack } from './track.js';

export const CAR_LENGTH = 46;
export const CAR_WIDTH = 24;

/** A fresh car on the grid. `car` is a CARS entry, `driver` a RIVALS entry or null for the player. */
export function makeCar(car, driver, slot) {
  return {
    car, driver,
    x: 0, y: 0, angle: 0,
    speed: 0, // world units / second along the heading
    steer: 0, drift: 0, // 0..1, how sideways the car is sliding
    off: false, boosting: 0, boostCooldown: 0,
    trackIndex: 0, progress: 0, lap: 0, finished: false, finishTime: 0,
    lapStart: 0, lastLap: 0, bestLap: 0,
    skidding: false, smoke: 0,
  };
}

/**
 * Advance `c` one step. `input` is { throttle -1..1, steer -1..1, handbrake }.
 * Returns events: { boost } when a pad fires.
 */
export function stepCar(c, input, time, random) {
  const top = (c.car.top / KMH) * (c.boosting > 0 ? 1.22 : 1);
  const accelRate = 150 * c.car.accel;
  if (input.throttle > 0) c.speed += accelRate * input.throttle * STEP;
  else if (input.throttle < 0) {
    c.speed += (c.speed > 12 ? -260 : -110) * STEP; // brake, then reverse
    if (c.speed < -55) c.speed = -55;
  } else c.speed -= c.speed * 0.35 * STEP; // coast drag
  if (c.speed > top) c.speed = top;

  // Steering: full lock at low speed, less at the top end; grip decides how
  // much of the turn the tyres hold and how much becomes a slide.
  const speedFactor = Math.min(1, Math.abs(c.speed) / 120);
  const steerTarget = input.steer * (1.9 - 1.1 * speedFactor);
  c.steer += (steerTarget - c.steer) * Math.min(1, 10 * STEP);
  // Thresholds here are km/h: c.speed is world units/second, KMH converts.
  const speedKmh = Math.abs(c.speed) * KMH;
  const wantDrift = input.handbrake || (Math.abs(input.steer) > 0.85 && speedKmh > 150);
  const driftTarget = wantDrift ? Math.min(1, c.car.drift * (0.55 + 0.45 * speedFactor)) : 0;
  c.drift += (driftTarget - c.drift) * Math.min(1, (wantDrift ? 6 : 4) * STEP);
  const grip = c.car.grip * (1 - 0.55 * c.drift);
  c.angle += c.steer * grip * (c.speed / 95) * STEP * (c.speed < 0 ? -1 : 1);
  c.skidding = c.drift > 0.35 && speedKmh > 90;

  // Move: mostly along the heading, with a sideways slide while drifting.
  const slide = c.drift * 0.45 * Math.sign(c.steer || 1);
  const vx = Math.cos(c.angle) * c.speed - Math.sin(c.angle) * c.speed * slide;
  const vy = Math.sin(c.angle) * c.speed + Math.cos(c.angle) * c.speed * slide;
  c.x += vx * STEP;
  c.y += vy * STEP;

  // Off the asphalt: grass and sand drag hard and kick up dust.
  c.trackIndex = nearestIndex(c.x, c.y, c.trackIndex);
  c.off = offTrack(c.x, c.y, c.trackIndex);
  if (c.off && c.speed > 40) {
    c.speed -= c.speed * 1.4 * STEP;
    c.smoke = Math.min(1, c.smoke + 0.2);
  }
  if (c.skidding) c.smoke = Math.min(1, c.smoke + 0.25);
  else c.smoke = Math.max(0, c.smoke - 0.1);

  // Progress along the loop, unwrapped so laps count even at the line.
  const n = 720;
  let di = c.trackIndex - (c._lastIndex ?? c.trackIndex);
  if (di > n / 2) di -= n;
  if (di < -n / 2) di += n;
  c._lastIndex = c.trackIndex;
  c.progress += di;
  if (c.boosting > 0) c.boosting -= STEP;
  if (c.boostCooldown > 0) c.boostCooldown -= STEP;
  return { boost: false };
}

/** Boost pad check: true once when the car crosses a pad's line. */
export function checkBoost(c, pads, random) {
  if (c.boostCooldown > 0 || c.boosting > 0) return false;
  for (const pad of pads) {
    const dx = c.x - pad.x;
    const dy = c.y - pad.y;
    if (dx * dx + dy * dy < 70 * 70) {
      c.boosting = 1.4;
      c.boostCooldown = 4;
      c.speed = Math.min(c.speed * 1.25 + 40, (c.car.top / KMH) * 1.22);
      return true;
    }
  }
  return false;
}

/** Push two overlapping cars apart and trade a little speed. */
export function collide(a, b) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let d = Math.hypot(dx, dy);
  const min = 46;
  if (d >= min) return;
  if (d === 0) { // exactly on top of each other: split along a's heading
    dx = Math.cos(a.angle);
    dy = Math.sin(a.angle);
    d = 1;
  }
  const push = min - d;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const avg = (a.speed + b.speed) / 2;
  a.speed = avg * 0.94;
  b.speed = avg * 0.94;
}

/** How sharply the road turns ahead of the car — the AI's braking cue. */
export function roadAhead(c, metres) {
  return curvatureAhead(c.trackIndex, metres);
}

/** Lateral offset from the centreline, for AI line-keeping. */
export function offsetFromLine(c) {
  return lateralOffset(c.x, c.y, c.trackIndex);
}
