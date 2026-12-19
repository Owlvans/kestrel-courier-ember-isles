// Kestrel Courier — shared palette, tuning constants and small math helpers.
// One palette everywhere: deep teal sea/sky shadow, amber/saffron golden hour,
// cream paper/highlights, coral-red only for warnings and accents.

export const PALETTE = {
  ink: '#0b2e35',        // deepest teal, panel + text on cream
  tealDeep: '#0e3d47',
  teal: '#14606b',
  tealBright: '#1d7f86',
  sea: '#155e6b',
  seaLight: '#2a8a94',
  forest: '#1c5c50',
  forestLight: '#2e7d63',
  amber: '#f2a93b',
  saffron: '#ffc95e',
  cream: '#f7ead2',
  creamDim: '#e8d5ae',
  sand: '#eed9a8',
  coral: '#e4573d',
  coralSoft: '#ff7a5c',
  rock: '#4a4a52',
  rockLight: '#6b6a72',
  glass: 'rgba(11,46,53,0.72)',
  glassLight: 'rgba(20,96,107,0.55)',
};

export const TUNING = {
  stallSpeedKt: 52,
  maxSpeedKt: 168,
  cruiseThrottle: 0.62,
  ringRadiusM: 46,
  worldRadiusM: 5200,
  gravityMps2: 9.8,
  feetPerMeter: 3.28084,
  knotsPerMps: 1.94384,
};

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const deg = (rad) => (rad * 180) / Math.PI;
export const rad = (d) => (d * Math.PI) / 180;

/** Shortest signed angle from a to b, in radians, wrapped to [-PI, PI]. */
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Compass heading in degrees 0..359 from a math heading (0 = north, clockwise). */
export function headingDegrees(headingRad) {
  return ((Math.round(deg(headingRad)) % 360) + 360) % 360;
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Deterministic pseudo-random from a seed, so scenery is identical every load. */
export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Project a world point into screen space for the chase/cockpit camera.
 * World: x east, z north, y up (metres). Camera looks along `heading`
 * (0 = north, clockwise), tilted by `pitch`, rolled by `roll`.
 * Returns {x, y, depth, scale} or null when behind the camera.
 */
export function projectPoint(camera, view, px, py, pz) {
  const dx = px - camera.x;
  const dz = pz - camera.z;
  const dy = py - camera.y;
  const sinH = Math.sin(camera.heading);
  const cosH = Math.cos(camera.heading);
  const forward = dx * sinH + dz * cosH;
  const right = dx * cosH - dz * sinH;
  if (forward < 4) return null;
  const focal = view.height * 1.05;
  let sx = view.width / 2 + (right / forward) * focal;
  let sy = view.horizonY - ((dy / forward) + Math.tan(camera.pitch)) * focal;
  // Roll the whole world around the screen centre, opposite the aircraft bank.
  const cx = view.width / 2;
  const cy = view.height / 2;
  const cosR = Math.cos(-camera.roll);
  const sinR = Math.sin(-camera.roll);
  const ox = sx - cx;
  const oy = sy - cy;
  sx = cx + ox * cosR - oy * sinR;
  sy = cy + ox * sinR + oy * cosR;
  return { x: sx, y: sy, depth: forward, scale: focal / forward };
}
