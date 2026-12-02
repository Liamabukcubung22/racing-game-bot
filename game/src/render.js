// Drawing the world: grass and lake, the asphalt ribbon with kerbs and
// centre dashes, the start line, trees and stands, then the cars, their
// smoke and skid marks, and the corner minimap.

import { TRACK_HALF, WORLD_W, WORLD_H } from './track.js';

function drawTrackPath(ctx, points, half) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.lineWidth = half * 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function renderWorld(ctx, race, view) {
  const { track } = race;
  const { points, decor } = track;
  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.zoom, view.zoom);

  // Grass.
  ctx.fillStyle = '#4a7c3a';
  ctx.fillRect(view.left - 40, view.top - 40, view.width + 80, view.height + 80);
  // Mown stripes.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = -400; x < WORLD_W + 400; x += 320) {
    ctx.fillRect(x, view.top - 40, 160, view.height + 80);
  }
  // Lake.
  ctx.fillStyle = '#3f7fb8';
  ctx.beginPath();
  ctx.ellipse(decor.lake.x, decor.lake.y, decor.lake.rx, decor.lake.ry, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.ellipse(decor.lake.x - 40, decor.lake.y - 30, 55, 18, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Bushes.
  for (const b of decor.bushes) {
    ctx.fillStyle = b.shade > 0.5 ? '#3c6e31' : '#548a42';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Asphalt: a wide dark ribbon, then the road surface, then kerbs where
  // the track bends and dashes down the middle.
  ctx.strokeStyle = '#2b2f36';
  drawTrackPath(ctx, points, TRACK_HALF + 7);
  ctx.strokeStyle = '#3d434e';
  drawTrackPath(ctx, points, TRACK_HALF);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 30]);
  drawTrackPath(ctx, points, 0);
  ctx.setLineDash([]);
  // Kerbs on the corners: red/white blocks along the outer edge.
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (Math.abs(p.curve) < 0.045) continue;
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const side = p.curve > 0 ? 1 : -1;
    ctx.fillStyle = Math.floor(i / 3) % 2 === 0 ? '#d8443c' : '#f2ede2';
    ctx.fillRect(p.x + nx * side * (TRACK_HALF - 2) - 4, p.y + ny * side * (TRACK_HALF - 2) - 4, 8, 8);
  }
  // Direction arrows on the straights.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < points.length; i += 28) {
    const p = points[i];
    if (Math.abs(p.curve) > 0.02) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -9);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Start / finish: a checkered band across the road.
  const s = track.start;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
      ctx.fillRect(-7 + r * 7, -TRACK_HALF + c * (TRACK_HALF * 2 / 8), 7, TRACK_HALF * 2 / 8);
    }
  }
  ctx.restore();

  // Grandstands and tyre stacks.
  for (const stand of decor.stands) {
    ctx.fillStyle = '#8d97a8';
    ctx.fillRect(stand.x, stand.y, stand.w, stand.h);
    ctx.fillStyle = '#6d7686';
    for (let i = 0; i < 5; i++) ctx.fillRect(stand.x + 8, stand.y + 6 + i * 8, stand.w - 16, 4);
    ctx.fillStyle = '#e8b64c';
    ctx.fillRect(stand.x, stand.y - 6, stand.w, 6);
  }
  for (const stack of decor.tyreStacks) {
    ctx.fillStyle = '#1d2126';
    ctx.beginPath();
    ctx.arc(stack.x, stack.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a3f47';
    ctx.beginPath();
    ctx.arc(stack.x, stack.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Trees.
  for (const t of decor.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(t.x + 4, t.y + 5, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.shade > 0.5 ? '#2f6b2a' : '#3f8340';
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Skid marks, fading.
  for (const mark of race.skids) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.globalAlpha = mark.alpha * 0.55;
    ctx.fillStyle = '#14161a';
    ctx.fillRect(-11, -8, 22, 3.5);
    ctx.fillRect(-11, 5, 22, 3.5);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // Cars, slowest first so the leader draws on top.
  const cars = [...race.cars].sort((a, b) => a.totalProgress - b.totalProgress);
  for (const entry of cars) entry.car.draw(ctx);

  // Smoke puffs.
  for (const puff of race.particles) {
    ctx.globalAlpha = puff.alpha * 0.4;
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

export function renderMinimap(ctx, race, x, y, w, h) {
  const { points } = race.track;
  const scale = Math.min(w / WORLD_W, h / WORLD_H);
  const ox = x + (w - WORLD_W * scale) / 2;
  const oy = y + (h - WORLD_H * scale) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 6, y - 6, w + 12, h + 12);
  ctx.beginPath();
  ctx.moveTo(ox + points[0].x * scale, oy + points[0].y * scale);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(ox + points[i].x * scale, oy + points[i].y * scale);
  }
  ctx.closePath();
  ctx.strokeStyle = '#9aa3b2';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const entry of race.cars) {
    ctx.fillStyle = entry.car.color;
    ctx.beginPath();
    ctx.arc(ox + entry.car.x * scale, oy + entry.car.y * scale, entry.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (entry.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}
