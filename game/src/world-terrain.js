// The Ember Isles: a hand-placed volcanic archipelago at golden hour.
// World units are metres; x east, z north, y up. Sea level is y = 0.

import { seededRandom, clamp } from './config.js';

// Home island carries the runway; the volcano island is the visual anchor;
// two village islands are delivery country; small islets fill the horizon.
export const ISLANDS = [
  { name: 'Kestrel Cay', x: 0, z: 0, radius: 780, peak: 95, kind: 'home' },
  { name: 'Mount Ember', x: -2100, z: 2600, radius: 1050, peak: 640, kind: 'volcano' },
  { name: 'Saffron Village', x: 1900, z: 1500, radius: 620, peak: 150, kind: 'village' },
  { name: 'Lantern Isle', x: 1500, z: -1700, radius: 560, peak: 130, kind: 'village' },
  { name: 'Gull Rock', x: -1700, z: -1400, radius: 430, peak: 110, kind: 'wild' },
  { name: 'Palm Shoal', x: 300, z: 3300, radius: 520, peak: 90, kind: 'wild' },
  { name: 'Far Ember', x: 3400, z: 3200, radius: 800, peak: 420, kind: 'volcano' },
  { name: 'West Reef', x: -3400, z: 500, radius: 480, peak: 80, kind: 'wild' },
];

// Runway 09/27 on Kestrel Cay: a flat strip along x at z = 120, heading east.
export const RUNWAY = {
  x: 0, z: 120, length: 620, width: 46, heading: Math.PI / 2, elevation: 26,
};

// Six courier rings threading the archipelago, flown in order.
export const RINGS = [
  { x: 650, y: 210, z: 650, heading: Math.PI / 4 },
  { x: 1500, y: 260, z: 1250, heading: Math.PI / 3 },
  { x: 1150, y: 330, z: 2250, heading: -Math.PI / 5 },
  { x: 150, y: 380, z: 2900, heading: -Math.PI / 2.4 },
  { x: -1150, y: 320, z: 2150, heading: -Math.PI / 1.5 },
  { x: -650, y: 240, z: 800, heading: -Math.PI / 1.15 },
];

// Cargo drop zone on Saffron Village's beach meadow.
export const DROP_ZONE = { x: 1900, z: 1180, radius: 90 };

// Distress beacon on Gull Rock for the rescue mission.
export const BEACON = { x: -1700, y: 130, z: -1400 };

export const LIGHTHOUSE = { x: 560, z: -420, height: 74 };

/** Smooth island height profile: beach shelf, forested shoulder, peak. */
export function islandHeightAt(island, x, z) {
  const dx = x - island.x;
  const dz = z - island.z;
  const dist = Math.hypot(dx, dz);
  if (dist >= island.radius) return 0;
  const t = 1 - dist / island.radius; // 0 at shore, 1 at centre
  const shoulder = Math.pow(t, 1.6);
  // Gentle deterministic ridging so silhouettes are not perfect cones.
  const ridge = 1 + 0.16 * Math.sin(Math.atan2(dz, dx) * 5 + island.x * 0.01) * t;
  return island.peak * shoulder * ridge;
}

/** Terrain height (metres) at a world position; 0 over open sea. */
export function terrainHeightAt(x, z) {
  let height = 0;
  for (const island of ISLANDS) height = Math.max(height, islandHeightAt(island, x, z));
  // Flatten the home-island plateau under the runway and its apron.
  const runwayBlend = clamp(1 - Math.max(0, Math.abs(z - RUNWAY.z) - 90) / 260, 0, 1)
    * clamp(1 - Math.max(0, Math.abs(x - RUNWAY.x) - 420) / 320, 0, 1);
  if (runwayBlend > 0) height = height * (1 - runwayBlend) + RUNWAY.elevation * runwayBlend;
  return height;
}

export function isOverRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.length / 2 + 24
    && Math.abs(z - RUNWAY.z) <= RUNWAY.width / 2 + 14;
}

/** Deterministic scenery: village houses, palms, rocks, harbour boats. */
export function buildScenery() {
  const rand = seededRandom(20261219);
  const houses = [];
  const palms = [];
  const boats = [];
  for (const island of ISLANDS) {
    if (island.kind === 'village' || island.kind === 'home') {
      const count = island.kind === 'home' ? 16 : 26;
      for (let i = 0; i < count; i++) {
        const angle = rand() * Math.PI * 2;
        const dist = island.radius * (0.42 + rand() * 0.38);
        const x = island.x + Math.cos(angle) * dist;
        const z = island.z + Math.sin(angle) * dist;
        if (isOverRunway(x, z)) continue;
        houses.push({ x, z, y: terrainHeightAt(x, z), size: 14 + rand() * 12, lit: rand() > 0.35, roof: rand() });
      }
    }
    const palmCount = island.kind === 'volcano' ? 10 : 34;
    for (let i = 0; i < palmCount; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = island.radius * (0.72 + rand() * 0.24);
      const x = island.x + Math.cos(angle) * dist;
      const z = island.z + Math.sin(angle) * dist;
      palms.push({ x, z, y: terrainHeightAt(x, z), height: 16 + rand() * 12, lean: (rand() - 0.5) * 0.5 });
    }
    for (let i = 0; i < 5; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = island.radius * (1.06 + rand() * 0.3);
      boats.push({
        x: island.x + Math.cos(angle) * dist,
        z: island.z + Math.sin(angle) * dist,
        heading: rand() * Math.PI * 2,
        sail: rand() > 0.4,
      });
    }
  }
  return { houses, palms, boats };
}

/** Parallax cloud puffs scattered over the archipelago. */
export function buildClouds() {
  const rand = seededRandom(777001);
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: (rand() - 0.5) * 9000,
      z: (rand() - 0.5) * 9000,
      y: 520 + rand() * 420,
      radius: 130 + rand() * 260,
      puffs: 4 + Math.floor(rand() * 4),
      seed: rand() * 100,
    });
  }
  return clouds;
}
