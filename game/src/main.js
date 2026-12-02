// Sunset Grand Prix — the game loop. One job: states (title, countdown,
// racing, pause, results), the camera, input, positions, and the ?shot=
// setups the maker uses for screenshots.
import { CONFIG, mulberry32 } from './config.js';
import { buildTrack, drawTrack } from './track.js';
import { makeCar, updateCar, drawCar } from './car.js';
import { aiInput } from './ai.js';
import { makeAudio } from './audio.js';
import { makeParticles } from './particles.js';
import { drawHud, drawMinimap, drawTitle, drawPaused, drawResults, formatTime } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 7);

const track = buildTrack();
const audio = makeAudio();
const particles = makeParticles();

const cars = CONFIG.drivers.map((d, i) => makeCar(d, track, i));
const player = cars[0];

const state = {
  phase: 'title',
  countdownMs: CONFIG.countdownMs,
  lastCount: 4,
  raceStartMs: 0,
  raceMs: 0,
  banner: '',
  bannerUntil: 0,
  standings: [],
  playerLapShown: 1,
};

const keys = { up: false, down: false, left: false, right: false, drift: false };

function readInput() {
  return {
    up: keys.up, down: keys.down, left: keys.left, right: keys.right, drift: keys.drift,
  };
}

function cameraFor() {
  const W = canvas.width, H = canvas.height;
  // Title and results show the whole circuit at once: the cover shot must
  // read as a racing game from one glance.
  if (state.phase === 'title' || state.phase === 'results') {
    const scale = Math.min(W / CONFIG.worldWidth, H / CONFIG.worldHeight) * 0.96;
    return {
      x: W / 2 - (CONFIG.worldWidth / 2) * scale,
      y: H / 2 - (CONFIG.worldHeight / 2) * scale,
      scale,
    };
  }
  const scale = 0.52;
  // Follow the player exactly; the grass fills the frame past the world
  // edge, so no clamping is needed (clamping used to push the car off-centre
  // near the edges of the circuit).
  return { x: W / 2 - player.x * scale, y: H / 2 - player.y * scale, scale };
}

function startRace() {
  const now = performance.now();
  for (const car of cars) {
    car.raceStartMs = now;
    car.lapStartMs = now;
    car.lap = 1;
    car.nextCheckpoint = 1;
    car.lapTimes = [];
    car.finished = false;
    car.speed = 0; car.vx = 0; car.vy = 0;
  }
  state.raceStartMs = now;
  state.raceMs = 0;
  state.countdownMs = CONFIG.countdownMs;
  state.lastCount = 4;
  state.phase = 'countdown';
  state.banner = '';
  state.playerLapShown = 1;
  audio.ensure();
}

function playerInput() { return readInput(); }

function positions() {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

function finishRace() {
  state.standings = positions();
  state.phase = 'results';
  audio.finishFanfare();
  audio.setEngine(0, false);
  audio.setSkid(false);
}

function placeCarAtSample(car, index, lap, speed) {
  const s = track.samples[index % track.samples.length];
  const nx = -Math.sin(s.angle), ny = Math.cos(s.angle);
  car.x = s.x + nx * car.driver.offset;
  car.y = s.y + ny * car.driver.offset;
  car.angle = s.angle;
  car.speed = speed;
  car.vx = Math.cos(s.angle) * speed;
  car.vy = Math.sin(s.angle) * speed;
  car.sampleIndex = index % track.samples.length;
  car.prevSampleIndex = car.sampleIndex;
  car.lap = lap;
  car.nextCheckpoint = 1;
  const now = performance.now();
  car.raceStartMs = now - (lap - 1) * 95000;
  car.lapStartMs = now - 30000;
  car.lapTimes = lap > 1 ? [95230, 94110].slice(0, lap - 1) : [];
}

function setupShot(kind) {
  const now = performance.now();
  const m = track.samples.length;
  if (kind === 'start') {
    state.phase = 'title';
    return;
  }
  if (kind === 'play') {
    // Mid-race, lap 2, player chasing the leader through the S-curves.
    const base = Math.floor(m * 0.55);
    cars.forEach((car, i) => placeCarAtSample(car, base - i * 26, 2, 430 - i * 12));
    state.raceStartMs = now - 125000;
    state.raceMs = 125000;
    state.phase = 'racing';
    return;
  }
  if (kind === 'finish') {
    // Final lap, player a few seconds from the chequered flag, P2. Placed
    // far enough back that the flag is not crossed before the screenshot.
    const base = m - 150;
    cars.forEach((car, i) => placeCarAtSample(car, base - i * 30, 3, 500 - i * 10));
    state.raceStartMs = now - 272000;
    state.raceMs = 272000;
    state.phase = 'racing';
    return;
  }
  if (kind === 'end') {
    cars.forEach((car, i) => {
      car.finished = true;
      car.lap = 3;
      car.finishMs = state.raceStartMs + 285000 + i * 4200;
      car.totalTimeMs = 285000 + i * 4200;
      car.lapTimes = [95230, 94110, 95800 + i * 1500];
    });
    // Shuffle the order so the player is not always first in the shot.
    const order = [cars[1], cars[0], cars[3], cars[2]];
    order.forEach((car, i) => { car.finishMs = state.raceStartMs + 282000 + i * 3800; car.totalTimeMs = 282000 + i * 3800; });
    state.standings = [...cars].sort((a, b) => a.finishMs - b.finishMs);
    state.phase = 'results';
    return;
  }
}

function update(dt) {
  const now = performance.now();
  if (state.phase === 'countdown') {
    state.countdownMs -= dt * 1000;
    const n = Math.ceil(state.countdownMs / 1000);
    if (n !== state.lastCount && n >= 1) {
      state.lastCount = n;
      audio.countBeep(false);
    }
    if (state.countdownMs <= 0) {
      state.phase = 'racing';
      state.banner = 'GO!';
      state.bannerUntil = now + 900;
      audio.countBeep(true);
    }
    return;
  }
  if (state.phase !== 'racing') return;
  state.raceMs = now - state.raceStartMs;
  if (state.banner && now > state.bannerUntil) state.banner = '';

  const input = SHOT && state.phase === 'racing'
    ? aiInput(player, track, player.progress, dt)
    : playerInput();
  updateCar(player, input, dt, track, now);
  for (let i = 1; i < cars.length; i++) {
    updateCar(cars[i], aiInput(cars[i], track, player.progress, dt), dt, track, now);
  }
  // Skid marks, dust, sparks.
  for (const car of cars) {
    if (car.drifting) particles.addSkid(car);
    if (car.offTrack && Math.abs(car.speed) > 60 && Math.random() < 0.4) {
      particles.addDust(car.x, car.y);
    }
    if (car.scraping && Math.random() < 0.5) particles.addSparks(car.x, car.y);
  }
  particles.update(dt);
  // Lap banners and chimes for the player.
  if (player.lap !== state.playerLapShown) {
    state.playerLapShown = player.lap;
    if (player.lap === CONFIG.totalLaps && !player.finished) {
      state.banner = 'FINAL LAP';
      state.bannerUntil = now + 1600;
    } else if (player.lap < CONFIG.totalLaps) {
      state.banner = `LAP ${player.lap}`;
      state.bannerUntil = now + 1200;
    }
    audio.lapChime();
  }
  // Engine + skid audio follow the player.
  audio.setEngine(Math.min(1, Math.abs(player.speed) / CONFIG.maxSpeed), true);
  audio.setSkid(player.drifting);
  // Race ends when the player crosses the line; AI already finished keep
  // circulating behind the results screen.
  if (player.finished) finishRace();
}

function render() {
  const W = canvas.width, H = canvas.height;
  const camera = cameraFor();
  ctx.clearRect(0, 0, W, H);
  // Grass fills the whole frame, past the world edge.
  ctx.fillStyle = '#5d8a3c';
  ctx.fillRect(0, 0, W, H);
  drawTrack(ctx, track, camera);
  particles.draw(ctx, camera);
  // Draw back-markers first so the leader sits on top.
  const ordered = [...cars].sort((a, b) => a.progress - b.progress);
  for (const car of ordered) drawCar(ctx, car, camera, car === player);
  if (state.phase === 'title') {
    drawTitle(ctx, W, H);
  } else if (state.phase === 'results') {
    drawResults(ctx, W, H, state.standings, player);
  } else {
    const pos = positions().indexOf(player) + 1;
    drawHud(ctx, W, H, {
      player, cars, raceMs: state.raceMs, position: pos,
      countdownMs: state.countdownMs, phase: state.phase, banner: state.banner,
    });
    drawMinimap(ctx, W, H, track, cars, player);
    if (state.phase === 'paused') drawPaused(ctx, W, H);
  }
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

window.addEventListener('resize', resize);
resize();

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
};
window.addEventListener('keydown', (e) => {
  if (KEYMAP[e.code] !== undefined) {
    keys[KEYMAP[e.code]] = true;
    e.preventDefault();
  }
  if (e.code === 'Enter') {
    audio.ensure();
    if (state.phase === 'title' || state.phase === 'results') startRace();
  }
  if (e.code === 'KeyP') {
    if (state.phase === 'racing') { state.phase = 'paused'; audio.setEngine(0, false); }
    else if (state.phase === 'paused') state.phase = 'racing';
  }
  if (e.code === 'KeyM') audio.toggleMute();
  if (e.code === 'KeyR') {
    if (state.phase !== 'title') startRace();
  }
});
window.addEventListener('keyup', (e) => {
  if (KEYMAP[e.code] !== undefined) keys[KEYMAP[e.code]] = false;
});
canvas.addEventListener('mousedown', () => {
  audio.ensure();
  if (state.phase === 'title' || state.phase === 'results') startRace();
});

if (SHOT) setupShot(SHOT);

// Debug handle for automated play-testing (read-only state snapshot).
window.__sgp = { state, cars, player, track };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
