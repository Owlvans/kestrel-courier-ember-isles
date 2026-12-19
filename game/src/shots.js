// Deterministic screenshot scenes (?shot=cover|cockpit|delivery|storm).
// Each is a real rendered frame of the live game — same flight model,
// same renderer — parked at a composed moment with a fixed clock.

import { RINGS, DROP_ZONE, RUNWAY, terrainHeightAt } from './world-terrain.js';

/** Returns a scene description main.js applies, or null for normal play. */
export function shotScene(name) {
  switch (name) {
    case 'cover': {
      // Chase cam threading toward ring 2, runway island behind-left,
      // volcano + village ahead: the whole game in one frame.
      const ring = RINGS[1];
      return {
        missionIndex: 0,
        cameraMode: 'chase',
        ringIndex: 1,
        score: 1240,
        elapsed: 96,
        weather: { storm: false },
        plane: {
          x: ring.x - 215, y: ring.y + 4, z: ring.z - 215,
          heading: Math.PI / 4, pitch: 0.04, roll: -0.16,
          speedKt: 112, throttle: 0.68, fuel: 74, damage: 0,
          gearDown: false, flaps: 0, verticalMps: 1.6,
        },
        fixedTime: 41.2,
      };
    }
    case 'cockpit': {
      // Final approach to runway 09 from the west, gear + flaps set,
      // instrument panel lit, strip + PAPI + hangar in the windshield.
      return {
        missionIndex: 0,
        cameraMode: 'cockpit',
        ringIndex: 6,
        stage: 'land',
        score: 4380,
        elapsed: 264,
        weather: { storm: false },
        plane: {
          x: RUNWAY.x - 440, y: RUNWAY.elevation + 50, z: RUNWAY.z + 4,
          heading: Math.PI / 2, pitch: 0.05, roll: 0.03,
          speedKt: 78, throttle: 0.34, fuel: 41, damage: 3,
          gearDown: true, flaps: 2, verticalMps: -2.4,
        },
        fixedTime: 58.7,
      };
    }
    case 'delivery': {
      // Over Saffron Village, crate under canopy falling toward the
      // amber drop zone, houses + harbour below.
      const zoneY = terrainHeightAt(DROP_ZONE.x, DROP_ZONE.z);
      return {
        missionIndex: 1,
        cameraMode: 'chase',
        score: 0,
        elapsed: 118,
        weather: { storm: false },
        plane: {
          x: DROP_ZONE.x - 430, y: zoneY + 310, z: DROP_ZONE.z - 310,
          heading: Math.PI / 3.3, pitch: 0.02, roll: 0.22,
          speedKt: 96, throttle: 0.58, fuel: 63, damage: 0,
          gearDown: false, flaps: 1, verticalMps: 0.4,
        },
        cargo: {
          x: DROP_ZONE.x - 70, y: zoneY + 135, z: DROP_ZONE.z - 52,
          vx: 14, vy: -9, vz: 10, chuteOpen: true, landed: false,
        },
        cargoDropped: true,
        fixedTime: 73.4,
      };
    }
    case 'storm': {
      // Dusk squall on the rescue run: rain, beacon burning on Gull Rock,
      // low fuel + damage warnings lit, gear down for a hurried arrival.
      return {
        missionIndex: 2,
        cameraMode: 'chase',
        score: 0,
        elapsed: 231,
        weather: { storm: true },
        stage: 'beacon',
        plane: {
          x: -1020, y: 300, z: -780,
          heading: -Math.PI / 1.36, pitch: -0.02, roll: 0.3,
          speedKt: 118, throttle: 0.82, fuel: 13, damage: 47,
          gearDown: true, flaps: 0, verticalMps: -3.1,
        },
        beaconActive: true,
        fixedTime: 89.9,
      };
    }
    default:
      return null;
  }
}
