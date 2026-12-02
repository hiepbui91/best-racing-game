// Sunset Grand Prix — shared tuning constants. One job: the numbers.
export const CONFIG = {
  worldWidth: 2600,
  worldHeight: 1800,
  trackWidth: 132,
  totalLaps: 3,
  // Player car tuning.
  accel: 460,
  brake: 700,
  reverseMax: 160,
  maxSpeed: 560,
  offTrackMaxSpeed: 230,
  turnRate: 2.55,
  grip: 7.5,
  driftGrip: 3.2,
  // AI drivers: name, colour, skill (top speed factor), racing-line offset.
  drivers: [
    { name: 'YOU', color: '#ffcf3d', dark: '#c78d00', skill: 1.0, offset: 0 },
    { name: 'MARA', color: '#ff5a5a', dark: '#a11f1f', skill: 0.985, offset: 26 },
    { name: 'JUNO', color: '#4db2ff', dark: '#1c5f9e', skill: 0.97, offset: -26 },
    { name: 'KIP', color: '#7dff6a', dark: '#2c8a1e', skill: 0.955, offset: 14 },
  ],
  // Speed shown on the HUD: world px/s mapped to km/h.
  kmhPerPx: 0.62,
  countdownMs: 3000,
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
