// Sunset Grand Prix — the circuit. One job: the track shape, its samples,
// checkpoints, and drawing the ground, asphalt, kerbs and scenery.
import { CONFIG } from './config.js';

// Control points of the loop, clockwise. The shape is a lopsided ring with a
// tight hairpin at the top-left, a fast S through the middle-right and a long
// home straight along the bottom, so each corner asks for different braking.
const CONTROL = [
  [430, 1450], [400, 950], [470, 520], [760, 330], [1180, 300],
  [1560, 340], [1900, 520], [2140, 820], [2180, 1120], [1980, 1380],
  [1640, 1520], [1280, 1500], [1010, 1330], [900, 1080], [760, 1180],
  [620, 1420],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const n = CONTROL.length;
  const samples = [];
  const perSeg = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < perSeg; s++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / perSeg);
      samples.push({ x, y, angle: 0, dist: 0 });
    }
  }
  // Tangent angles and cumulative distance along the loop.
  let total = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.dist = total;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const length = total;
  // Checkpoints: 8 gates a lap; a lap only counts when they are all passed
  // in order, so cutting a corner cannot skip the lap.
  const checkpoints = [];
  for (let k = 0; k < 8; k++) {
    checkpoints.push(Math.floor((k / 8) * samples.length));
  }
  // Scenery: deterministic trees, rocks and grandstand blocks off the track.
  const rand = (() => {
    let s = 1337;
    return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  })();
  const trees = [];
  const grandstands = [];
  for (let i = 0; i < 90; i++) {
    const x = 60 + rand() * (CONFIG.worldWidth - 120);
    const y = 60 + rand() * (CONFIG.worldHeight - 120);
    if (distanceToTrack(x, y, samples) < CONFIG.trackWidth * 0.95) continue;
    trees.push({ x, y, r: 12 + rand() * 14, hue: 96 + rand() * 40 });
  }
  // Grandstands hug the home straight (bottom) and the hairpin.
  grandstands.push({ x: 1050, y: 1620, w: 420, h: 46, rows: 4 });
  grandstands.push({ x: 620, y: 240, w: 300, h: 40, rows: 3 });
  return { samples, length, checkpoints, trees, grandstands, startIndex: 0 };
}

export function distanceToTrack(x, y, samples) {
  let best = Infinity;
  // Coarse scan: samples are dense, every 8th is enough for scenery checks.
  for (let i = 0; i < samples.length; i += 8) {
    const dx = x - samples[i].x, dy = y - samples[i].y;
    const d = dx * dx + dy * dy;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}

// Nearest sample index to (x, y), searched in a window around a hint index.
export function nearestSample(track, x, y, hint) {
  const m = track.samples.length;
  let best = hint, bestD = Infinity;
  for (let k = -40; k <= 40; k++) {
    const i = (((hint + k) % m) + m) % m;
    const s = track.samples[i];
    const dx = x - s.x, dy = y - s.y, d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport / shot setup), fall back to a full scan.
  if (bestD > 220 * 220) {
    for (let i = 0; i < m; i++) {
      const s = track.samples[i];
      const dx = x - s.x, dy = y - s.y, d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

// Signed lateral offset from the centreline at a sample: + is left of travel.
export function lateralOffset(track, sampleIndex, x, y) {
  const s = track.samples[sampleIndex];
  const dx = x - s.x, dy = y - s.y;
  const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
  return dx * nx + dy * ny;
}

export function drawTrack(ctx, track, camera) {
  const { x: cx, y: cy, scale } = camera;
  const W = CONFIG.worldWidth, H = CONFIG.worldHeight;
  // Ground: late-afternoon grass with mown stripes.
  ctx.fillStyle = '#5d8a3c';
  ctx.fillRect(cx, cy, W * scale, H * scale);
  ctx.fillStyle = '#557f37';
  const stripe = 160 * scale;
  for (let i = 0; i < 12; i++) {
    if (i % 2) continue;
    ctx.fillRect(cx, cy + i * stripe, W * scale, stripe);
  }
  // Dirt runoff ring just outside the asphalt.
  drawLoop(ctx, track, cx, cy, scale, CONFIG.trackWidth / 2 + 26, '#8a6b45');
  // Asphalt.
  drawLoop(ctx, track, cx, cy, scale, CONFIG.trackWidth / 2, '#3a3f4a');
  // Centre dashed line.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 3 * scale;
  ctx.setLineDash([26 * scale, 30 * scale]);
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = cx + s.x * scale, py = cy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  // Kerbs: red/white blocks on the outside of the two tightest corners.
  drawKerbs(ctx, track, cx, cy, scale);
  // Start / finish line: checkered band across the asphalt at sample 0.
  drawFinishLine(ctx, track, cx, cy, scale);
  // Scenery.
  for (const g of track.grandstands) drawGrandstand(ctx, g, cx, cy, scale);
  for (const t of track.trees) drawTree(ctx, t, cx, cy, scale);
}

function drawLoop(ctx, track, cx, cy, scale, halfWidth, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = halfWidth * 2 * scale;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = cx + s.x * scale, py = cy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawKerbs(ctx, track, cx, cy, scale) {
  // Kerb runs where the loop bends hardest: near the hairpin (samples ~90)
  // and the S (samples ~330). Alternate red/white blocks along the edge.
  const runs = [[70, 130], [300, 360]];
  for (const [from, to] of runs) {
    for (let i = from; i < to; i += 2) {
      const s = track.samples[i % track.samples.length];
      const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
      const side = i % 4 === 0 ? 1 : -1;
      const ox = cx + (s.x + nx * side * (CONFIG.trackWidth / 2 + 6)) * scale;
      const oy = cy + (s.y + ny * side * (CONFIG.trackWidth / 2 + 6)) * scale;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(s.angle);
      ctx.fillStyle = (Math.floor(i / 2) % 2 === 0) ? '#e23b3b' : '#f5f0e6';
      ctx.fillRect(-14 * scale, -7 * scale, 28 * scale, 14 * scale);
      ctx.restore();
    }
  }
}

function drawFinishLine(ctx, track, cx, cy, scale) {
  const s = track.samples[0];
  const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
  const half = CONFIG.trackWidth / 2;
  const cell = 11 * scale;
  ctx.save();
  ctx.translate(cx + s.x * scale, cy + s.y * scale);
  ctx.rotate(s.angle);
  for (let r = -2; r < 2; r++) {
    for (let c = 0; c < Math.floor((half * 2) / 11); c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(r * cell, -half * scale + c * cell, cell, cell);
    }
  }
  ctx.restore();
}

function drawGrandstand(ctx, g, cx, cy, scale) {
  ctx.save();
  ctx.fillStyle = '#2c2f38';
  ctx.fillRect(cx + g.x * scale, cy + g.y * scale, g.w * scale, g.h * scale);
  for (let r = 0; r < g.rows; r++) {
    ctx.fillStyle = r % 2 ? '#ff8c42' : '#ffd166';
    ctx.fillRect(cx + (g.x + 8) * scale, cy + (g.y + 6 + r * 9) * scale, (g.w - 16) * scale, 5 * scale);
  }
  ctx.restore();
}

function drawTree(ctx, t, cx, cy, scale) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.arc(cx + (t.x + 4) * scale, cy + (t.y + 5) * scale, t.r * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `hsl(${t.hue}, 55%, 32%)`;
  ctx.beginPath();
  ctx.arc(cx + t.x * scale, cy + t.y * scale, t.r * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `hsl(${t.hue}, 60%, 42%)`;
  ctx.beginPath();
  ctx.arc(cx + (t.x - 3) * scale, cy + (t.y - 3) * scale, t.r * 0.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
