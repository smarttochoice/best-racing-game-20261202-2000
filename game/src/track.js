// The track: a Catmull-Rom spline through TRACK_POINTS, sampled densely,
// plus every query the race needs — nearest point, progress along the loop,
// which side of the road a car is on, and whether it is off the asphalt.
import { ROAD_HALF, TRACK_POINTS } from './config.js';

const SAMPLES = 720;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildSamples() {
  const pts = [];
  const n = TRACK_POINTS.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    const per = Math.floor(SAMPLES / n);
    for (let k = 0; k < per; k += 1) pts.push(catmullRom(p0, p1, p2, p3, k / per));
  }
  // Tangent (heading) and cumulative length per sample.
  let length = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy);
    a[2] = Math.atan2(dy, dx); // heading
    a[3] = length; // distance along track
    length += seg;
  }
  return { points: pts, length };
}

export const TRACK = buildSamples();
export const TRACK_LENGTH = TRACK.length;
export const SAMPLE_COUNT = TRACK.points.length;

/** Index of the sample nearest (x, y), searched around `hint` first. */
export function nearestIndex(x, y, hint) {
  const pts = TRACK.points;
  const n = pts.length;
  let best = hint;
  let bestD = Infinity;
  // Local search around the hint (the car moves a little per frame), then a
  // coarse global sweep so a teleported or reset car still finds the road.
  for (let d = -48; d <= 48; d += 1) {
    const i = (hint + d + n) % n;
    const dx = pts[i][0] - x;
    const dy = pts[i][1] - y;
    const dist = dx * dx + dy * dy;
    if (dist < bestD) { bestD = dist; best = i; }
  }
  if (bestD > ROAD_HALF * ROAD_HALF * 4) {
    for (let i = 0; i < n; i += 4) {
      const dx = pts[i][0] - x;
      const dy = pts[i][1] - y;
      const dist = dx * dx + dy * dy;
      if (dist < bestD) { bestD = dist; best = i; }
    }
  }
  return best;
}

/** Signed lateral offset from the centreline at sample `i` (positive = left). */
export function lateralOffset(x, y, i) {
  const p = TRACK.points[i];
  const nx = -Math.sin(p[2]);
  const ny = Math.cos(p[2]);
  return (x - p[0]) * nx + (y - p[1]) * ny;
}

/** True when (x, y) is off the asphalt (beyond the road edge). */
export function offTrack(x, y, i) {
  return Math.abs(lateralOffset(x, y, i)) > ROAD_HALF + 6;
}

/** Curvature ahead: how sharply the track turns `ahead` metres on. */
export function curvatureAhead(i, aheadMetres) {
  const pts = TRACK.points;
  const n = pts.length;
  const step = Math.max(1, Math.round((aheadMetres / TRACK_LENGTH) * n));
  const a = pts[i][2];
  const b = pts[(i + step) % n][2];
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Point on the centreline `u` (0..1) around the loop, plus its heading. */
export function pointAt(u) {
  const idx = ((u % 1) + 1) % 1 * SAMPLE_COUNT;
  const i = Math.floor(idx) % SAMPLE_COUNT;
  const p = TRACK.points[i];
  return { x: p[0], y: p[1], heading: p[2], index: i };
}

/** Grid slot `slot` (0 = pole) at the start line, two cars per row. */
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -34 : 34;
  const back = 46 + row * 62;
  const p = TRACK.points[0];
  const nx = -Math.sin(p[2]);
  const ny = Math.cos(p[2]);
  const bx = p[0] - Math.cos(p[2]) * back + nx * side;
  const by = p[1] - Math.sin(p[2]) * back + ny * side;
  return { x: bx, y: by, heading: p[2] };
}
