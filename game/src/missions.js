// Three courier missions with different goals, plus free flight.
// Each mission owns its objective chain, scoring and star thresholds;
// the main loop asks it where to point the marker and when it is done.

import { RINGS, DROP_ZONE, BEACON, RUNWAY, terrainHeightAt } from './world-terrain.js';
import { clamp } from './config.js';

export const MISSIONS = [
  {
    id: 'rings',
    title: 'Mission 1 · Ring Run',
    brief: 'Thread all six courier rings in order, then land back at Kestrel Cay. Smooth lines and a butter touchdown pay best.',
    goal: 'Fly through 6 rings in order',
    spawn: { x: -350, y: 230, z: -250, heading: Math.PI / 4, speedKt: 104, throttle: 0.66, gearDown: false, fuel: 82 },
    wind: 0.35,
    timeLimit: 420,
  },
  {
    id: 'delivery',
    title: 'Mission 2 · Island Delivery',
    brief: 'Carry the medicine crate to Saffron Village. Press SPACE over the amber drop zone — the closer to the cross, the bigger the bonus. Then come home and land.',
    goal: 'Drop cargo in the village zone',
    spawn: { x: 500, y: 300, z: 250, heading: Math.PI / 2.6, speedKt: 102, throttle: 0.64, gearDown: false, fuel: 78 },
    wind: 0.55,
    timeLimit: 420,
  },
  {
    id: 'rescue',
    title: 'Mission 3 · Beacon Rescue',
    brief: 'A fishing boat is aground on Gull Rock, beacon burning. Overfly the beacon low to mark the wreck, then race home and land before the light fails.',
    goal: 'Mark the beacon, land at home',
    spawn: { x: -250, y: 280, z: 150, heading: -Math.PI / 1.35, speedKt: 108, throttle: 0.7, gearDown: false, fuel: 70 },
    wind: 0.8,
    timeLimit: 300,
  },
  {
    id: 'free',
    title: 'Free Flight · Ember Isles',
    brief: 'No manifest, no clock. Take off from runway 09, explore the isles, practise landings. Refuel on the strip whenever you like.',
    goal: 'Explore — land when you please',
    spawn: { x: RUNWAY.x - 240, y: RUNWAY.elevation + 3.2, z: RUNWAY.z, heading: Math.PI / 2, speedKt: 0, throttle: 0, gearDown: true, fuel: 100, onGround: true },
    wind: 0.3,
    timeLimit: Infinity,
  },
];

export function createMissionRun(mission) {
  return {
    mission,
    stage: mission.id === 'rings' ? 'rings'
      : mission.id === 'delivery' ? 'deliver'
      : mission.id === 'rescue' ? 'beacon' : 'free',
    ringIndex: 0,
    score: 0,
    elapsed: 0,
    cargoDropped: false,
    cargoResult: null,
    beaconMarked: false,
    finished: false,
    failed: null,
    messages: [],
  };
}

/** Current objective point for the HUD marker, or null in free flight. */
export function currentObjective(run) {
  if (!run || run.finished) return null;
  switch (run.stage) {
    case 'rings': {
      const ring = RINGS[run.ringIndex];
      return ring ? { x: ring.x, y: ring.y, z: ring.z, label: `RING ${run.ringIndex + 1}/6` } : null;
    }
    case 'deliver':
      return { x: DROP_ZONE.x, y: terrainHeightAt(DROP_ZONE.x, DROP_ZONE.z) + 60, z: DROP_ZONE.z, label: 'DROP ZONE' };
    case 'beacon':
      return { x: BEACON.x, y: BEACON.y + 40, z: BEACON.z, label: 'BEACON' };
    case 'land':
      return { x: RUNWAY.x, y: RUNWAY.elevation + 30, z: RUNWAY.z, label: 'LAND · RWY 09' };
    default:
      return null;
  }
}

function say(run, text, kind = 'info') {
  run.messages.push({ text, kind, at: run.elapsed });
}

/**
 * Per-frame mission logic. `context` carries plane + events from the flight
 * model + cargo state; returns event strings for audio ('ring', 'drop-hit'…).
 */
export function stepMission(run, plane, dt, context) {
  const events = [];
  if (!run || run.finished) return events;
  run.elapsed += dt;

  if (run.elapsed > run.mission.timeLimit && run.stage !== 'free') {
    run.failed = 'Out of daylight — the manifest expired.';
    run.finished = true;
    events.push('failed');
    return events;
  }
  if (context.events.includes('crash') || context.events.includes('splash')) {
    run.failed = plane.lastTouchdown
      ? `${plane.lastTouchdown.rating} — ${plane.lastTouchdown.reason}.`
      : 'The Kestrel went down.';
    run.finished = true;
    events.push('failed');
    return events;
  }

  if (run.stage === 'rings') {
    const ring = RINGS[run.ringIndex];
    if (ring) {
      const dist = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
      if (dist < 52) {
        // Centre bonus: dead-centre passes pay double.
        const centreBonus = Math.round(clamp(1 - dist / 52, 0, 1) * 400);
        run.score += 600 + centreBonus;
        run.ringIndex += 1;
        events.push('ring');
        say(run, centreBonus > 260 ? `Ring ${run.ringIndex} — dead centre! +${600 + centreBonus}` : `Ring ${run.ringIndex} clear +${600 + centreBonus}`, 'good');
        if (run.ringIndex >= RINGS.length) {
          run.stage = 'land';
          say(run, 'All rings clear — bring her home to runway 09', 'good');
        }
      }
    }
  }

  if (run.stage === 'beacon') {
    const dist = Math.hypot(plane.x - BEACON.x, plane.z - BEACON.z);
    const heightAbove = plane.y - BEACON.y;
    if (dist < 260 && heightAbove < 190 && heightAbove > -40) {
      run.beaconMarked = true;
      run.score += 900;
      run.stage = 'land';
      events.push('beacon');
      say(run, 'Wreck marked — rescue boat dispatched. Race home!', 'good');
    }
  }

  if (run.stage === 'deliver' && context.cargoLanded && !run.cargoResult) {
    const dist = Math.hypot(context.cargoLanded.x - DROP_ZONE.x, context.cargoLanded.z - DROP_ZONE.z);
    run.cargoResult = { dist: Math.round(dist) };
    if (dist <= DROP_ZONE.radius) {
      const accuracy = Math.round(clamp(1 - dist / DROP_ZONE.radius, 0, 1) * 900);
      run.score += 700 + accuracy;
      say(run, `Cargo delivered ${Math.round(dist)} m from the cross +${700 + accuracy}`, 'good');
      events.push('drop-hit');
    } else if (dist <= DROP_ZONE.radius * 2.4) {
      run.score += 300;
      say(run, `Cargo down ${Math.round(dist)} m out — villagers will fetch it +300`, 'info');
      events.push('drop-near');
    } else {
      say(run, `Cargo lost ${Math.round(dist)} m from the zone — no delivery bonus`, 'bad');
      events.push('drop-miss');
    }
    run.stage = 'land';
  }

  // Landing completes any mission once its goal stage is done. A stopped
  // aircraft on the runway (or anywhere survivable) ends the run.
  if (run.stage === 'land' && plane.onGround && plane.speedKt < 6) {
    const touchdown = plane.lastTouchdown;
    let landingScore = 250;
    if (touchdown?.rating === 'BUTTER') landingScore = 1000;
    else if (touchdown?.rating === 'FIRM') landingScore = 650;
    else if (touchdown?.rating === 'HARD') landingScore = 300;
    else if (touchdown?.rating === 'BELLY LANDING') landingScore = 120;
    run.score += landingScore;
    // Time + fuel + damage settle the final manifest.
    const timeBonus = Math.max(0, Math.round((run.mission.timeLimit - run.elapsed) * 1.6));
    const fuelBonus = Math.round(plane.fuel * 4);
    const damagePenalty = Math.round(plane.damage * 9);
    run.score = Math.max(0, run.score + timeBonus + fuelBonus - damagePenalty);
    run.settlement = { landingScore, timeBonus, fuelBonus, damagePenalty };
    run.finished = true;
    events.push('complete');
  }

  if (run.stage === 'free' && plane.onGround && plane.speedKt < 3 && plane.fuel < 99) {
    plane.fuel = clamp(plane.fuel + dt * 14, 0, 100); // refuel on the strip
  }
  if (run.stage === 'land' && plane.onGround && plane.speedKt < 3 && plane.fuel < 40) {
    plane.fuel = clamp(plane.fuel + dt * 14, 0, 100);
  }
  return events;
}

export function starRating(run) {
  if (!run || run.failed) return 0;
  if (run.score >= 5200) return 3;
  if (run.score >= 3400) return 2;
  if (run.score >= 1600) return 1;
  return run.finished ? 1 : 0;
}
