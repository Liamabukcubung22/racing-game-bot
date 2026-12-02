// Aurora Ridge Circuit: the track itself. A closed Catmull-Rom loop through
// twelve control points: a long start straight, a tight eastern hairpin, a
// fast top straight and a western S-curve section. Everything the cars and
// the renderer need — centerline samples, distances, checkpoints, decor —
// is built once here from a seed, so the circuit never changes shape.

import { mulberry32, rangeRandom } from './random.js';

export const WORLD_W = 2600;
export const WORLD_H = 1700;
export const TRACK_HALF = 55;

const CONTROL = [
  [300, 1350], [700, 1350], [1500, 1350], [2100, 1300],
  [2350, 1050], [2250, 700], [2000, 450], [1500, 350],
  [1100, 380], [800, 550], [650, 850], [450, 1100],
];

const SAMPLES_PER_SEGMENT = 18;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function sampleCenterline() {
  const points = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      points.push({ x, y, angle: 0, dist: 0, curve: 0 });
    }
  }
  // Tangent angle and distance along the loop for every sample.
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.dist = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  // Signed curvature per sample, from the turn between neighbouring tangents.
  for (let i = 0; i < points.length; i++) {
    const prev = points[(i - 1 + points.length) % points.length];
    const next = points[(i + 1) % points.length];
    let turn = next.angle - prev.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    points[i].curve = turn;
  }
  return { points, length: total };
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function distanceToTrack(points, x, y) {
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const d = distanceToSegment(x, y, a.x, a.y, b.x, b.y);
    if (d < best) best = d;
  }
  return best;
}

function buildDecor(points, random) {
  const trees = [];
  const bushes = [];
  let guard = 0;
  while (trees.length < 90 && guard < 4000) {
    guard++;
    const x = rangeRandom(random, 60, WORLD_W - 60);
    const y = rangeRandom(random, 60, WORLD_H - 60);
    if (distanceToTrack(points, x, y) < TRACK_HALF + 55) continue;
    // Keep the lake and the main straight clear.
    if (x > 240 && x < 620 && y > 210 && y < 560) continue;
    trees.push({ x, y, r: rangeRandom(random, 13, 22), shade: random() });
  }
  guard = 0;
  while (bushes.length < 70 && guard < 3000) {
    guard++;
    const x = rangeRandom(random, 40, WORLD_W - 40);
    const y = rangeRandom(random, 40, WORLD_H - 40);
    if (distanceToTrack(points, x, y) < TRACK_HALF + 30) continue;
    bushes.push({ x, y, r: rangeRandom(random, 5, 9), shade: random() });
  }
  return {
    trees,
    bushes,
    lake: { x: 420, y: 380, rx: 150, ry: 110 },
    stands: [
      { x: 950, y: 1445, w: 320, h: 46 },
      { x: 1450, y: 1445, w: 320, h: 46 },
    ],
    tyreStacks: [
      { x: 2380, y: 1010 }, { x: 2400, y: 1090 }, { x: 2310, y: 950 },
      { x: 420, y: 1290 }, { x: 2120, y: 1230 },
    ],
  };
}

export function buildTrack(seed) {
  const random = mulberry32(seed);
  const { points, length } = sampleCenterline();
  const decor = buildDecor(points, random);
  return {
    points,
    length,
    decor,
    checkpoints: [0.25 * length, 0.5 * length, 0.75 * length],
    start: { x: points[0].x, y: points[0].y, angle: points[0].angle },
  };
}

// Interpolated centerline point at a distance along the loop (wraps around).
export function pointAtDistance(track, dist) {
  const { points, length } = track;
  let d = ((dist % length) + length) % length;
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (points[mid].dist <= d) lo = mid;
    else hi = mid - 1;
  }
  const a = points[lo];
  const b = points[(lo + 1) % points.length];
  const span = (b.dist - a.dist + length) % length || 1;
  const t = Math.min(1, Math.max(0, (d - a.dist) / span));
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    angle: a.angle,
    curve: a.curve,
  };
}

// Nearest centerline sample to a world position: distance along the track,
// signed lateral offset (positive = left of the driving direction) and the
// sample index. A full scan is cheap: the loop holds a few hundred samples.
export function nearestOnTrack(track, x, y) {
  const { points, length } = track;
  let bestIndex = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < points.length; i++) {
    const dx = x - points[i].x;
    const dy = y - points[i].y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIndex = i;
    }
  }
  const p = points[bestIndex];
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  const lateral = (x - p.x) * nx + (y - p.y) * ny;
  return { dist: p.dist, lateral, index: bestIndex, length };
}

// Starting grid slot: two columns behind the start line, staggered rows.
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2 === 0 ? -1 : 1;
  const base = pointAtDistance(track, -30 - row * 62);
  const nx = -Math.sin(base.angle);
  const ny = Math.cos(base.angle);
  return {
    x: base.x + nx * col * 27,
    y: base.y + ny * col * 27,
    angle: base.angle,
  };
}
