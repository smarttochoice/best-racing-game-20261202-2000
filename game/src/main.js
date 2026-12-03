// Boot and the frame loop. Title screen (pick a car, start), countdown,
// race, pause, results — plus the ?shot= scenes, which stage a screenshot
// deterministically and render one frame. No network, no assets.
import { CAR_ORDER, STEP, VIEW } from './config.js';
import { makeRandom } from './random.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { makeRenderer } from './render.js';
import { SCREEN_COUNTDOWN, SCREEN_PAUSED, SCREEN_RACE, SCREEN_RESULTS, SCREEN_TITLE, makeWorld, startRace, stepWorld } from './world.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
const random = makeRandom(seed);
const world = makeWorld(seed);
const input = makeInput(canvas);
const audio = makeAudio();
const renderer = makeRenderer(canvas, world);

function announce(text) {
  if (status) status.textContent = text;
}

function start() {
  audio.unlock();
  startRace(world, random);
  announce('Race started. Three laps at Ember Coast.');
}

if (shot) {
  // Screenshot mode: stage the scene, render one frame, stop. The page
  // exposes window.__shotReady so the capture script knows when to shoot.
  stageShot(shot, world, random);
  renderer.render();
  window.__shotReady = true;
} else {
  // Title screen over the track, cars parked on the grid for the backdrop.
  startRace(world, random);
  world.screen = SCREEN_TITLE;
  let acc = 0;
  let last = performance.now();
  let lastAnnounce = '';

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    // Title-screen car select and start.
    if (world.screen === SCREEN_TITLE) {
      for (let i = 0; i < 3; i += 1) {
        if (input.take(String(i + 1))) world.playerCarKey = CAR_ORDER[i];
      }
      const keyStart = input.take(' ') || input.take('Enter');
      const clicked = input.take('click');
      if (keyStart || clicked) {
        // A click only starts when it lands on the START button.
        const onButton = input.clickX !== undefined
          && input.clickX >= VIEW.width / 2 - 150 && input.clickX <= VIEW.width / 2 + 150
          && input.clickY >= 430 && input.clickY <= 494;
        if (keyStart || onButton) start();
        else {
          // A click on a car card picks that car.
          for (let i = 0; i < 3; i += 1) {
            const x = VIEW.width / 2 - 330 + i * 230;
            if (input.clickX >= x && input.clickX <= x + 200 && input.clickY >= 230 && input.clickY <= 380) {
              world.playerCarKey = CAR_ORDER[i];
            }
          }
        }
      }
      input.clearPressed();
    } else {
      // In-race keys.
      if (input.take('p') || input.take('P')) {
        if (world.screen === SCREEN_RACE) world.screen = SCREEN_PAUSED;
        else if (world.screen === SCREEN_PAUSED) world.screen = SCREEN_RACE;
      }
      if (input.take('r') || input.take('R')) start();
      if (input.take('m') || input.take('M')) audio.toggleMute();
      if (input.take(' ')) { /* Space is the handbrake; handled by poll. */ }
      if (world.screen === SCREEN_RESULTS && (input.take('Enter') || input.take('click'))) start();
      input.clearPressed();
    }
    // Fixed-step simulation.
    while (acc >= STEP) {
      acc -= STEP;
      if (world.screen === SCREEN_COUNTDOWN || world.screen === SCREEN_RACE) {
        const drive = input.poll(() => VIEW.width / 2);
        stepWorld(world, drive, random, audio);
        audio.update(Math.abs(world.player.speed) * 3.6, world.player.skidding, world.screen === SCREEN_RACE);
      }
    }
    // Screen-reader status, only when it changes.
    let text = '';
    if (world.screen === SCREEN_RACE && world.player) {
      const lap = Math.min(3, world.player.lap + 1);
      text = `Lap ${lap} of 3, ${Math.round(Math.abs(world.player.speed) * 3.6)} kilometres per hour.`;
    } else if (world.screen === SCREEN_RESULTS) text = 'Race complete.';
    else if (world.screen === SCREEN_TITLE) text = 'Ember Coast Grand Prix. Choose a car and start the race.';
    if (text && text !== lastAnnounce) { announce(text); lastAnnounce = text; }
    renderer.render();
  }
  requestAnimationFrame(frame);
}
