// main.js — Ember Coast GP game bootstrap: states, input, race loop,
// lap counting, particles, autopilot and deterministic screenshot modes.

import { TRACK, TOTAL_LAPS, CHECKPOINT_FRACTIONS, pointAt, nearestOnTrack, wrapDistance } from './world.js';
import { createCar, stepCar, autopilotInput, kmh, clamp, MAX_SPEED } from './physics.js';
import { drawFrame, VIEW_W, VIEW_H, formatTime } from './render.js';
import { EmberAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const audio = new EmberAudio();

const RIVALS = [
  { color: '#19b5a6', name: 'TEAL', num: 2, latAccel: 20, maxSpeed: 70 },
  { color: '#7a5cff', name: 'VIOLET', num: 3, latAccel: 21, maxSpeed: 71 },
  { color: '#ffc93c', name: 'GOLD', num: 4, latAccel: 19, maxSpeed: 69 },
];

const state = {
  phase: 'menu', // menu | countdown | racing | paused | finished
  countdown: 3,
  countdownT: 0,
  raceTime: 0,
  lapStart: 0,
  lap: 1,
  lapTimes: [],
  lastLap: null,
  bestLap: null,
  position: 4,
  message: '',
  messageT: 0,
  cars: [],
  player: null,
  skids: [],
  particles: [],
  progress: 0,
  prevS: 0,
  checkpoints: [false, false, false],
  shotMode: params.get('shot') || null,
  autopilot: params.get('auto') === '1',
  finishedCount: 0,
};

function placeOnTrack(car, s, lateral) {
  const p = pointAt(s);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * lateral;
  car.y = p.y + ny * lateral;
  car.angle = p.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.trackS = s;
}

function setupRace() {
  const L = TRACK.length;
  state.cars = [];
  state.skids = [];
  state.particles = [];
  state.raceTime = 0;
  state.lapStart = 0;
  state.lap = 1;
  state.lapTimes = [];
  state.lastLap = null;
  state.bestLap = null;
  state.position = 4;
  state.progress = 0;
  state.checkpoints = [false, false, false];
  state.finishedCount = 0;
  state.message = '';
  // Grid behind the start line: rivals ahead, player last for the comeback.
  const grid = [
    { def: RIVALS[0], slot: 0, lateral: -24 },
    { def: RIVALS[1], slot: 1, lateral: 24 },
    { def: RIVALS[2], slot: 2, lateral: -24 },
    { def: null, slot: 3, lateral: 24 },
  ];
  for (const g of grid) {
    const s = wrapDistance(L - 46 - g.slot * 58);
    const p = pointAt(s);
    const car = g.def
      ? createCar(p.x, p.y, p.angle, g.def.color, g.def.name, true)
      : createCar(p.x, p.y, p.angle, '#ff5a1f', 'YOU', false);
    car.num = g.def ? g.def.num : 1;
    car.ai = g.def || null;
    placeOnTrack(car, s, g.lateral);
    state.cars.push(car);
    if (!g.def) state.player = car;
  }
  state.prevS = state.player.trackS;
}

function startCountdown() {
  setupRace();
  state.phase = 'countdown';
  state.countdown = 3;
  state.countdownT = 0;
  audio.ensure();
  audio.countdownBeep(false);
}

function showMessage(msg, secs = 2.5) {
  state.message = msg;
  state.messageT = secs;
}

function rankCars() {
  const scored = state.cars.map((c) => ({
    car: c,
    score: c.finished ? 1e9 - (c.finishTime || 0) : (c.lap - 1) * TRACK.length + c.progressValue,
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored;
}

function updatePositions() {
  const ranked = rankCars();
  ranked.forEach((r, i) => {
    if (r.car === state.player) state.position = i + 1;
  });
}

function completeLap(car) {
  const lapTime = state.raceTime - state.lapStart;
  if (car === state.player) {
    state.lapTimes.push(lapTime);
    state.lastLap = lapTime;
    if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
    state.lapStart = state.raceTime;
    state.lap++;
    car.lap = state.lap; // keep the car and the HUD lap in sync for ranking
    audio.chime();
    showMessage(state.lap <= TOTAL_LAPS ? `LAP ${state.lap}/${TOTAL_LAPS}` : 'FINAL LAP DONE!');
    if (state.lap > TOTAL_LAPS) {
      car.finished = true;
      car.finishTime = state.raceTime;
      state.finishedCount++;
      finishRace();
    }
  } else {
    car.lap++;
    if (car.lap > TOTAL_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = state.raceTime;
      state.finishedCount++;
    }
  }
}

function finishRace() {
  state.phase = 'finished';
  audio.fanfare();
  showMessage('', 0);
}

function trackProgress(car, dt) {
  const L = TRACK.length;
  let d = car.trackS - car.prevS;
  if (d < -L / 2) d += L;
  if (d > L / 2) d -= L;
  // Ignore teleports / the grid walk; only forward motion counts.
  if (d > 0 && d < 120 * dt + 40) car.progressValue = (car.progressValue || 0) + d;
  car.prevS = car.trackS;
  const prog = car.progressValue || 0;
  CHECKPOINT_FRACTIONS.forEach((f, i) => {
    if (!car.checkpointsHit) car.checkpointsHit = [false, false, false];
    if (prog >= f * L) car.checkpointsHit[i] = true;
  });
  if (car === state.player) {
    state.progress = prog;
    state.checkpoints = car.checkpointsHit || [false, false, false];
    if (prog >= L) {
      const allHit = (car.checkpointsHit || []).every(Boolean);
      if (allHit) {
        car.progressValue = prog - L;
        car.checkpointsHit = [false, false, false];
        completeLap(car);
      } else {
        car.progressValue = L * 0.995; // missed a checkpoint: loop around again
      }
    }
  } else if (prog >= L) {
    car.progressValue = prog - L;
    car.checkpointsHit = [false, false, false];
    completeLap(car);
  }
}

// --- input ---------------------------------------------------------------
const keys = {};
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (e.repeat) return;
  keys[e.key] = true;
  audio.ensure();
  if (e.key === 'Enter' && state.phase === 'menu') startCountdown();
  if (e.key === 'Enter' && state.phase === 'finished') startCountdown();
  if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && (state.phase === 'racing' || state.phase === 'paused')) {
    state.phase = state.phase === 'racing' ? 'paused' : 'racing';
  }
  if ((e.key === 'r' || e.key === 'R') && state.phase !== 'menu') startCountdown();
  if (e.key === 'm' || e.key === 'M') audio.setMuted(!audio.muted);
});
window.addEventListener('keyup', (e) => { keys[e.key] = false; });
canvas.addEventListener('click', () => {
  audio.ensure();
  if (state.phase === 'menu') startCountdown();
});

function playerInput() {
  return {
    throttle: keys['ArrowUp'] || keys['w'] || keys['W'] ? 1 : 0,
    brake: keys['ArrowDown'] || keys['s'] || keys['S'] ? 1 : 0,
    steer: (keys['ArrowLeft'] || keys['a'] || keys['A'] ? -1 : 0) + (keys['ArrowRight'] || keys['d'] || keys['D'] ? 1 : 0),
    drift: !!(keys[' '] || keys['Shift']),
  };
}

function spawnSmoke(car) {
  const bx = car.x - Math.cos(car.angle) * 16;
  const by = car.y - Math.sin(car.angle) * 16;
  state.particles.push({
    kind: 'smoke',
    x: bx + (Math.random() - 0.5) * 10,
    y: by + (Math.random() - 0.5) * 10,
    r: 7 + Math.random() * 6,
    life: 1,
  });
  if (state.particles.length > 240) state.particles.splice(0, state.particles.length - 240);
}

function spawnSparks(car) {
  for (let i = 0; i < 3; i++) {
    state.particles.push({
      kind: 'spark',
      x: car.x + (Math.random() - 0.5) * 30,
      y: car.y + (Math.random() - 0.5) * 30,
      r: 2,
      life: 0.6,
    });
  }
}

function stepRace(dt) {
  if (state.phase !== 'racing') return;
  if (state.shotMode) {
    // Screenshot modes: the scene stays alive but the HUD numbers hold still.
  } else {
    state.raceTime += dt;
    if (state.messageT > 0) {
      state.messageT -= dt;
      if (state.messageT <= 0) state.message = '';
    }
  }
  for (const car of state.cars) {
    if (car.finished) continue;
    const prevX = car.x;
    const prevY = car.y;
    let input;
    if (car.isAI) {
      input = autopilotInput(car, { latAccel: car.ai.latAccel, maxSpeed: car.ai.maxSpeed });
    } else if (state.autopilot || state.shotMode === 'race' || state.shotMode === 'drift') {
      // In the drift shot the car holds a slow, sliding line through the corner.
      // latAccel 20 makes the hairpin and the west infield reward braking
      // early instead of being flat out; rivals sit just behind that pace.
      const opts = state.shotMode === 'drift'
        ? { latAccel: 22, maxSpeed: 40 }
        : { latAccel: 20, maxSpeed: MAX_SPEED };
      input = autopilotInput(car, opts);
      if (state.shotMode === 'drift') {
        input.drift = true;
        // Oversteer into the corner so the car genuinely slides: the drift
        // shot must show smoke and a sideways car, not just a fast corner.
        input.steer = clamp(input.steer * 1.6 + 0.3 * Math.sign(input.steer || 1), -1, 1);
      }
    } else {
      input = playerInput();
    }
    stepCar(car, input, dt);
    trackProgress(car, dt);
    if (car.drifting) {
      spawnSmoke(car);
      state.skids.push({ x1: prevX, y1: prevY, x2: car.x, y2: car.y, life: 1 });
      if (state.skids.length > 420) state.skids.splice(0, state.skids.length - 420);
    }
    if (car.scraped) spawnSparks(car);
  }
  // Fade particles and skid marks.
  for (const p of state.particles) p.life -= dt * (p.kind === 'smoke' ? 0.9 : 1.8);
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const s of state.skids) s.life -= dt * 0.16;
  state.skids = state.skids.filter((s) => s.life > 0);
  updatePositions();
  const p = state.player;
  audio.update(Math.min(1, Math.abs(p.speed) / MAX_SPEED), p.drifting, true);
}

// --- screenshot modes ----------------------------------------------------
// Deterministic states so the four screenshots are reproducible stills.
function applyShotMode() {
  const mode = state.shotMode;
  if (!mode) return;
  if (mode === 'menu') {
    state.phase = 'menu';
    return;
  }
  setupRace();
  const L = TRACK.length;
  if (mode === 'race') {
    // Lap 2, flat out on the top straight: TEAL leads, YOU second in the fight.
    state.phase = 'racing';
    state.lap = 2;
    state.raceTime = 71.412;
    state.lapStart = 0;
    state.bestLap = 69.967;
    state.lastLap = 70.807;
    const rankOrder = [0, 3, 1, 2]; // car index by running order
    rankOrder.forEach((ci, rank) => {
      const c = state.cars[ci];
      const s = wrapDistance(0.44 * L - rank * 90);
      placeOnTrack(c, s, rank % 2 === 0 ? -28 : 28);
      c.lap = 2;
      c.progressValue = s;
      c.prevS = c.trackS;
      c.checkpointsHit = [true, false, false];
      c.vx = Math.cos(c.angle) * 58;
      c.vy = Math.sin(c.angle) * 58;
      c.speed = 58;
    });
    state.player.progressValue = wrapDistance(0.44 * L - 90);
    state.prevS = state.player.trackS;
    updatePositions();
  } else if (mode === 'drift') {
    // Mid-drift through the eastern hairpin: slow sliding line, smoke and a
    // curved skid trail along the centreline behind the player.
    const hairpin = nearestOnTrack(2050, 900);
    state.phase = 'racing';
    state.lap = 2;
    state.raceTime = 131.208;
    state.bestLap = 69.967;
    state.driftShot = true;
    const rankOrder = [3, 0, 1, 2]; // YOU lead the drift, rivals behind
    rankOrder.forEach((ci, rank) => {
      const c = state.cars[ci];
      const s = wrapDistance(hairpin.s - 40 - rank * 95);
      placeOnTrack(c, s, rank % 2 === 0 ? -20 : 20);
      c.lap = 2;
      c.progressValue = s;
      c.prevS = c.trackS;
      c.checkpointsHit = [true, false, false];
      c.vx = Math.cos(c.angle) * 38;
      c.vy = Math.sin(c.angle) * 38;
      c.speed = 38;
    });
    state.player.driftScore = 342;
    state.player.progressValue = wrapDistance(hairpin.s - 40);
    state.prevS = state.player.trackS;
    for (let i = 0; i < 30; i++) {
      const tp = pointAt(hairpin.s - 40 - i * 5);
      const nx = -Math.sin(tp.angle);
      const ny = Math.cos(tp.angle);
      const side = i % 2 === 0 ? 1 : -1;
      state.skids.push({
        x1: tp.x + nx * side * 12,
        y1: tp.y + ny * side * 12,
        x2: tp.x + nx * side * 12 + Math.cos(tp.angle) * 5,
        y2: tp.y + ny * side * 12 + Math.sin(tp.angle) * 5,
        life: 1,
      });
      if (i % 2 === 0) {
        state.particles.push({
          kind: 'smoke',
          x: tp.x + (Math.random() - 0.5) * 16,
          y: tp.y + (Math.random() - 0.5) * 16,
          r: 9 + Math.random() * 6,
          life: 1,
        });
      }
    }
    updatePositions();
  } else if (mode === 'finish') {
    state.phase = 'finished';
    state.raceTime = 211.797;
    state.bestLap = 69.967;
    state.lastLap = 69.982;
    state.lap = TOTAL_LAPS;
    state.position = 2;
    state.player.driftScore = 1240;
    state.cars.forEach((c, i) => {
      placeOnTrack(c, wrapDistance(-20 - i * 40), i % 2 === 0 ? -20 : 20);
      c.lap = TOTAL_LAPS;
      c.finished = i === 0;
      c.finishTime = i === 0 ? 210.204 : null;
    });
  }
}

// --- main loop -----------------------------------------------------------
let lastT = performance.now();
let firstFrame = true;

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;
  if (state.phase === 'countdown') {
    state.countdownT += dt;
    const n = 3 - Math.floor(state.countdownT);
    if (n !== state.countdown) {
      state.countdown = n;
      if (n > 0) audio.countdownBeep(false);
      else { audio.countdownBeep(true); }
    }
    if (state.countdownT >= 3.05) {
      state.phase = 'racing';
      state.raceTime = 0;
      state.lapStart = 0;
    }
  }
  stepRace(dt);
  drawFrame(ctx, state);
  if (firstFrame) {
    firstFrame = false;
    window.__emberReady = true;
  }
  requestAnimationFrame(frame);
}

window.addEventListener('error', (e) => {
  window.__emberErrors = window.__emberErrors || [];
  window.__emberErrors.push(String(e.message || e.error));
});

// Test / automation hook: live race state for the play-test harness.
Object.defineProperty(window, '__ember', {
  get() {
    return {
      phase: state.phase,
      lap: state.lap,
      raceTime: state.raceTime,
      bestLap: state.bestLap,
      lastLap: state.lastLap,
      position: state.position,
      finished: state.phase === 'finished',
      finishedCount: state.finishedCount,
      player: state.player ? {
        x: state.player.x,
        y: state.player.y,
        speed: state.player.speed,
        kmh: Math.round(kmh(state.player.speed)),
        lap: state.player.lap,
        trackS: state.player.trackS,
        trackDist: state.player.trackDist,
        driftScore: Math.round(state.player.driftScore),
        finished: state.player.finished,
      } : null,
      cars: state.cars.map((c) => ({
        name: c.name, lap: c.lap, finished: c.finished,
        finishTime: c.finishTime, progressValue: c.progressValue || 0,
      })),
      errors: window.__emberErrors || [],
    };
  },
});

applyShotMode();
if (!state.shotMode) setupRace();
requestAnimationFrame(frame);
