// Sunset Grand Prix — the AI drivers. One job: steer each rival around the
// racing line, brake for corners, and rubber-band so the field stays close.
import { CONFIG } from './config.js';

export function aiInput(car, track, playerProgress, dt) {
  const m = track.samples.length;
  // Look ahead along the centreline, further when faster — but short
  // enough that a tight S-curve is followed, not cut across the grass.
  const look = Math.floor(18 + Math.abs(car.speed) * 0.04);
  const targetIdx = (car.sampleIndex + look) % m;
  const t = track.samples[targetIdx];
  // Each driver holds their own offset from the centreline.
  const nx = -Math.sin(t.angle), ny = Math.cos(t.angle);
  const tx = t.x + nx * car.driver.offset;
  const ty = t.y + ny * car.driver.offset;
  const dx = tx - car.x, dy = ty - car.y;
  const wantAngle = Math.atan2(dy, dx);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;

  // Corner ahead? Brake when the road bends sharply within the next stretch.
  let bend = 0;
  for (let k = 10; k < 70; k += 10) {
    const a1 = track.samples[(car.sampleIndex + k) % m].angle;
    const a2 = track.samples[(car.sampleIndex + k + 10) % m].angle;
    let d = a2 - a1;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    bend += Math.abs(d);
  }
  const cornerSpeed = bend > 0.55 ? 300 : bend > 0.3 ? 420 : 9999;

  // Rubber-band: a rival far behind the player gets a little extra pace, one
  // far ahead eases off, so the field never strings out.
  const gap = playerProgress - car.progress;
  let pace = 1;
  if (gap > 500) pace = 1.06;
  else if (gap > 250) pace = 1.03;
  else if (gap < -500) pace = 0.95;
  else if (gap < -250) pace = 0.98;

  const top = CONFIG.maxSpeed * car.driver.skill * pace;
  const up = Math.abs(diff) < 1.2 && car.speed < Math.min(top, cornerSpeed);
  const down = car.speed > cornerSpeed && bend > 0.3;
  return {
    up,
    down,
    left: diff < -0.06,
    right: diff > 0.06,
    drift: false,
  };
}
