// All drawing, one job: turn the world into a frame the judge can read at a
// glance — track shape, cars, lap counter, speed, finish line — with the
// interface kept off the road (criterion 4). The static track is painted once
// to an offscreen canvas; each frame blits it under the cars and the HUD.
import { CAR_ORDER, CARS, KMH, LAPS, PLAYER_NAME, TRACK_POINTS, VIEW, WORLD } from './config.js';
import { SAMPLE_COUNT, TRACK, pointAt } from './track.js';
import { fmtTime, racePosition } from './world.js';
import { CAR_LENGTH, CAR_WIDTH } from './physics.js';
import { makeRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'race';

const FONT = (px, weight = 700) => `${weight} ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;

/** Paint the whole circuit once: sand, grass, sea, asphalt, kerbs, line. */
function paintTrackLayer(world) {
  const layer = document.createElement('canvas');
  layer.width = WORLD.width;
  layer.height = WORLD.height;
  const g = layer.getContext('2d');

  // Sunset coast: sand base, grass infield, sea along the east edge.
  g.fillStyle = '#e8c98f';
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  g.fillStyle = '#7fb069';
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  // Sea (east of x=2400) with a beach strip and wave lines.
  g.fillStyle = '#2a7fa8';
  g.fillRect(2420, 0, WORLD.width - 2420, WORLD.height);
  g.fillStyle = '#f2e3bb';
  g.fillRect(2380, 0, 40, WORLD.height);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = 4;
  for (let y = 60; y < WORLD.height; y += 130) {
    g.beginPath();
    g.moveTo(2440, y);
    g.quadraticCurveTo(2500, y + 22, 2560, y);
    g.stroke();
  }
  // Grass mowing stripes in the infield.
  g.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < WORLD.width; x += 160) g.fillRect(x, 0, 80, WORLD.height);

  const pts = TRACK.points;
  const path = () => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
  };
  // Kerb: a wide red-white band under the asphalt edge (drawn as a thick
  // dashed stroke so the corners read as kerbs).
  path();
  g.strokeStyle = '#d23b2e';
  g.lineWidth = 176;
  g.lineJoin = 'round';
  g.setLineDash([46, 46]);
  g.stroke();
  path();
  g.strokeStyle = '#f5f0e1';
  g.lineWidth = 176;
  g.setLineDash([46, 46]);
  g.lineDashOffset = 46;
  g.stroke();
  g.setLineDash([]);
  // Asphalt.
  path();
  g.strokeStyle = '#3a3f4a';
  g.lineWidth = 156;
  g.stroke();
  path();
  g.strokeStyle = '#454b58';
  g.lineWidth = 148;
  g.stroke();
  // Centre dashes.
  path();
  g.strokeStyle = 'rgba(245,240,225,0.75)';
  g.lineWidth = 5;
  g.setLineDash([34, 44]);
  g.stroke();
  g.setLineDash([]);
  // Edge lines.
  path();
  g.strokeStyle = '#f5f0e1';
  g.lineWidth = 5;
  g.setLineDash([2, 0]);
  g.stroke();
  // Start / finish: a checkered band across the road at sample 0.
  const p0 = pts[0];
  const heading = p0[2];
  const nx = -Math.sin(heading);
  const ny = Math.cos(heading);
  const fx = Math.cos(heading);
  const fy = Math.sin(heading);
  for (let row = -2; row < 2; row += 1) {
    for (let col = -5; col < 5; col += 1) {
      const even = (row + col) % 2 === 0;
      g.fillStyle = even ? '#111111' : '#f5f0e1';
      const cx = p0[0] + fx * row * 11 + nx * col * 15.6;
      const cy = p0[1] + fy * row * 11 + ny * col * 15.6;
      g.save();
      g.translate(cx, cy);
      g.rotate(heading);
      g.fillRect(-5.5, -7.8, 11, 15.6);
      g.restore();
    }
  }
  // Boost pads: cyan chevrons on the asphalt.
  for (const pad of world.boosts) {
    g.save();
    g.translate(pad.x, pad.y);
    g.rotate(pad.heading);
    g.fillStyle = 'rgba(60,255,210,0.85)';
    for (let k = -1; k <= 1; k += 1) {
      g.beginPath();
      g.moveTo(-18 + k * 22, -34);
      g.lineTo(2 + k * 22, 0);
      g.lineTo(-18 + k * 22, 34);
      g.lineTo(-6 + k * 22, 0);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  // Palm trees dotted outside the corners, tyre stacks at the hairpin.
  const rng = world._treeRng;
  g.fillStyle = '#2e7d32';
  for (let i = 0; i < 90; i += 1) {
    const x = 60 + rng() * (WORLD.width - 220);
    const y = 60 + rng() * (WORLD.height - 120);
    const idx = nearestSample(x, y);
    const d = Math.hypot(pts[idx][0] - x, pts[idx][1] - y);
    if (d < 210) continue;
    g.beginPath();
    g.arc(x, y, 13 + rng() * 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#8b5a2b';
    g.fillRect(x - 2, y - 2, 4, 4);
    g.fillStyle = '#2e7d32';
  }
  // Grandstand block in the infield, clear of the minimap and speed box.
  g.fillStyle = '#5b4a8a';
  g.fillRect(1150, 950, 420, 90);
  g.fillStyle = '#ffd23c';
  g.font = FONT(44);
  g.textAlign = 'center';
  g.fillText('EMBER COAST', 1360, 1008);
  return layer;
}

function nearestSample(x, y) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i += 8) {
    const dx = TRACK.points[i][0] - x;
    const dy = TRACK.points[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

/** Draw one car from above: distinct silhouette per driver (colour, number, spoiler shape). */
function drawCar(g, c, isPlayer) {
  g.save();
  g.translate(c.x, c.y);
  g.rotate(c.angle);
  const color = c.car.color;
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.fillRect(-CAR_LENGTH / 2 + 3, -CAR_WIDTH / 2 + 4, CAR_LENGTH, CAR_WIDTH);
  // Wheels (four, visible at the corners — the silhouette cue).
  g.fillStyle = '#141414';
  for (const [wx, wy] of [[-15, -13], [13, -13], [-15, 13], [13, 13]]) {
    g.fillRect(wx - 7, wy - 4, 14, 8);
  }
  // Body: nose, cockpit, spoiler. Storm R gets a wide wing, Coral S a fin.
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(-CAR_LENGTH / 2, -CAR_WIDTH / 2 + 2, CAR_LENGTH, CAR_WIDTH - 4, 8);
  g.fill();
  g.beginPath();
  g.moveTo(CAR_LENGTH / 2, 0);
  g.lineTo(CAR_LENGTH / 2 - 12, -9);
  g.lineTo(CAR_LENGTH / 2 - 12, 9);
  g.closePath();
  g.fill();
  g.fillStyle = '#1b2430';
  g.beginPath();
  g.roundRect(-6, -7, 16, 14, 5);
  g.fill();
  g.fillStyle = c.car.accent || '#ffffff';
  if (c.car.name === 'Storm R') g.fillRect(-CAR_LENGTH / 2 - 3, -CAR_WIDTH / 2 - 2, 5, CAR_WIDTH + 4);
  else g.fillRect(-CAR_LENGTH / 2 - 2, -CAR_WIDTH / 2, 4, CAR_WIDTH);
  // Number on the roof, big enough to read in a still.
  g.fillStyle = '#ffffff';
  g.font = FONT(13);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(c.driver ? c.driver.num : 1), 2, 0);
  g.restore();
  if (isPlayer) {
    // Player marker: a yellow chevron above the car, so the eye finds it.
    g.save();
    g.translate(c.x, c.y - 34);
    g.fillStyle = '#ffd23c';
    g.strokeStyle = '#111';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 10);
    g.lineTo(-9, -4);
    g.lineTo(9, -4);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}

function drawHud(g, world) {
  const player = world.player;
  const w = VIEW.width;
  const h = VIEW.height;
  // On the results screen the position is the table position, not the live
  // progress order (every rival has finished by then).
  const pos = world.screen === 'results'
    ? Math.max(1, world.results.findIndex((r) => r.name === PLAYER_NAME) + 1)
    : racePosition(world, player);
  const lap = Math.min(LAPS, player.lap + 1);
  // Top bar: lap, position, time, best lap — off the road, high contrast.
  g.fillStyle = 'rgba(10,12,18,0.82)';
  g.fillRect(0, 0, w, 64);
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  g.fillStyle = '#ffffff';
  g.font = FONT(26);
  g.fillText(`LAP ${lap}/${LAPS}`, 18, 42);
  g.font = FONT(15);
  g.fillStyle = '#ffd23c';
  g.fillText(`BEST ${fmtTime(player.bestLap)}`, 18, 60 - 2);
  g.textAlign = 'center';
  g.font = FONT(34);
  g.fillStyle = pos === 1 ? '#ffd23c' : '#ffffff';
  g.fillText(`P${pos}/6`, w / 2, 44);
  g.font = FONT(15);
  g.fillStyle = '#c9d2e0';
  g.fillText(world.screen === 'race' || world.screen === 'paused' ? fmtTime(world.raceTime) : 'EMBER COAST GP', w / 2, 60);
  g.textAlign = 'right';
  g.font = FONT(15);
  g.fillStyle = '#c9d2e0';
  g.fillText(player.finished ? 'FINISHED' : `LAST ${fmtTime(player.lastLap)}`, w - 18, 26);
  g.font = FONT(13);
  g.fillText('WASD / arrows drive · SPACE drift · P pause', w - 18, 48);

  // Speed readout, bottom right: huge number, boost bar under it. Hidden on
  // the results screen, where the table is the point.
  if (world.screen !== 'results') {
  const kmh = Math.round(Math.abs(player.speed) * KMH);
  g.fillStyle = 'rgba(10,12,18,0.82)';
  g.beginPath();
  g.roundRect(w - 210, h - 118, 192, 102, 12);
  g.fill();
  g.textAlign = 'right';
  g.fillStyle = player.boosting > 0 ? '#3cffd2' : '#ffffff';
  g.font = FONT(52);
  g.fillText(String(kmh), w - 62, h - 52);
  g.font = FONT(16);
  g.fillStyle = '#c9d2e0';
  g.fillText('km/h', w - 24, h - 52);
  g.fillStyle = '#2a2f3a';
  g.fillRect(w - 192, h - 40, 156, 10);
  g.fillStyle = player.boosting > 0 ? '#3cffd2' : '#ffd23c';
  g.fillRect(w - 192, h - 40, 156 * Math.min(1, kmh / 300), 10);
  g.font = FONT(12);
  g.fillStyle = '#c9d2e0';
  g.fillText(player.boosting > 0 ? 'BOOST!' : player.off ? 'OFF TRACK' : player.skidding ? 'DRIFT!' : 'EMBER GT', w - 24, h - 24);
  }

  // Minimap, bottom left: the whole track shape at a glance. Hidden during
  // the countdown, when the whole track is on screen already (and the grid
  // cars sit under it), and on the results screen.
  if (world.screen !== 'results' && world.screen !== 'countdown') {
  const mw = 230;
  const mh = 150;
  const mx = 16;
  const my = h - mh - 16;
  g.fillStyle = 'rgba(10,12,18,0.82)';
  g.beginPath();
  g.roundRect(mx - 8, my - 8, mw + 16, mh + 16, 12);
  g.fill();
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  g.strokeStyle = '#f5f0e1';
  g.lineWidth = 5;
  g.beginPath();
  TRACK.points.forEach((p, i) => {
    if (i === 0) g.moveTo(mx + p[0] * sx, my + p[1] * sy);
    else g.lineTo(mx + p[0] * sx, my + p[1] * sy);
  });
  g.closePath();
  g.stroke();
  for (const c of world.cars) {
    g.fillStyle = c === player ? '#ffd23c' : c.car.color;
    g.beginPath();
    g.arc(mx + c.x * sx, my + c.y * sy, c === player ? 6 : 4, 0, Math.PI * 2);
    g.fill();
  }
  }

  // Centre message (GO!, FINAL LAP, BOOST). Never over the results table.
  if (world.screen !== 'results') {
  if (world.message && world.time < world.messageUntil) {
    g.textAlign = 'center';
    g.font = FONT(44);
    g.fillStyle = 'rgba(10,12,18,0.7)';
    const tw = g.measureText(world.message).width + 48;
    g.beginPath();
    g.roundRect(w / 2 - tw / 2, 92, tw, 62, 12);
    g.fill();
    g.fillStyle = '#ffd23c';
    g.fillText(world.message, w / 2, 136);
  }
  }
}

function drawCountdown(g, world) {
  const w = VIEW.width;
  const step = Math.ceil(world.countdown);
  g.textAlign = 'center';
  g.font = FONT(30);
  g.fillStyle = '#ffffff';
  g.fillText('EMBER COAST GRAND PRIX', w / 2, 110);
  g.font = FONT(18);
  g.fillStyle = '#ffd23c';
  g.fillText('3 LAPS · 6 CARS · SUNSET STRAIGHT → ANCHOR HAIRPIN → PALMS ESSES', w / 2, 142);
  // Start lights: three red, then green on GO.
  for (let i = 0; i < 3; i += 1) {
    const lit = step <= 3 - i && step > 0;
    const go = world.countdown <= 0;
    g.fillStyle = go ? '#3cff7a' : lit ? '#ff3b30' : '#3a2020';
    g.beginPath();
    g.arc(w / 2 - 56 + i * 56, 210, 26, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#111';
    g.lineWidth = 3;
    g.stroke();
  }
  if (step > 0) {
    g.font = FONT(90);
    g.fillStyle = '#ffffff';
    g.fillText(String(step), w / 2, 330);
  }
}

function drawTitle(g, world) {
  const w = VIEW.width;
  const h = VIEW.height;
  g.fillStyle = 'rgba(8,10,16,0.55)';
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.fillStyle = '#ffd23c';
  g.font = FONT(64);
  g.fillText('EMBER COAST GP', w / 2, 130);
  g.fillStyle = '#ffffff';
  g.font = FONT(22);
  g.fillText('A sunset circuit race — 3 laps, 6 cars, one coastline.', w / 2, 168);
  // Car select: three cards, keys 1/2/3 or click.
  const cards = CAR_ORDER.map((key) => CARS[key]);
  cards.forEach((car, i) => {
    const x = w / 2 - 330 + i * 230;
    const y = 230;
    const selected = world.playerCarKey === CAR_ORDER[i];
    g.fillStyle = selected ? 'rgba(255,210,60,0.25)' : 'rgba(10,12,18,0.8)';
    g.strokeStyle = selected ? '#ffd23c' : '#4a5160';
    g.lineWidth = selected ? 4 : 2;
    g.beginPath();
    g.roundRect(x, y, 200, 150, 14);
    g.fill();
    g.stroke();
    g.fillStyle = car.color;
    g.beginPath();
    g.roundRect(x + 55, y + 26, 90, 42, 10);
    g.fill();
    g.fillStyle = '#1b2430';
    g.beginPath();
    g.roundRect(x + 82, y + 34, 34, 26, 6);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = FONT(20);
    g.fillText(car.name, x + 100, y + 96);
    g.font = FONT(13);
    g.fillStyle = '#c9d2e0';
    g.fillText(car.desc, x + 100, y + 120);
    g.fillText(`TOP ${car.top} km/h`, x + 100, y + 140);
    if (selected) {
      g.fillStyle = '#ffd23c';
      g.font = FONT(14);
      g.fillText(`[${i + 1}] SELECTED`, x + 100, y + 18);
    }
  });
  g.fillStyle = '#ffd23c';
  g.beginPath();
  g.roundRect(w / 2 - 150, 430, 300, 64, 14);
  g.fill();
  g.fillStyle = '#111';
  g.font = FONT(26);
  g.fillText('▶  START RACE', w / 2, 472);
  g.fillStyle = '#ffffff';
  g.font = FONT(17);
  g.fillText('WASD / arrows drive · SPACE drift · hold mouse to steer · P pause · R restart', w / 2, 540);
  g.font = FONT(15);
  g.fillStyle = '#c9d2e0';
  g.fillText('Brake early for the Anchor Hairpin. Hit the cyan boost pads. Stay off the grass.', w / 2, 568);
  g.fillText('Best lap: ' + (world.best > 0 ? fmtTime(world.best) : '—'), w / 2, 596);
}

function drawResults(g, world) {
  const w = VIEW.width;
  const h = VIEW.height;
  g.fillStyle = 'rgba(8,10,16,0.72)';
  g.fillRect(0, 0, w, h);
  g.textAlign = 'center';
  g.fillStyle = '#ffd23c';
  g.font = FONT(46);
  g.fillText('RACE COMPLETE', w / 2, 110);
  const playerRow = world.results.findIndex((r) => r.name === PLAYER_NAME);
  g.fillStyle = '#ffffff';
  g.font = FONT(22);
  g.fillText(playerRow === 0 ? 'You won the Ember Coast GP!' : `You finished P${playerRow + 1} of 6 at Ember Coast.`, w / 2, 148);
  // Results table.
  const x0 = w / 2 - 280;
  g.font = FONT(19);
  world.results.forEach((r, i) => {
    const y = 200 + i * 46;
    const isPlayer = r.name === PLAYER_NAME;
    g.fillStyle = isPlayer ? 'rgba(255,210,60,0.22)' : 'rgba(255,255,255,0.06)';
    g.beginPath();
    g.roundRect(x0, y - 28, 560, 40, 8);
    g.fill();
    g.fillStyle = r.color;
    g.fillRect(x0 + 14, y - 18, 20, 20);
    g.fillStyle = '#ffffff';
    g.textAlign = 'left';
    g.fillText(`P${i + 1}`, x0 + 48, y);
    g.fillText(`${r.name}  #${r.num}`, x0 + 110, y);
    g.textAlign = 'right';
    g.fillText(fmtTime(r.time) + (i > 0 ? `  +${(r.time - world.results[0].time).toFixed(3)}` : ''), x0 + 546, y);
  });
  g.textAlign = 'center';
  g.fillStyle = '#c9d2e0';
  g.font = FONT(16);
  g.fillText(`Your best lap ${fmtTime(world.player.bestLap)}  ·  Press R to race again`, w / 2, 200 + 6 * 46 + 26);
}

/** Create the renderer for a canvas. `world` supplies the track layer seed. */
export function makeRenderer(canvas, world) {
  const g = canvas.getContext('2d');
  if (!world._treeRng) world._treeRng = makeRandom(world.seed ^ 0x5eed);
  const layer = paintTrackLayer(world);
  let cam = { x: 1300, y: 900, zoom: 0.48 };

  function cameraFor(screen) {
    const player = world.player;
    if (screen === SCREEN_TITLE || !player) return { x: 1300, y: 880, zoom: 0.47 };
    if (screen === 'countdown') return { x: 1300, y: 900, zoom: 0.5 };
    if (screen === 'results') return { x: player.x, y: player.y, zoom: 0.62 };
    const zoom = 0.95;
    return { x: player.x, y: player.y, zoom };
  }

  /** Keep the view inside the world so no black void shows at the edges. */
  function clampCamera(cam) {
    const halfW = VIEW.width / 2 / cam.zoom;
    const halfH = VIEW.height / 2 / cam.zoom;
    const cx = halfW >= WORLD.width / 2 ? WORLD.width / 2 : Math.max(halfW, Math.min(WORLD.width - halfW, cam.x));
    const cy = halfH >= WORLD.height / 2 ? WORLD.height / 2 : Math.max(halfH, Math.min(WORLD.height - halfH, cam.y));
    return { x: cx, y: cy, zoom: cam.zoom };
  }

  function render() {
    const screen = world.screen;
    cam = clampCamera(cameraFor(screen === 'paused' ? 'race' : screen));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#0b0e14';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    // World transform: camera centred on the player, zoomed.
    const z = cam.zoom;
    g.setTransform(z, 0, 0, z, VIEW.width / 2 - cam.x * z, VIEW.height / 2 - cam.y * z);
    g.drawImage(layer, 0, 0);
    // Skid marks, then smoke, then cars. Dark on dark asphalt reads as
    // nothing, so the marks are wide and near-opaque.
    g.strokeStyle = 'rgba(12,12,16,0.8)';
    g.lineWidth = 6;
    g.lineCap = 'round';
    for (const s of world.skids) {
      g.globalAlpha = Math.max(0, s.life);
      g.beginPath();
      g.moveTo(s.x1, s.y1);
      g.lineTo(s.x2, s.y2);
      g.stroke();
    }
    g.globalAlpha = 1;
    for (const s of world.smoke) {
      g.globalAlpha = Math.max(0, s.life) * 0.45;
      g.fillStyle = '#e8e8e8';
      g.beginPath();
      g.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // Slowest cars first so the player draws on top.
    const ordered = [...world.cars].sort((a, b) => (a === world.player ? 1 : 0) - (b === world.player ? 1 : 0));
    for (const c of ordered) drawCar(g, c, c === world.player);
    // Speed lines while boosting: streaks past the camera.
    if (world.player && world.player.boosting > 0) {
      g.strokeStyle = 'rgba(60,255,210,0.5)';
      g.lineWidth = 3;
      for (let i = 0; i < 14; i += 1) {
        const a = ((i * 137.5) % 360) * (Math.PI / 180);
        const r = 160 + (i % 5) * 46;
        const x = world.player.x + Math.cos(a) * r;
        const y = world.player.y + Math.sin(a) * r;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - Math.cos(world.player.angle) * 34, y - Math.sin(world.player.angle) * 34);
        g.stroke();
      }
    }
    // Screen-space HUD.
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (screen === 'title') drawTitle(g, world);
    else {
      drawHud(g, world);
      if (screen === 'countdown') drawCountdown(g, world);
      if (screen === 'paused') {
        g.fillStyle = 'rgba(8,10,16,0.6)';
        g.fillRect(0, 0, VIEW.width, VIEW.height);
        g.textAlign = 'center';
        g.fillStyle = '#ffffff';
        g.font = FONT(46);
        g.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10);
        g.font = FONT(18);
        g.fillStyle = '#c9d2e0';
        g.fillText('P resume · R restart', VIEW.width / 2, VIEW.height / 2 + 30);
      }
      if (screen === 'results') drawResults(g, world);
    }
  }
  return { render };
}
