// world.js — Ember Coast GP: coastal circuit geometry, track math and decor.
// One world unit is one metre. Top speed 72 u/s reads as 259 km/h.

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1600;
export const TRACK_HALF_WIDTH = 55;
export const TOTAL_LAPS = 3;
export const GRANDSTAND = { x: 1150, y: 950, w: 230, h: 96 };

// Closed centreline of the coastal loop. Bottom straight holds the start
// line; the loop runs through a hairpin east, a fast sweeper north-east,
// a long top straight and a tight infield section west.
const RAW_POINTS = [
  [420, 1290], [900, 1330], [1450, 1300], [1880, 1200],
  [2080, 980], [2060, 700], [1900, 450], [1560, 320],
  [1100, 290], [700, 310], [420, 400], [290, 620],
  [260, 950], [300, 1180],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function buildTrack() {
  const pts = RAW_POINTS;
  const n = pts.length;
  const dense = [];
  const STEP = 0.02; // spline parameter step; resampled below to ~6 unit spacing
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let t = 0; t < 1; t += STEP) {
      dense.push({
        x: catmull(p0[0], p1[0], p2[0], p3[0], t),
        y: catmull(p0[1], p1[1], p2[1], p3[1], t),
      });
    }
  }
  // Resample to near-uniform ~6 unit spacing so arc-length math is honest.
  const spaced = [dense[0]];
  let acc = 0;
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    acc += d;
    if (acc >= 6 || i === dense.length) {
      spaced.push(b);
      acc = 0;
    }
  }
  const cum = [0];
  for (let i = 1; i < spaced.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(spaced[i].x - spaced[i - 1].x, spaced[i].y - spaced[i - 1].y));
  }
  const closing = Math.hypot(spaced[0].x - spaced[spaced.length - 1].x, spaced[0].y - spaced[spaced.length - 1].y);
  const length = cum[cum.length - 1] + closing;
  return { points: spaced, cum, length };
}

export const TRACK = buildTrack();

export function wrapDistance(s) {
  const L = TRACK.length;
  return ((s % L) + L) % L;
}

// Point and tangent at arc distance s along the centreline.
export function pointAt(s) {
  const L = TRACK.length;
  const d = wrapDistance(s);
  const { points, cum } = TRACK;
  let lo = 0;
  let hi = cum.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid; else hi = mid;
  }
  const a = points[lo];
  const b = points[(lo + 1) % points.length];
  const seg = (cum[(lo + 1) % cum.length] ?? L) - cum[lo] || 1;
  const t = Math.min(1, Math.max(0, (d - cum[lo]) / seg));
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  return { x, y, angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

// Nearest centreline sample to (x, y). Returns arc distance, distance and side.
export function nearestOnTrack(x, y) {
  const { points, cum } = TRACK;
  let best = -1;
  let bestD2 = Infinity;
  for (let i = 0; i < points.length; i++) {
    const dx = points[i].x - x;
    const dy = points[i].y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  const p = points[best];
  const q = points[(best + 1) % points.length];
  const tangentX = q.x - p.x;
  const tangentY = q.y - p.y;
  const cross = tangentX * (y - p.y) - tangentY * (x - p.x);
  return { s: cum[best], dist: Math.sqrt(bestD2), side: cross >= 0 ? 1 : -1, index: best };
}

// Unsigned curvature (1/metre) at arc distance s, from tangents 30 m apart.
export function curvatureAt(s) {
  const a = pointAt(s - 30).angle;
  const b = pointAt(s + 30).angle;
  let diff = b - a;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return Math.abs(diff) / 60;
}

export const CHECKPOINT_FRACTIONS = [0.25, 0.5, 0.75];

// Pit building on the infield, just north of the start straight.
export const PIT_BUILDING = { x: 620, y: 1150, w: 150, h: 70 };
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeDecor() {
  const rng = mulberry32(20261202);
  const palms = [];
  let tries = 0;
  while (palms.length < 46 && tries < 600) {
    tries++;
    const x = 60 + rng() * (WORLD_WIDTH - 120);
    const y = 60 + rng() * (WORLD_HEIGHT - 120);
    if (x < 210) continue; // the sea owns the far west strip
    if (Math.abs(x - GRANDSTAND.x) < GRANDSTAND.w / 2 + 70 && Math.abs(y - GRANDSTAND.y) < GRANDSTAND.h / 2 + 70) continue;
    const near = nearestOnTrack(x, y);
    if (near.dist < TRACK_HALF_WIDTH + 42) continue;
    palms.push({ x, y, r: 9 + rng() * 7, lean: rng() * Math.PI * 2 });
  }
  // Tyre stacks guard the outside of the three tightest corners.
  const tyres = [];
  const samples = [120, 300, 560];
  for (const idx of samples) {
    const p = TRACK.points[idx % TRACK.points.length];
    const q = TRACK.points[(idx + 1) % TRACK.points.length];
    const nx = -(q.y - p.y);
    const ny = q.x - p.x;
    const nl = Math.hypot(nx, ny) || 1;
    const near = nearestOnTrack(p.x, p.y);
    const side = near.side;
    for (let k = -1; k <= 1; k++) {
      tyres.push({
        x: p.x + (nx / nl) * side * (TRACK_HALF_WIDTH + 26) + (q.x - p.x) * k * 0.35,
        y: p.y + (ny / nl) * side * (TRACK_HALF_WIDTH + 26) + (q.y - p.y) * k * 0.35,
      });
    }
  }
  return { palms, tyres };
}

export const DECOR = makeDecor();
