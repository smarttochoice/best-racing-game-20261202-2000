// The race itself: states, laps, timing, results, skid marks and smoke.
// World owns the cars and the clock; render draws them; main drives the loop.
import { BOOST_PADS, CAR_ORDER, CARS, LAPS, PLAYER_NAME, RIVALS, STEP } from './config.js';
import { gridSlot, nearestIndex, pointAt } from './track.js';
import { checkBoost, collide, makeCar, stepCar } from './physics.js';
import { carAhead, driveAI } from './ai.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_RESULTS = 'results';

function fmtTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export function makeWorld(seed) {
  return {
    seed,
    screen: SCREEN_TITLE,
    time: 0,
    raceTime: 0,
    countdown: 0,
    countStep: -1,
    cars: [],
    player: null,
    playerCarKey: 'ember',
    skids: [], // {x1,y1,x2,y2,life}
    smoke: [], // {x,y,vx,vy,life,size}
    results: [],
    message: '',
    messageUntil: 0,
    best: 0,
    boosts: [],
    muted: false,
  };
}

/** Boost pad world positions, computed once from the track. */
export function boostPadPositions() {
  return BOOST_PADS.map((b) => {
    const p = pointAt(b.u);
    const nx = -Math.sin(p.heading);
    const ny = Math.cos(p.heading);
    return { x: p.x + nx * 78 * b.side, y: p.y + ny * 78 * b.side, heading: p.heading };
  });
}

export function startRace(world, random) {
  world.cars = [];
  world.skids = [];
  world.smoke = [];
  world.results = [];
  world.raceTime = 0;
  world.time = 0;
  const playerCar = CARS[world.playerCarKey];
  const order = [0, 1, 2, 3, 4, 5];
  // Shuffle the grid (seeded): the player rarely starts on pole.
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const cars = [];
  for (let slot = 0; slot < 6; slot += 1) {
    const who = order[slot];
    if (who === 0) {
      const c = makeCar(playerCar, null, slot);
      cars.push(c);
      world.player = c;
    } else {
      const rival = RIVALS[who - 1];
      const rivalCar = CARS[CAR_ORDER[(who + slot) % 3]];
      const c = makeCar(rivalCar, rival, slot);
      c.car = { ...rivalCar, color: rival.color };
      cars.push(c);
    }
    const s = gridSlot(slot);
    cars[cars.length - 1].x = s.x;
    cars[cars.length - 1].y = s.y;
    cars[cars.length - 1].angle = s.heading;
    // Progress is in samples (720 per lap): read it from the car's real spot
    // on the road, a few samples behind the line — never from the grid slot.
    const idx = nearestIndex(s.x, s.y, 0);
    cars[cars.length - 1].trackIndex = idx;
    cars[cars.length - 1]._lastIndex = idx;
    cars[cars.length - 1].progress = idx > 360 ? idx - 720 : idx;
  }
  world.cars = cars;
  world.boosts = boostPadPositions();
  world.screen = SCREEN_COUNTDOWN;
  world.countdown = 3.6;
  world.countStep = 4;
  world.message = '';
}

/** Position of `car` in the field (1..6) by progress. */
export function racePosition(world, car) {
  let pos = 1;
  for (const other of world.cars) {
    if (other !== car && (other.finished || other.progress > car.progress)) pos += 1;
  }
  return pos;
}

function showMessage(world, text, seconds) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

function addSkid(world, c) {
  const rearX = c.x - Math.cos(c.angle) * 20;
  const rearY = c.y - Math.sin(c.angle) * 20;
  const px = -Math.sin(c.angle);
  const py = Math.cos(c.angle);
  for (const side of [-9, 9]) {
    world.skids.push({
      x1: rearX + px * side, y1: rearY + py * side,
      x2: rearX + px * side - Math.cos(c.angle) * c.speed * STEP * 1.2,
      y2: rearY + py * side - Math.sin(c.angle) * c.speed * STEP * 1.2,
      life: 1,
    });
  }
  if (world.skids.length > 900) world.skids.splice(0, world.skids.length - 900);
}

function addSmoke(world, c, random) {
  world.smoke.push({
    x: c.x - Math.cos(c.angle) * 22 + (random() - 0.5) * 14,
    y: c.y - Math.sin(c.angle) * 22 + (random() - 0.5) * 14,
    vx: (random() - 0.5) * 18, vy: (random() - 0.5) * 18 - 8,
    life: 1, size: 9 + random() * 10,
  });
  if (world.smoke.length > 220) world.smoke.splice(0, world.smoke.length - 220);
}

function finishCar(world, car) {
  car.finished = true;
  car.finishTime = world.raceTime;
  world.results.push({ name: car.driver ? car.driver.name : PLAYER_NAME, num: car.driver ? car.driver.num : 1, color: car.car.color, time: car.finishTime, bestLap: car.bestLap });
  if (car === world.player) {
    showMessage(world, racePosition(world, car) === 1 ? '🏁 YOU WIN!' : `🏁 FINISH — P${racePosition(world, car)}`, 4);
  }
}

/** One fixed step of the race. `input` is the player's driving input. */
export function stepWorld(world, input, random, audio) {
  world.time += STEP;
  if (world.screen === SCREEN_COUNTDOWN) {
    world.countdown -= STEP;
    const step = Math.ceil(world.countdown);
    if (step !== world.countStep && step >= 0) {
      world.countStep = step;
      if (audio) audio.count(step === 0);
    }
    if (world.countdown <= 0) {
      world.screen = SCREEN_RACE;
      world.raceTime = 0;
      for (const c of world.cars) c.lapStart = 0;
      showMessage(world, 'GO!', 1.2);
      if (audio) audio.count(true);
    }
    return;
  }
  if (world.screen !== SCREEN_RACE) return;
  world.raceTime += STEP;

  const player = world.player;
  // Player.
  const pInput = player.finished ? { throttle: 0.4, steer: 0, handbrake: false } : input;
  stepCar(player, pInput, world.raceTime, random);
  if (checkBoost(player, world.boosts, random)) {
    showMessage(world, 'BOOST!', 0.9);
    if (audio) audio.boost();
  }
  // Rivals.
  for (const c of world.cars) {
    if (c === player) continue;
    const ahead = carAhead(c, world.cars);
    const ai = driveAI(c, c.driver, ahead, player.progress);
    stepCar(c, ai, world.raceTime, random);
    checkBoost(c, world.boosts, random);
  }
  // Car-to-car contact.
  for (let i = 0; i < world.cars.length; i += 1) {
    for (let j = i + 1; j < world.cars.length; j += 1) collide(world.cars[i], world.cars[j]);
  }
  // Laps, timing, effects.
  for (const c of world.cars) {
    const lap = Math.floor(c.progress / 720);
    if (lap > c.lap && !c.finished) {
      const lapTime = world.raceTime - c.lapStart;
      c.lastLap = lapTime;
      if (!c.bestLap || lapTime < c.bestLap) c.bestLap = lapTime;
      c.lap = lap;
      c.lapStart = world.raceTime;
      if (c === player) {
        if (lap >= LAPS) finishCar(world, c);
        else showMessage(world, lap === LAPS - 1 ? 'FINAL LAP!' : `LAP ${lap + 1}/${LAPS}`, 1.6);
      } else if (lap >= LAPS) finishCar(world, c);
    }
    if (c.skidding) addSkid(world, c);
    if (c.smoke > 0.3) addSmoke(world, c, random);
  }
  for (const s of world.skids) s.life -= STEP * 0.12;
  world.skids = world.skids.filter((s) => s.life > 0);
  for (const s of world.smoke) { s.life -= STEP * 0.9; s.x += s.vx * STEP; s.y += s.vy * STEP; s.size += 14 * STEP; }
  world.smoke = world.smoke.filter((s) => s.life > 0);

  // The race ends when the player finishes: either every car has a time and
  // the table is complete, or the stragglers get an estimated time from
  // their progress, so the table is full.
  if (player.finished && world.screen === SCREEN_RACE) {
    if (world.cars.every((c) => c.finished)) {
      world.results.sort((a, b) => a.time - b.time);
      world.screen = SCREEN_RESULTS;
      if (audio) audio.finish();
    } else if (world.raceTime - player.finishTime > 2.5) {
      for (const c of world.cars.filter((x) => !x.finished)) {
        const gap = (720 * LAPS - c.progress) / 720;
        c.finishTime = player.finishTime + Math.max(0.5, gap * 24);
        c.finished = true;
        world.results.push({ name: c.driver.name, num: c.driver.num, color: c.car.color, time: c.finishTime, bestLap: c.bestLap });
      }
      world.results.sort((a, b) => a.time - b.time);
      world.screen = SCREEN_RESULTS;
      if (audio) audio.finish();
    }
  }
}

export { fmtTime };
