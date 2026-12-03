// physics.js — Ember Coast GP car physics: acceleration, steering, drift,
// off-track slowdown and wall scrapes, plus the pure-pursuit autopilot.

import { TRACK, TRACK_HALF_WIDTH, pointAt, nearestOnTrack, curvatureAt, wrapDistance } from './world.js';

export const MAX_SPEED = 72; // 72 m/s = 259 km/h
export const KMH_PER_UNIT = 3.6;
export const ACCEL = 16;
export const BRAKE = 34;
export const REVERSE_MAX = 20;
export const OFFTRACK_MAX = 24;

export function kmh(speed) {
  return Math.abs(speed) * KMH_PER_UNIT;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function normAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

export function createCar(x, y, angle, color, name, isAI) {
  return {
    x, y, angle,
    vx: 0, vy: 0,
    speed: 0,
    color, name, isAI: !!isAI,
    steer: 0,
    drifting: false,
    offTrack: false,
    scraped: false,
    driftScore: 0,
    trackS: 0,
    trackDist: 0,
    lap: 1,
    finished: false,
    finishTime: null,
    slip: 0,
  };
}

// One physics step. input: { throttle 0..1, brake 0..1, steer -1..1, drift bool }
export function stepCar(car, input, dt) {
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  // Forward speed along the car's nose.
  let fSpeed = car.vx * fx + car.vy * fy;
  // Lateral velocity (sideways slide).
  let lx = car.vx - fx * fSpeed;
  let ly = car.vy - fy * fSpeed;

  const near = nearestOnTrack(car.x, car.y);
  car.trackS = near.s;
  car.trackDist = near.dist;
  car.offTrack = near.dist > TRACK_HALF_WIDTH;

  // Steering authority fades as speed rises so the car stays drivable flat out.
  const speedAbs = Math.abs(fSpeed);
  const steerAuthority = 2.7 * (1 - 0.42 * clamp(speedAbs / MAX_SPEED, 0, 1));
  car.steer = input.steer;
  car.angle += input.steer * steerAuthority * dt * clamp(fSpeed / 14, -1, 1);

  // Recompute forward after the turn.
  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  fSpeed = car.vx * nfx + car.vy * nfy;

  // Engine / brake / reverse.
  const accelScale = car.offTrack ? 0.45 : 1;
  if (input.throttle > 0) {
    const cap = car.offTrack ? OFFTRACK_MAX : MAX_SPEED;
    if (fSpeed < cap) fSpeed += ACCEL * accelScale * input.throttle * dt;
  }
  if (input.brake > 0) {
    if (fSpeed > 0.5) fSpeed -= BRAKE * input.brake * dt;
    else fSpeed -= ACCEL * 0.9 * input.brake * dt; // reverse
    if (fSpeed < -REVERSE_MAX) fSpeed = -REVERSE_MAX;
  }
  // Drag and rolling resistance.
  fSpeed *= Math.exp(-0.10 * dt);
  if (!input.throttle && !input.brake) fSpeed *= Math.exp(-0.25 * dt);
  // Turning towards the velocity vector can push the forward component
  // past the cap; clamp it so the speedo never reads over 259 km/h.
  if (fSpeed > MAX_SPEED) fSpeed = MAX_SPEED;

  // Lateral grip: handbrake drift kills grip, sand halves it.
  const wantDrift = input.drift && speedAbs > 18;
  const grip = wantDrift ? 1.05 : car.offTrack ? 3.1 : 7.6;
  const gripKeep = Math.exp(-grip * dt);
  lx *= gripKeep;
  ly *= gripKeep;

  // Slip angle: how sideways the car travels vs where it points.
  const latSpeed = Math.hypot(lx, ly);
  car.slip = speedAbs > 4 ? Math.atan2(latSpeed, Math.abs(fSpeed)) : 0;
  car.drifting = wantDrift && car.slip > 0.16 && speedAbs > 20;
  if (car.drifting) car.driftScore += latSpeed * dt * 2.2;

  car.vx = nfx * fSpeed + lx;
  car.vy = nfy * fSpeed + ly;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = fSpeed;

  // Track walls: clamp to the asphalt edge, kill outward velocity, scrape.
  const after = nearestOnTrack(car.x, car.y);
  car.trackS = after.s;
  car.trackDist = after.dist;
  car.scraped = false;
  const edge = TRACK_HALF_WIDTH + 16;
  if (after.dist > edge) {
    const p = TRACK.points[after.index];
    const q = TRACK.points[(after.index + 1) % TRACK.points.length];
    let nx = -(q.y - p.y);
    let ny = q.x - p.x;
    const nl = Math.hypot(nx, ny) || 1;
    nx /= nl; ny /= nl;
    if (after.side < 0) { nx = -nx; ny = -ny; }
    const centre = pointAt(after.s);
    car.x = centre.x + nx * edge;
    car.y = centre.y + ny * edge;
    // Remove the outward velocity component.
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= nx * outward * 1.35;
      car.vy -= ny * outward * 1.35;
    }
    car.speed *= 0.985;
    car.scraped = true;
  }
  return car;
}

// Pure-pursuit autopilot: chase a lookahead point, brake for curvature.
export function autopilotInput(car, opts = {}) {
  const latAccel = opts.latAccel ?? 32;
  const maxSpeed = opts.maxSpeed ?? MAX_SPEED;
  const s = car.trackS;
  const look = 34 + Math.abs(car.speed) * 1.05;
  const tp = pointAt(s + look);
  const diff = normAngle(Math.atan2(tp.y - car.y, tp.x - car.x) - car.angle);
  const steer = clamp(diff * 2.4, -1, 1);
  let target = maxSpeed;
  for (const ahead of [30, 80, 170, 300]) {
    const k = curvatureAt(s + ahead);
    if (k > 0.0004) target = Math.min(target, Math.sqrt(latAccel / k));
  }
  const throttle = car.speed < target ? 1 : 0;
  const brake = car.speed > target + 4 ? 1 : 0;
  return { throttle, brake, steer, drift: false };
}

export function trackLength() {
  return TRACK.length;
}

export { wrapDistance };
