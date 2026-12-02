// Sunset Grand Prix — one racing car. One job: arcade physics (accelerate,
// brake, steer, drift, off-track drag, wall scrape) and drawing the car.
import { CONFIG } from './config.js';
import { nearestSample, lateralOffset } from './track.js';

export function makeCar(driver, track, gridSlot) {
  const start = track.samples[0];
  const back = track.samples[(track.samples.length - 18 - gridSlot * 14) % track.samples.length];
  const side = gridSlot % 2 === 0 ? -30 : 30;
  const nx = -Math.sin(back.angle), ny = Math.cos(back.angle);
  return {
    driver,
    x: back.x + nx * side,
    y: back.y + ny * side,
    angle: back.angle,
    vx: 0, vy: 0,
    speed: 0,
    sampleIndex: (track.samples.length - 18 - gridSlot * 14) % track.samples.length,
    lap: 1,
    nextCheckpoint: 1,
    lapStartMs: 0,
    lapTimes: [],
    totalTimeMs: 0,
    finished: false,
    finishMs: 0,
    progress: 0,
    offTrack: false,
    drifting: false,
    scraping: false,
    distance: 0,
  };
}

export function updateCar(car, input, dt, track, nowMs) {
  const cfg = CONFIG;
  const maxSpeed = car.offTrack ? cfg.offTrackMaxSpeed : cfg.maxSpeed * car.driver.skill;
  const accel = car.offTrack ? cfg.accel * 0.45 : cfg.accel;
  if (input.up) car.speed += accel * dt;
  if (input.down) {
    car.speed -= (car.speed > 20 ? cfg.brake : cfg.accel * 0.6) * dt;
  }
  if (!input.up && !input.down) car.speed -= Math.sign(car.speed) * 140 * dt;
  if (car.speed > maxSpeed) car.speed = Math.max(maxSpeed, car.speed - 500 * dt);
  if (car.speed < -cfg.reverseMax) car.speed = -cfg.reverseMax;
  if (Math.abs(car.speed) < 4 && !input.up && !input.down) car.speed = 0;

  // Steering bites harder the faster you go, then fades near top speed; a
  // handbrake slide (Space) drops grip so the tail steps out.
  const speedFactor = Math.min(1, Math.abs(car.speed) / 240);
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const wantDrift = input.drift && Math.abs(car.speed) > 180;
  car.angle += steer * cfg.turnRate * speedFactor * dt * (car.speed < 0 ? -1 : 1);
  if (wantDrift) car.angle += steer * 0.9 * dt;

  // Velocity chases the heading: high grip on asphalt, low grip drifting.
  const grip = wantDrift ? cfg.driftGrip : cfg.grip;
  const hx = Math.cos(car.angle), hy = Math.sin(car.angle);
  const tx = hx * car.speed, ty = hy * car.speed;
  const k = 1 - Math.exp(-grip * dt);
  car.vx += (tx - car.vx) * k;
  car.vy += (ty - car.vy) * k;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Lateral slide measures the drift: big slide + steering = skid marks.
  const lat = -car.vx * hy + car.vy * hx;
  car.drifting = Math.abs(lat) > 90 && Math.abs(car.speed) > 200;

  // Track position: nearest centreline sample, off-track check, wall scrape.
  const near = nearestSample(track, car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  const latOff = lateralOffset(track, near.index, car.x, car.y);
  car.offTrack = Math.abs(latOff) > CONFIG.trackWidth / 2;
  car.scraping = false;
  const half = CONFIG.trackWidth / 2 + 14;
  if (Math.abs(latOff) > half) {
    // Soft wall: push back onto the asphalt and strip only the velocity
    // pointing out of the track, so the car slides along the wall instead
    // of sticking to it; a small speed loss marks the scrape.
    const s = track.samples[near.index];
    const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
    const over = Math.abs(latOff) - half;
    const sign = Math.sign(latOff);
    car.x -= nx * sign * over;
    car.y -= ny * sign * over;
    const vn = car.vx * nx * sign + car.vy * ny * sign;
    if (vn > 0) {
      car.vx -= nx * sign * vn;
      car.vy -= ny * sign * vn;
    }
    car.speed *= 0.985;
    car.scraping = true;
  }

  // Lap / checkpoint logic: gates must be passed in order; crossing the
  // start line with all gates done completes a lap.
  const m = track.samples.length;
  const gate = track.checkpoints[car.nextCheckpoint % 8];
  const crossed = (prev, next, target) => {
    if (prev <= next) return prev < target && target <= next;
    return target > prev || target <= next;
  };
  const prevIndex = car.prevSampleIndex ?? near.index;
  if (crossed(prevIndex, near.index, gate)) {
    car.nextCheckpoint++;
  }
  if (crossed(prevIndex, near.index, 0) && car.nextCheckpoint >= 8) {
    car.nextCheckpoint = 0;
    car.lapTimes.push(nowMs - car.lapStartMs);
    car.lapStartMs = nowMs;
    if (car.lap > CONFIG.totalLaps) {
      // Already finished; ignore extra crossings.
    } else if (car.lap === CONFIG.totalLaps && !car.finished) {
      car.finished = true;
      car.finishMs = nowMs;
      car.totalTimeMs = nowMs - car.raceStartMs;
    } else if (!car.finished) {
      car.lap++;
    }
  }
  car.prevSampleIndex = near.index;
  // Overall progress for positions: laps done + distance along this lap.
  const lapDist = track.samples[near.index].dist;
  car.progress = (Math.min(car.lap, CONFIG.totalLaps + 1) - 1) * track.length
    + (car.finished ? track.length : lapDist);
  car.distance += Math.hypot(car.vx, car.vy) * dt;
}

export function drawCar(ctx, car, camera, isPlayer) {
  const { x: cx, y: cy, scale } = camera;
  const px = cx + car.x * scale, py = cy + car.y * scale;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(car.angle);
  const s = scale;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(-24 * s, -11 * s + 3 * s, 48 * s, 24 * s);
  // Body: a long nose, cabin, rear wing — silhouette differs by driver via
  // the roof stripe and number plate.
  ctx.fillStyle = car.driver.dark;
  ctx.beginPath();
  ctx.roundRect(-24 * s, -12 * s, 48 * s, 24 * s, 7 * s);
  ctx.fill();
  ctx.fillStyle = car.driver.color;
  ctx.beginPath();
  ctx.roundRect(-22 * s, -10 * s, 44 * s, 20 * s, 6 * s);
  ctx.fill();
  // Nose + rear wing.
  ctx.fillStyle = car.driver.color;
  ctx.beginPath();
  ctx.moveTo(22 * s, -8 * s); ctx.lineTo(30 * s, 0); ctx.lineTo(22 * s, 8 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = car.driver.dark;
  ctx.fillRect(-27 * s, -13 * s, 5 * s, 26 * s);
  // Cabin + windshield.
  ctx.fillStyle = '#18202e';
  ctx.beginPath();
  ctx.roundRect(-6 * s, -8 * s, 16 * s, 16 * s, 4 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  ctx.fillRect(6 * s, -6 * s, 3 * s, 12 * s);
  // Roof stripe + number.
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${11 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.driver.name[0]), -12 * s, 0);
  // Player marker.
  if (isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -26 * s);
    ctx.lineTo(-6 * s, -34 * s);
    ctx.lineTo(6 * s, -34 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
