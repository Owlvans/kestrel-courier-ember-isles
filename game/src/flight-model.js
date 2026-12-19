// Flight model: throttle/energy discipline, bank-to-turn, stall, flap and
// gear drag, wind gusts, fuel burn and damage. Arcade-honest, not a sim,
// but every control the HUD promises actually changes the flight.

import { clamp, lerp, TUNING, angleDelta } from './config.js';
import { terrainHeightAt, isOverRunway, RUNWAY } from './world-terrain.js';

export function createAircraft(spawn) {
  return {
    x: spawn.x, y: spawn.y, z: spawn.z,
    heading: spawn.heading,
    pitch: 0, roll: 0,
    speedKt: spawn.speedKt ?? 0,
    verticalMps: 0,
    throttle: spawn.throttle ?? 0,
    fuel: spawn.fuel ?? 100,
    damage: 0,
    gearDown: spawn.gearDown ?? true,
    flaps: 0, // 0, 1, 2 stages
    onGround: spawn.onGround ?? false,
    stalled: false,
    engineOn: true,
    propAngle: 0,
    gustPhase: Math.random() * 10,
    lastTouchdown: null,
  };
}

/**
 * Advance the aircraft one step. `controls` = {throttleDelta, rollInput,
 * pitchInput, wind}. Returns a list of event strings ('stall', 'touchdown',
 * 'crash', 'splash', 'terrain-strike') for audio/HUD feedback.
 */
export function stepFlight(plane, controls, dt, timeSeconds) {
  const events = [];
  const speedMps = plane.speedKt / TUNING.knotsPerMps;

  // --- Throttle and energy -------------------------------------------------
  plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt, 0, 1);
  if (plane.fuel <= 0) { plane.throttle = 0; plane.engineOn = false; }
  const flapDrag = plane.flaps * 9;
  const gearDrag = plane.gearDown ? 7 : 0;
  const climbDrag = Math.sin(plane.pitch) * 46;
  const targetSpeed = plane.onGround
    ? plane.throttle * 128
    : 34 + plane.throttle * 128 - flapDrag - gearDrag - climbDrag;
  const accelRate = plane.onGround ? 0.55 : 0.34;
  plane.speedKt = clamp(lerp(plane.speedKt, targetSpeed, 1 - Math.exp(-accelRate * dt)), 0, TUNING.maxSpeedKt);

  // Fuel: idle sip to full-power gulp; the campaign missions make it matter.
  if (plane.engineOn) plane.fuel = clamp(plane.fuel - (0.14 + plane.throttle * 0.85) * dt, 0, 100);

  // --- Attitude -------------------------------------------------------------
  const authority = clamp(plane.speedKt / 85, 0.25, 1.15);
  const targetRoll = controls.rollInput * 0.92 * authority;
  plane.roll = lerp(plane.roll, targetRoll, 1 - Math.exp(-3.2 * dt));
  const stallSpeed = TUNING.stallSpeedKt - plane.flaps * 6;
  plane.stalled = !plane.onGround && plane.speedKt < stallSpeed;
  let targetPitch = controls.pitchInput * 0.42 * authority;
  if (plane.stalled) {
    targetPitch = -0.34; // nose drops; recover with throttle + gentle pitch
    if (!plane.wasStalled) events.push('stall');
  }
  plane.wasStalled = plane.stalled;
  plane.pitch = lerp(plane.pitch, targetPitch, 1 - Math.exp(-2.6 * dt));

  // Bank-to-turn: steeper bank turns faster, slower speed turns tighter.
  if (!plane.onGround) {
    const turnRate = Math.sin(plane.roll) * 0.62 * clamp(95 / Math.max(plane.speedKt, 40), 0.55, 1.5);
    plane.heading += turnRate * dt;
  } else if (plane.speedKt > 4) {
    plane.heading += controls.rollInput * 0.35 * dt * clamp(30 / plane.speedKt, 0.4, 1.4);
  }

  // --- Wind gusts -----------------------------------------------------------
  plane.gustPhase += dt;
  const gust = controls.wind * (Math.sin(timeSeconds * 0.9 + plane.gustPhase) * 0.6
    + Math.sin(timeSeconds * 2.7) * 0.4);
  const windDriftX = gust * 6;
  const windDriftZ = controls.wind * 4;

  // --- Motion ---------------------------------------------------------------
  const liftFactor = clamp((plane.speedKt - stallSpeed + 18) / 34, 0, 1);
  let vertical = Math.sin(plane.pitch) * speedMps * 0.92;
  if (!plane.onGround) vertical -= (1 - liftFactor) * 11; // sink when slow
  if (plane.flaps > 0 && !plane.onGround) vertical += plane.flaps * 0.7;
  plane.verticalMps = lerp(plane.verticalMps, vertical, 1 - Math.exp(-2.2 * dt));

  plane.x += (Math.sin(plane.heading) * speedMps + windDriftX) * dt;
  plane.z += (Math.cos(plane.heading) * speedMps + windDriftZ) * dt;
  if (!plane.onGround) plane.y += plane.verticalMps * dt;

  // Soft world edge: a gentle headwind wall far beyond the islands.
  const distFromCentre = Math.hypot(plane.x, plane.z);
  if (distFromCentre > TUNING.worldRadiusM) {
    const push = (distFromCentre - TUNING.worldRadiusM) / distFromCentre;
    plane.x -= plane.x * push;
    plane.z -= plane.z * push;
  }

  plane.propAngle += dt * (4 + plane.throttle * 46);

  // --- Ground contact ---------------------------------------------------------
  const groundY = terrainHeightAt(plane.x, plane.z);
  const gearHeight = plane.gearDown ? 3.2 : 1.4;
  const floorY = groundY + gearHeight;

  if (plane.onGround) {
    plane.y = floorY;
    plane.pitch = lerp(plane.pitch, 0.03, 1 - Math.exp(-4 * dt));
    plane.roll = lerp(plane.roll, 0, 1 - Math.exp(-4 * dt));
    // Rotate: enough speed + pitch input lifts off.
    if (plane.speedKt > stallSpeed + 14 && controls.pitchInput > 0.25) {
      plane.onGround = false;
      plane.y += 1.5;
      events.push('liftoff');
    }
    // Rolling off the strip into rough ground shakes the airframe.
    if (!isOverRunway(plane.x, plane.z) && plane.speedKt > 46) {
      plane.damage = clamp(plane.damage + dt * 6, 0, 100);
      if (plane.damage >= 100) events.push('crash');
    }
  } else if (plane.y <= floorY) {
    plane.y = floorY;
    const sinkFpm = -plane.verticalMps * 196.85;
    const overRunway = isOverRunway(plane.x, plane.z);
    const runwayAlign = Math.abs(angleDelta(plane.heading, RUNWAY.heading));
    const runwayAlignReverse = Math.abs(angleDelta(plane.heading, RUNWAY.heading + Math.PI));
    const aligned = Math.min(runwayAlign, runwayAlignReverse) < 0.35;
    const verdict = judgeTouchdown({ sinkFpm, speedKt: plane.speedKt, gearDown: plane.gearDown, overRunway, aligned, groundY });
    plane.lastTouchdown = { ...verdict, sinkFpm: Math.round(sinkFpm), speedKt: Math.round(plane.speedKt) };
    plane.damage = clamp(plane.damage + verdict.damage, 0, 100);
    events.push(verdict.event);
    if (verdict.survivable) {
      plane.onGround = true;
      plane.verticalMps = 0;
      if (!plane.gearDown) plane.speedKt = Math.min(plane.speedKt, 26); // belly slide
    }
  }
  return events;
}

/** Rate a touchdown the way a check pilot would, with the reason attached. */
export function judgeTouchdown({ sinkFpm, speedKt, gearDown, overRunway, aligned, groundY }) {
  if (groundY <= 0.5) {
    return speedKt > 78 || sinkFpm > 650
      ? { rating: 'CRASH', reason: 'hit the sea too fast', damage: 100, event: 'crash', survivable: false }
      : { rating: 'DITCHED', reason: 'gentle water landing — hull flooded', damage: 55, event: 'splash', survivable: false };
  }
  if (!overRunway && (sinkFpm > 520 || speedKt > 104)) {
    return { rating: 'CRASH', reason: 'struck rough terrain hard', damage: 100, event: 'crash', survivable: false };
  }
  if (!gearDown) {
    return sinkFpm > 420
      ? { rating: 'CRASH', reason: 'belly-flopped with gear up', damage: 100, event: 'crash', survivable: false }
      : { rating: 'BELLY LANDING', reason: 'gear was up — prop and belly scraped', damage: 42, event: 'touchdown', survivable: true };
  }
  if (sinkFpm > 780) return { rating: 'CRASH', reason: `slammed in at ${Math.round(sinkFpm)} fpm`, damage: 100, event: 'crash', survivable: false };
  if (!aligned && overRunway && speedKt > 72) {
    return { rating: 'HARD', reason: 'landed across the runway heading', damage: 26, event: 'touchdown', survivable: true };
  }
  if (sinkFpm <= 170 && speedKt <= 86) return { rating: 'BUTTER', reason: 'greased it — barely a chirp', damage: 0, event: 'touchdown', survivable: true };
  if (sinkFpm <= 380) return { rating: 'FIRM', reason: 'positive arrival, no harm done', damage: 3, event: 'touchdown', survivable: true };
  return { rating: 'HARD', reason: `arrived at ${Math.round(sinkFpm)} fpm — gear took a beating`, damage: 18, event: 'touchdown', survivable: true };
}
