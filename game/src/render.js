// render.js — Ember Coast GP top-down sunset rendering: coast, track, cars,
// minimap and HUD. Everything is drawn on one canvas, no image assets.

import { WORLD_WIDTH, WORLD_HEIGHT, TRACK, TRACK_HALF_WIDTH, GRANDSTAND, PIT_BUILDING, DECOR, TOTAL_LAPS, pointAt, curvatureAt } from './world.js';
import { kmh, MAX_SPEED } from './physics.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '800') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(20,8,4,0.85)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function trackPath(ctx) {
  const pts = TRACK.points;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function drawGround(ctx, cam) {
  // Warm sand everywhere; the sea owns the far west strip and the south bay.
  const g = ctx.createLinearGradient(0, cam.y - 400, 0, cam.y + 400);
  g.addColorStop(0, '#e8b06a');
  g.addColorStop(0.55, '#dfa05c');
  g.addColorStop(1, '#d18f4e');
  ctx.fillStyle = g;
  ctx.fillRect(cam.x - 700, cam.y - 450, 1400, 900);
  // Sea: deep dusk blue with an ember horizon glint.
  const sea = ctx.createLinearGradient(cam.x - 700, 0, cam.x - 60, 0);
  sea.addColorStop(0, '#27407c');
  sea.addColorStop(0.7, '#3c4d84');
  sea.addColorStop(1, '#e8703a');
  ctx.fillStyle = sea;
  ctx.fillRect(cam.x - 700, cam.y - 450, Math.max(0, 205 - (cam.x - 700)), 900);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const wy = cam.y - 360 + i * 170 + Math.sin(cam.x * 0.01 + i) * 8;
    ctx.beginPath();
    ctx.moveTo(cam.x - 700, wy);
    ctx.bezierCurveTo(cam.x - 520, wy + 14, cam.x - 380, wy - 14, 200, wy + 6);
    ctx.stroke();
  }
  // Sun low over the sea, west.
  const sunX = 120;
  const sunY = 430;
  const sun = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  sun.addColorStop(0, 'rgba(255,214,120,0.95)');
  sun.addColorStop(0.35, 'rgba(255,140,60,0.55)');
  sun.addColorStop(1, 'rgba(255,110,40,0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd678';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrack(ctx) {
  // Asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx);
  ctx.strokeStyle = '#3b3b46';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = '#444450';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 14;
  ctx.stroke();
  // Edge lines: a narrower second asphalt pass leaves a dark ring at the edges.
  trackPath(ctx);
  ctx.strokeStyle = '#f5e9c8';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  ctx.stroke();
  trackPath(ctx);
  ctx.strokeStyle = '#3b3b46';
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 8;
  ctx.stroke();
  // Centre dashes.
  ctx.setLineDash([26, 30]);
  trackPath(ctx);
  ctx.strokeStyle = 'rgba(245,233,200,0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white curbs on the tight corners: ticks on both edges where the
  // road bends hardest, alternating colour along the corner.
  const pts = TRACK.points;
  for (let i = 0; i < pts.length; i += 4) {
    if (curvatureAt(TRACK.cum[i]) < 0.0028) continue;
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const tl = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const tx = (q.x - p.x) / tl;
    const ty = (q.y - p.y) / tl;
    const nx = -ty;
    const ny = tx;
    for (const side of [-1, 1]) {
      ctx.fillStyle = (Math.floor(i / 4) % 2 === 0) ? '#c0392b' : '#f8f8f8';
      ctx.save();
      ctx.translate(p.x + nx * side * (TRACK_HALF_WIDTH - 3), p.y + ny * side * (TRACK_HALF_WIDTH - 3));
      ctx.rotate(Math.atan2(ty, tx));
      ctx.fillRect(-9, -4.5, 18, 9);
      ctx.restore();
    }
  }
  // Start / finish line: a checkered band across the road at s = 0.
  const s0 = pointAt(0);
  const tx0 = Math.cos(s0.angle);
  const ty0 = Math.sin(s0.angle);
  const nx0 = -Math.sin(s0.angle);
  const ny0 = Math.cos(s0.angle);
  const cell = 11;
  for (let r = -5; r < 5; r++) {
    for (let c = -1; c < 2; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8f8f8' : '#151515';
      ctx.fillRect(
        s0.x + nx0 * r * cell + tx0 * c * cell - cell / 2,
        s0.y + ny0 * r * cell + ty0 * c * cell - cell / 2,
        cell, cell,
      );
    }
  }
  // Start gantry posts.
  ctx.fillStyle = '#22222c';
  ctx.fillRect(s0.x + nx0 * (TRACK_HALF_WIDTH + 6) - 4, s0.y + ny0 * (TRACK_HALF_WIDTH + 6) - 4, 8, 8);
  ctx.fillRect(s0.x - nx0 * (TRACK_HALF_WIDTH + 6) - 4, s0.y - ny0 * (TRACK_HALF_WIDTH + 6) - 4, 8, 8);
}

function drawDecor(ctx) {
  // Tyre stacks.
  for (const t of DECOR.tyres) {
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath(); ctx.arc(t.x, t.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e2e38';
    ctx.beginPath(); ctx.arc(t.x, t.y, 6, 0, Math.PI * 2); ctx.fill();
  }
  // Palms: trunk + four long fronds, long sunset shadows.
  for (const p of DECOR.palms) {
    ctx.strokeStyle = 'rgba(60,20,8,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x + 26, p.y + 10);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + 8);
    ctx.lineTo(p.x, p.y - 4);
    ctx.stroke();
    ctx.fillStyle = '#2f7d3a';
    for (let k = 0; k < 4; k++) {
      const a = p.lean + (k / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(a) * p.r * 0.8, p.y - 4 + Math.sin(a) * p.r * 0.6, p.r * 1.25, p.r * 0.38, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3f9a4a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4, p.r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pit building on the infield, north of the start straight.
  const pit = PIT_BUILDING;
  ctx.fillStyle = 'rgba(60,20,8,0.30)';
  ctx.fillRect(pit.x - pit.w / 2 + 10, pit.y - pit.h / 2 + 12, pit.w, pit.h);
  ctx.fillStyle = '#37415e';
  roundRect(ctx, pit.x - pit.w / 2, pit.y - pit.h / 2, pit.w, pit.h, 6);
  ctx.fill();
  ctx.fillStyle = '#ff5a1f';
  roundRect(ctx, pit.x - pit.w / 2, pit.y - pit.h / 2, pit.w, 18, 6);
  ctx.fill();
  text(ctx, 'PITS', pit.x, pit.y - pit.h / 2 + 13, 12, '#fff', 'center', '800');
  ctx.fillStyle = '#1c1c22';
  for (let d = 0; d < 3; d++) {
    ctx.fillRect(pit.x - pit.w / 2 + 14 + d * 46, pit.y + 2, 34, pit.h - 16);
  }
  // Grandstand in the infield: roof, tiers and a speckled crowd.
  const gs = GRANDSTAND;
  ctx.fillStyle = 'rgba(60,20,8,0.30)';
  ctx.fillRect(gs.x - gs.w / 2 + 14, gs.y - gs.h / 2 + 16, gs.w, gs.h);
  ctx.fillStyle = '#5b3a6e';
  roundRect(ctx, gs.x - gs.w / 2, gs.y - gs.h / 2, gs.w, gs.h, 8);
  ctx.fill();
  ctx.fillStyle = '#e8703a';
  roundRect(ctx, gs.x - gs.w / 2, gs.y - gs.h / 2, gs.w, 20, 8);
  ctx.fill();
  text(ctx, 'EMBER COAST', gs.x, gs.y - gs.h / 2 + 15, 13, '#fff', 'center', '800');
  const crowd = ['#ffd23e', '#19b5a6', '#f8f8f8', '#ff5a1f', '#7a5cff', '#2ecc71'];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 18; c++) {
      ctx.fillStyle = crowd[(r * 18 + c * 5) % crowd.length];
      ctx.beginPath();
      ctx.arc(gs.x - gs.w / 2 + 12 + c * 12, gs.y - gs.h / 2 + 34 + r * 18, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSkids(ctx, skids) {
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.strokeStyle = `rgba(15,15,18,${0.55 * s.life})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
}

function drawParticles(ctx, parts) {
  for (const p of parts) {
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(230,225,215,${0.5 * p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1.6 - p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(255,200,80,${p.life})`;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
  }
}

function drawCar(ctx, car) {
  const slip = car.slip || 0;
  const bodyAngle = car.angle + (car.drifting ? Math.sign(car.steer || 1) * Math.min(0.5, slip) : 0);
  // Shadow, stretched by the low sun.
  ctx.fillStyle = 'rgba(40,12,4,0.35)';
  ctx.beginPath();
  ctx.ellipse(car.x + 14, car.y + 8, 26, 12, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(bodyAngle);
  // Wheels.
  ctx.fillStyle = '#14141a';
  ctx.fillRect(-16, -13, 10, 6);
  ctx.fillRect(-16, 7, 10, 6);
  ctx.fillRect(8, -13, 10, 6);
  ctx.fillRect(8, 7, 10, 6);
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -21, -10, 42, 20, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-4, -10, 7, 20);
  // Nose + windshield.
  ctx.fillStyle = '#20242e';
  roundRect(ctx, 6, -8, 9, 16, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillRect(-19, -7, 3, 14);
  // Number.
  ctx.fillStyle = '#fff';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.num ?? 1), -9, 0);
  ctx.restore();
  // Player marker.
  if (!car.isAI) {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(car.x, car.y, 30 + Math.sin(Date.now() / 280) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawMinimap(ctx, cars, player) {
  const mw = 236;
  const mh = 156;
  const mx = VIEW_W - mw - 18;
  const my = 18;
  ctx.fillStyle = 'rgba(12,8,20,0.72)';
  roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 12, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const sx = mw / WORLD_WIDTH;
  const sy = mh / WORLD_HEIGHT;
  ctx.strokeStyle = '#f5e9c8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  TRACK.points.forEach((p, i) => {
    const X = mx + p.x * sx;
    const Y = my + p.y * sy;
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  });
  ctx.closePath();
  ctx.stroke();
  // Grandstand marker on the minimap.
  ctx.fillStyle = '#e8703a';
  ctx.fillRect(mx + GRANDSTAND.x * sx - 3, my + GRANDSTAND.y * sy - 3, 6, 6);
  for (const c of cars) {
    ctx.fillStyle = c === player ? '#ffd23e' : c.color;
    ctx.beginPath();
    ctx.arc(mx + c.x * sx, my + c.y * sy, c === player ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  text(ctx, 'EMBER COAST', mx + mw / 2, my + mh + 24, 11, '#ffd9a0', 'center', '700');
}

function drawHUD(ctx, s) {
  const p = s.player;
  // Top-left race block.
  text(ctx, `LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 24, 52, 34, '#fff');
  text(ctx, `P${s.position}/4   ${formatTime(s.raceTime)}`, 24, 88, 22, '#ffe9b0');
  text(ctx, `BEST ${s.bestLap ? formatTime(s.bestLap) : '--:--.---'}`, 24, 116, 18, '#ffd9a0');
  if (s.lastLap) text(ctx, `LAST ${formatTime(s.lastLap)}`, 24, 140, 18, '#ffd9a0');
  // Bottom-right speed.
  const speed = Math.round(kmh(p.speed));
  text(ctx, `${speed}`, VIEW_W - 24, VIEW_H - 56, 64, '#fff', 'right');
  text(ctx, 'km/h', VIEW_W - 24, VIEW_H - 26, 20, '#ffe9b0', 'right');
  const barW = 220;
  ctx.fillStyle = 'rgba(12,8,20,0.6)';
  roundRect(ctx, VIEW_W - 24 - barW, VIEW_H - 18, barW, 10, 5);
  ctx.fill();
  ctx.fillStyle = speed > 220 ? '#ff5a1f' : '#ffd23e';
  roundRect(ctx, VIEW_W - 24 - barW, VIEW_H - 18, barW * Math.min(1, Math.abs(p.speed) / MAX_SPEED), 10, 5);
  ctx.fill();
  // Bottom-left drift score.
  if (p.driftScore > 0) {
    text(ctx, `DRIFT +${Math.round(p.driftScore)}`, 24, VIEW_H - 30, 26, p.drifting ? '#ffd23e' : '#fff');
    if (p.drifting) text(ctx, 'DRIFT!', 24, VIEW_H - 62, 20, '#ff9a3c');
  }
  if (p.offTrack) text(ctx, 'OFF TRACK — SLOW', VIEW_W / 2, 64, 22, '#ff9a3c', 'center');
  if (s.message) text(ctx, s.message, VIEW_W / 2, VIEW_H - 96, 24, '#fff', 'center');
  text(ctx, 'P pause   M sound   R restart', 24, VIEW_H - 8, 13, 'rgba(255,233,176,0.75)');
  drawMinimap(ctx, s.cars, p);
}

export function formatTime(t) {
  if (t == null || !isFinite(t)) return '--:--.---';
  const m = Math.floor(t / 60);
  const sec = t - m * 60;
  return `${m}:${sec < 10 ? '0' : ''}${sec.toFixed(3)}`;
}

function drawMenu(ctx, s) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#2b1b4d');
  g.addColorStop(0.45, '#a83c5e');
  g.addColorStop(0.75, '#e8703a');
  g.addColorStop(1, '#f7b733');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd678';
  ctx.beginPath();
  ctx.arc(VIEW_W - 160, 120, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,120,50,0.35)';
  ctx.beginPath();
  ctx.arc(VIEW_W - 160, 120, 100, 0, Math.PI * 2);
  ctx.fill();
  // Sea band.
  ctx.fillStyle = '#27407c';
  ctx.fillRect(0, 470, VIEW_W, 250);
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 500 + i * 52);
    ctx.bezierCurveTo(320, 490 + i * 52, 700, 512 + i * 52, VIEW_W, 500 + i * 52);
    ctx.stroke();
  }
  text(ctx, 'EMBER COAST GP', VIEW_W / 2, 190, 84, '#fff', 'center');
  text(ctx, 'SUNSET CIRCUIT  •  3 LAPS  •  4 CARS', VIEW_W / 2, 236, 24, '#ffe9b0', 'center');
  text(ctx, 'A top-down coastal racer at golden hour. Brake early, drift the hairpin,', VIEW_W / 2, 300, 20, '#fff', 'center');
  text(ctx, 'and chase the sunset to the chequered flag.', VIEW_W / 2, 328, 20, '#fff', 'center');
  // Start button.
  ctx.fillStyle = '#ff5a1f';
  roundRect(ctx, VIEW_W / 2 - 170, 380, 340, 64, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, 'START RACE  —  ENTER', VIEW_W / 2, 422, 26, '#fff', 'center');
  text(ctx, '↑/W accelerate    ↓/S brake    ←/→ steer    SPACE drift    P pause', VIEW_W / 2, 500, 18, '#ffe9b0', 'center');
  text(ctx, 'Best lap wins the coast. No network, no downloads — just driving.', VIEW_W / 2, 660, 15, 'rgba(255,233,176,0.85)', 'center');
}

function drawCountdown(ctx, n) {
  ctx.fillStyle = 'rgba(12,8,20,0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, n > 0 ? String(n) : 'GO!', VIEW_W / 2, VIEW_H / 2 + 40, 150, n > 0 ? '#ffd23e' : '#7CFC9A', 'center');
  text(ctx, 'EMBER COAST GP — LAP 1/3', VIEW_W / 2, VIEW_H / 2 + 110, 24, '#fff', 'center');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(12,8,20,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2, 72, '#fff', 'center');
  text(ctx, 'Press P to keep racing', VIEW_W / 2, VIEW_H / 2 + 48, 22, '#ffe9b0', 'center');
}

function drawFinish(ctx, s) {
  ctx.fillStyle = 'rgba(12,8,20,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const p = s.player;
  text(ctx, 'FINISH!', VIEW_W / 2, 200, 84, '#ffd23e', 'center');
  text(ctx, `You finished P${s.position} of 4 at Ember Coast`, VIEW_W / 2, 256, 26, '#fff', 'center');
  text(ctx, `TOTAL  ${formatTime(s.raceTime)}`, VIEW_W / 2, 330, 30, '#fff', 'center');
  text(ctx, `BEST LAP  ${s.bestLap ? formatTime(s.bestLap) : '--:--.---'}`, VIEW_W / 2, 372, 26, '#ffe9b0', 'center');
  text(ctx, `DRIFT SCORE  +${Math.round(p.driftScore)}`, VIEW_W / 2, 410, 26, '#ffe9b0', 'center');
  text(ctx, 'Press R to race again', VIEW_W / 2, 480, 22, '#fff', 'center');
}

// Main entry: draws the whole frame for the current game state.
export function drawFrame(ctx, s) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (s.phase === 'menu') {
    drawMenu(ctx, s);
    return;
  }
  const zoom = 1.35;
  const camX = s.player.x;
  const camY = s.player.y;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  const cam = { x: camX, y: camY };
  drawGround(ctx, cam);
  drawTrack(ctx);
  drawDecor(ctx);
  drawSkids(ctx, s.skids);
  drawParticles(ctx, s.particles);
  const ordered = [...s.cars].sort((a, b) => (a.isAI ? 1 : 0) - (b.isAI ? 1 : 0));
  for (const c of ordered) drawCar(ctx, c);
  ctx.restore();
  drawHUD(ctx, s);
  if (s.phase === 'countdown') drawCountdown(ctx, s.countdown);
  if (s.phase === 'paused') drawPaused(ctx);
  if (s.phase === 'finished') drawFinish(ctx, s);
}
