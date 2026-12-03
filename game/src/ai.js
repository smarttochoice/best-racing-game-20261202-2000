// Rival drivers: each follows the racing line with its own offset and
// temperament, brakes early for the corners that punish late braking, and
// rubber-bands gently so the field stays close for a whole race (criterion 2).
// The same steering drives the player's autopilot for the screenshots.
import { KMH } from './config.js';
import { TRACK_LENGTH, curvatureAhead, lateralOffset, pointAt } from './track.js';
import { offsetFromLine, roadAhead } from './physics.js';

/**
 * Drive `c` toward the racing line. `rival` is a RIVALS entry (or null for the
 * autopilot, which uses the player's car). `leader` is the car ahead in the
 * race, used for the rubber-band and for not rear-ending it.
 */
export function driveAI(c, rival, leader, playerProgress) {
  const skill = rival ? rival.skill : 0.96;
  const aggression = rival ? rival.aggression : 0.7;
  const offset = rival ? rival.offset : 0;

  // Target: a point ahead on the centreline, pulled to this driver's line.
  const look = 90 + Math.abs(c.speed) * 0.55;
  const lookSamples = (look / TRACK_LENGTH) * 720;
  const ahead = pointAt((c.trackIndex + lookSamples) / 720);
  // Overtake: when a car sits right ahead on the same line, aim for the
  // other side of it instead of queuing behind it.
  let raceOffset = offset;
  if (leader && leader !== c) {
    const gapX = leader.x - c.x;
    const gapY = leader.y - c.y;
    const gap = Math.hypot(gapX, gapY);
    const aheadDot = (gapX * Math.cos(c.angle) + gapY * Math.sin(c.angle)) / (gap || 1);
    if (gap < 110 && aheadDot > 0.4) {
      const leaderSide = offsetFromLine(leader);
      raceOffset = leaderSide >= 0 ? -52 : 52;
    }
  }
  const tx = ahead.x + -Math.sin(ahead.heading) * raceOffset;
  const ty = ahead.y + Math.cos(ahead.heading) * raceOffset;
  const dx = tx - c.x;
  const dy = ty - c.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - c.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  let steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Brake early for the corner ahead: the sharper the turn, the earlier.
  // Corner speeds are km/h; c.speed is world units/second, so convert.
  const turn = Math.abs(roadAhead(c, 130));
  const cornerKmh = turn > 0.55 ? 95 : turn > 0.3 ? 135 : turn > 0.15 ? 175 : 999;
  let throttle = 1;
  const top = (c.car.top / KMH) * skill;
  // Rubber-band: a rival behind the player gains a little, one ahead gives a
  // little back, so nobody runs away and nobody is left behind.
  let band = 1;
  if (leader !== null && leader !== undefined) {
    const gap = playerProgress - c.progress;
    band = gap > 0 ? 1 + Math.min(0.09, gap / 9000) : 1 - Math.min(0.07, -gap / 12000);
  }
  const targetSpeed = Math.min(cornerKmh / KMH, top * band);
  if (c.speed > targetSpeed) throttle = c.speed > targetSpeed + 7 ? -0.7 : 0.1;
  if (Math.abs(diff) > 1.1 && Math.abs(c.speed) > 17) throttle = -0.5; // spun around: stop and rejoin

  // Don't rear-end the car ahead: lift when close on the same line. When
  // the car has moved to the other side to overtake, no lift — otherwise a
  // car behind a queue can never pass it.
  if (leader && leader !== c) {
    const gapX = leader.x - c.x;
    const gapY = leader.y - c.y;
    const gap = Math.hypot(gapX, gapY);
    const aheadDot = (gapX * Math.cos(c.angle) + gapY * Math.sin(c.angle)) / (gap || 1);
    const latGap = Math.abs(offsetFromLine(leader) - offsetFromLine(c));
    if (gap < 62 && aheadDot > 0.5 && latGap < 34) throttle = Math.min(throttle, 0.15);
  }

  // Drift the hairpin like a driver who means it — only the aggressive ones.
  const handbrake = aggression > 0.75 && turn > 0.5 && c.speed > 140;
  return { throttle, steer, handbrake };
}

/** The car directly ahead of `c` on the road, or null. */
export function carAhead(c, cars) {
  let best = null;
  let bestGap = Infinity;
  for (const other of cars) {
    if (other === c || other.finished) continue;
    const gap = other.progress - c.progress;
    if (gap > 0 && gap < bestGap) { bestGap = gap; best = other; }
  }
  return best;
}
