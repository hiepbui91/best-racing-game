// Sunset Grand Prix — everything drawn on top of the road. One job: the HUD
// (lap, speed, position, times), the minimap, and the title / pause /
// results screens. The interface stays off the road: corners only.
import { CONFIG } from './config.js';

export function formatTime(ms) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const total = Math.max(0, Math.floor(ms));
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const mm = total % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(mm).padStart(3, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.save();
  ctx.fillStyle = `rgba(12,14,20,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, W, H, state) {
  const { player, cars, raceMs, position, countdownMs } = state;
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  // Top-left: lap counter + lap times.
  panel(ctx, 16, 14, 250, 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const lapLabel = player.finished ? 'FINISH' : `LAP ${Math.min(player.lap, CONFIG.totalLaps)}/${CONFIG.totalLaps}`;
  ctx.fillText(lapLabel, 30, 50);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  const lastLap = player.lapTimes[player.lapTimes.length - 1];
  ctx.fillText(`LAST  ${formatTime(lastLap)}`, 30, 76);
  ctx.fillStyle = '#9fd0ff';
  const best = player.lapTimes.length ? Math.min(...player.lapTimes) : null;
  ctx.fillText(`BEST  ${formatTime(best)}`, 30, 96);
  // Top-centre: position.
  panel(ctx, W / 2 - 70, 14, 140, 56);
  ctx.fillStyle = position === 1 ? '#ffd166' : '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`P${position}`, W / 2, 52);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd4';
  ctx.fillText(`OF ${cars.length}`, W / 2, 66);
  // Top-right: speed readout.
  panel(ctx, W - 206, 14, 190, 96);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  const kmh = Math.round(Math.abs(player.speed) * CONFIG.kmhPerPx);
  ctx.fillText(String(kmh), W - 66, 62);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd4';
  ctx.fillText('km/h', W - 30, 62);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd0ff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(`TIME  ${formatTime(raceMs)}`, W - 192, 96);
  // Off-track warning.
  if (player.offTrack && state.phase === 'racing') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8c42';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — SLOWING DOWN', W / 2, H - 130);
  }
  // Countdown / messages, centre screen.
  if (state.phase === 'countdown') {
    const n = Math.ceil(countdownMs / 1000);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillText(String(Math.max(1, n)), W / 2, H / 2 + 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('GET READY', W / 2, H / 2 + 90);
  } else if (state.banner) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(state.banner, W / 2, H / 2 - 40);
  }
  ctx.restore();
}

export function drawMinimap(ctx, W, H, track, cars, player) {
  const mw = 220, mh = 150;
  const x0 = 16, y0 = H - mh - 16;
  panel(ctx, x0, y0, mw, mh, 0.66);
  const sx = (mw - 24) / CONFIG.worldWidth;
  const sy = (mh - 24) / CONFIG.worldHeight;
  const s = Math.min(sx, sy);
  const ox = x0 + 12, oy = y0 + 12;
  ctx.save();
  ctx.strokeStyle = '#c8ccd4';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    const px = ox + p.x * s, py = oy + p.y * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Finish line tick on the minimap.
  const f = track.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + f.x * s - 3, oy + f.y * s - 3, 6, 6);
  for (const car of cars) {
    ctx.fillStyle = car.driver.color;
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car === player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTitle(ctx, W, H) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('SUNSET GRAND PRIX', W / 2, H / 2 - 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Four cars. Three laps. One sunset circuit.', W / 2, H / 2 - 66);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd4';
  ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SPACE drift', W / 2, H / 2 - 22);
  ctx.fillText('Pass all 8 gates each lap — cutting corners will not count.', W / 2, H / 2 + 8);
  ctx.fillText('P pause    M mute    R restart', W / 2, H / 2 + 38);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to start', W / 2, H / 2 + 96);
  ctx.restore();
}

export function drawPaused(ctx, W, H) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#c8ccd4';
  ctx.fillText('P resume    R restart', W / 2, H / 2 + 34);
  ctx.restore();
}

export function drawResults(ctx, W, H, standings, player) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('RACE COMPLETE', W / 2, 150);
  const x0 = W / 2 - 330, w = 660;
  panel(ctx, x0, 190, w, 52 + standings.length * 52, 0.8);
  ctx.font = 'bold 22px system-ui, sans-serif';
  standings.forEach((car, i) => {
    const y = 236 + i * 52;
    ctx.fillStyle = car === player ? '#ffd166' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.driver.name}`, x0 + 30, y);
    ctx.textAlign = 'right';
    const t = car.finished ? formatTime(car.totalTimeMs) : `LAP ${Math.min(car.lap, CONFIG.totalLaps)}/${CONFIG.totalLaps}`;
    ctx.fillText(t, x0 + w - 30, y);
    if (car === player && car.lapTimes.length) {
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillStyle = '#9fd0ff';
      ctx.textAlign = 'left';
      ctx.fillText(`Best lap ${formatTime(Math.min(...car.lapTimes))}`, x0 + 30, y + 22);
      ctx.font = 'bold 22px system-ui, sans-serif';
    }
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R to race again', W / 2, 190 + 52 + standings.length * 52 + 48);
  ctx.restore();
}
