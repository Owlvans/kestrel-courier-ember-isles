// Kestrel Courier — Ember Isles Flight.
// Golden-hour island courier flying: thread rings, drop cargo, mark a
// rescue beacon, and land it like you mean it. Canvas 2D, no libraries,
// no network. This file wires input, flight model, missions and rendering.

import { clamp, projectPoint, TUNING } from './config.js';
import { createInput } from './input.js';
import { createAircraft, stepFlight } from './flight-model.js';
import { buildScenery, buildClouds, terrainHeightAt, DROP_ZONE } from './world-terrain.js';
import {
  drawSky, drawSea, drawIslands, drawScenery, drawRunway, drawRings,
  drawDropZone, drawLighthouseAndBeacon, drawClouds, drawRain,
} from './render-sky.js';
import { drawChaseAircraft, drawCockpitShell } from './render-aircraft.js';
import { drawInstrumentPanel } from './instruments.js';
import { MISSIONS, createMissionRun, currentObjective, stepMission } from './missions.js';
import { createAudio } from './audio-synth.js';
import { drawHud, drawTitleScreen, drawDebrief, drawPauseOverlay } from './hud.js';
import { shotScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const scenery = buildScenery();
const clouds = buildClouds();

const params = new URLSearchParams(window.location.search);
const shot = shotScene(params.get('shot'));
if (shot) audio.setEnabled(false);

const view = { width: 1280, height: 720, horizonY: 360 };
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  view.width = window.innerWidth;
  view.height = window.innerHeight;
  canvas.width = Math.round(view.width * dpr);
  canvas.height = Math.round(view.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// --- Game state -------------------------------------------------------------
let screen = 'title'; // title | flying | paused | help | debrief
let selectedMission = 0;
let plane = createAircraft(MISSIONS[0].spawn);
let run = createMissionRun(MISSIONS[0]);
let cameraMode = 'chase'; // chase | cockpit
let weather = { storm: false };
let cargo = null;
let touchdownToast = null;
let beaconOverride = false;
let elapsedClock = 0;
let stallBeepAt = 0;

function startMission(index) {
  selectedMission = index;
  const mission = MISSIONS[index];
  plane = createAircraft(mission.spawn);
  run = createMissionRun(mission);
  cargo = null;
  touchdownToast = null;
  weather = { storm: false };
  beaconOverride = false;
  cameraMode = 'chase';
  screen = 'flying';
  statusLine.textContent = `${mission.title}. ${mission.goal}.`;
}

function applyShotScene(scene) {
  const mission = MISSIONS[scene.missionIndex];
  selectedMission = scene.missionIndex;
  plane = createAircraft({ ...mission.spawn, ...scene.plane });
  Object.assign(plane, scene.plane);
  plane.onGround = false;
  plane.engineOn = true;
  run = createMissionRun(mission);
  if (scene.stage) run.stage = scene.stage;
  if (scene.ringIndex !== undefined) run.ringIndex = scene.ringIndex;
  run.score = scene.score ?? 0;
  run.elapsed = scene.elapsed ?? 0;
  if (scene.cargoDropped) run.cargoDropped = true;
  cargo = scene.cargo ?? null;
  weather = scene.weather ?? { storm: false };
  beaconOverride = scene.beaconActive ?? false;
  cameraMode = scene.cameraMode;
  elapsedClock = scene.fixedTime;
  screen = 'flying';
}
if (shot) applyShotScene(shot);

// Title-screen backdrop: a slow orbit over Kestrel Cay at golden hour.
function titleCamera(time) {
  const angle = time * 0.045;
  return {
    plane: {
      x: Math.sin(angle) * 1500, y: 420, z: Math.cos(angle) * 1500,
      heading: angle + Math.PI / 2, pitch: -0.06, roll: 0.12,
      speedKt: 104, throttle: 0.62, fuel: 80, damage: 0,
      gearDown: false, flaps: 0, verticalMps: 0, stalled: false,
      onGround: false, engineOn: true, propAngle: time * 30,
    },
  };
}

function cameraFor(flightPlane) {
  if (cameraMode === 'cockpit') {
    return {
      x: flightPlane.x + Math.sin(flightPlane.heading) * 4,
      y: flightPlane.y + 2.2,
      z: flightPlane.z + Math.cos(flightPlane.heading) * 4,
      heading: flightPlane.heading,
      pitch: flightPlane.pitch,
      roll: flightPlane.roll * 0.92,
    };
  }
  const back = 34;
  return {
    x: flightPlane.x - Math.sin(flightPlane.heading) * back,
    y: flightPlane.y + 9.5,
    z: flightPlane.z - Math.cos(flightPlane.heading) * back,
    heading: flightPlane.heading,
    pitch: flightPlane.pitch * 0.72,
    roll: flightPlane.roll * 0.55,
  };
}

function dropCargo() {
  if (cargo || run.cargoDropped || plane.onGround) return;
  const speedMps = plane.speedKt / TUNING.knotsPerMps;
  cargo = {
    x: plane.x, y: plane.y - 4, z: plane.z,
    vx: Math.sin(plane.heading) * speedMps * 0.92,
    vy: plane.verticalMps,
    vz: Math.cos(plane.heading) * speedMps * 0.92,
    chuteOpen: false, landed: false, age: 0,
  };
  run.cargoDropped = true;
  audio.dropWhistle();
  run.messages.push({ text: 'Cargo away!', kind: 'info', at: run.elapsed });
}

function stepCargo(dt) {
  if (!cargo || cargo.landed) return null;
  cargo.age = (cargo.age ?? 0) + dt;
  if (cargo.age > 0.9) cargo.chuteOpen = true;
  if (cargo.chuteOpen) {
    cargo.vy = Math.max(cargo.vy - 2.2 * dt, -8.5);
    cargo.vx *= Math.exp(-0.55 * dt);
    cargo.vz *= Math.exp(-0.55 * dt);
  } else {
    cargo.vy -= TUNING.gravityMps2 * dt;
  }
  cargo.x += cargo.vx * dt;
  cargo.y += cargo.vy * dt;
  cargo.z += cargo.vz * dt;
  const groundY = terrainHeightAt(cargo.x, cargo.z);
  if (cargo.y <= groundY + 2) {
    cargo.y = groundY + 2;
    cargo.landed = true;
    const dist = Math.hypot(cargo.x - DROP_ZONE.x, cargo.z - DROP_ZONE.z);
    audio.cargoThump(dist <= DROP_ZONE.radius);
    return { x: cargo.x, z: cargo.z };
  }
  return null;
}

function drawCargo(ctx2, camera) {
  if (!cargo) return;
  const p = projectPoint(camera, view, cargo.x, cargo.y, cargo.z);
  if (!p) return;
  const s = clamp(p.scale, 0.12, 1.5);
  if (cargo.chuteOpen && !cargo.landed) {
    // Amber-and-cream canopy with shroud lines.
    ctx2.beginPath();
    ctx2.arc(p.x, p.y - 34 * s, 30 * s, Math.PI, 0);
    ctx2.closePath();
    ctx2.fillStyle = '#f2a93b';
    ctx2.fill();
    ctx2.beginPath();
    ctx2.arc(p.x, p.y - 34 * s, 30 * s, Math.PI * 1.25, Math.PI * 1.75);
    ctx2.closePath();
    ctx2.fillStyle = '#f7ead2';
    ctx2.fill();
    ctx2.strokeStyle = 'rgba(247,234,210,0.9)';
    ctx2.lineWidth = Math.max(1, 1.6 * s);
    for (const side of [-1, -0.4, 0.4, 1]) {
      ctx2.beginPath();
      ctx2.moveTo(p.x + side * 28 * s, p.y - 34 * s);
      ctx2.lineTo(p.x, p.y - 8 * s);
      ctx2.stroke();
    }
  }
  // Crate with coral cross marking.
  const w = 17 * s;
  ctx2.fillStyle = '#8a5a33';
  ctx2.fillRect(p.x - w / 2, p.y - w / 2, w, w);
  ctx2.strokeStyle = '#5c3d22';
  ctx2.lineWidth = Math.max(1, 2 * s);
  ctx2.strokeRect(p.x - w / 2, p.y - w / 2, w, w);
  ctx2.strokeStyle = '#e4573d';
  ctx2.beginPath();
  ctx2.moveTo(p.x - w / 2, p.y); ctx2.lineTo(p.x + w / 2, p.y);
  ctx2.moveTo(p.x, p.y - w / 2); ctx2.lineTo(p.x, p.y + w / 2);
  ctx2.stroke();
}

function renderWorld(flightPlane, time) {
  const camera = cameraFor(flightPlane);
  view.horizonY = view.height * (cameraMode === 'cockpit' ? 0.42 : 0.52)
    + Math.tan(camera.pitch) * view.height * 0.4;
  drawSky(ctx, view, camera, weather);
  drawSea(ctx, view, camera, time, weather);
  drawIslands(ctx, view, camera, time, weather);
  drawRunway(ctx, view, camera, time);
  drawScenery(ctx, view, camera, scenery, time, weather);
  if (run.mission.id === 'delivery') drawDropZone(ctx, view, camera, time);
  drawLighthouseAndBeacon(ctx, view, camera, time,
    beaconOverride || run.stage === 'beacon');
  drawRings(ctx, view, camera, run.mission.id === 'rings' ? run.ringIndex : -1, time);
  drawCargo(ctx, camera);
  drawClouds(ctx, view, camera, clouds, time, weather);
  if (weather.storm) drawRain(ctx, view, time);
  return camera;
}

function handleGlobalKeys() {
  if (input.consume('KeyM')) {
    const muted = audio.toggleMute();
    statusLine.textContent = muted ? 'Sound muted.' : 'Sound on.';
  }
  if (screen === 'title') {
    for (let i = 0; i < 4; i++) {
      if (input.consume(`Digit${i + 1}`)) { selectedMission = i; audio.uiClick(); }
    }
    if (input.consume('Enter') || input.consume('Space')) {
      audio.start();
      audio.uiClick();
      startMission(selectedMission);
    }
    return;
  }
  if (screen === 'debrief') {
    if (input.consume('Enter') || input.consume('KeyR')) startMission(selectedMission);
    else if (input.consume('Escape')) screen = 'title';
    return;
  }
  if (screen === 'paused' || screen === 'help') {
    if (input.consume('KeyP') || input.consume('Escape') || input.consume('KeyH')) {
      screen = 'flying';
      audio.start();
    } else if (input.consume('KeyR')) startMission(selectedMission);
    else if (input.consume('KeyQ')) screen = 'title';
    return;
  }
  // Flying.
  if (input.consume('KeyP') || input.consume('Escape')) {
    screen = 'paused';
    audio.silence();
  } else if (input.consume('KeyH')) {
    screen = 'help';
    audio.silence();
  } else if (input.consume('KeyR')) {
    startMission(selectedMission);
  } else if (input.consume('KeyC')) {
    cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
    audio.uiClick();
  } else if (input.consume('KeyF')) {
    plane.flaps = (plane.flaps + 1) % 3;
    audio.flapWhir();
    statusLine.textContent = plane.flaps === 0 ? 'Flaps up.' : `Flaps stage ${plane.flaps}.`;
  } else if (input.consume('KeyG')) {
    plane.gearDown = !plane.gearDown;
    audio.gearClunk();
    statusLine.textContent = plane.gearDown ? 'Gear down.' : 'Gear up.';
  } else if (input.consume('Space')) {
    if (run.mission.id === 'delivery') dropCargo();
  }
  if (input.consume('Pointer')) audio.start();
}

function readControls() {
  let rollInput = 0;
  let pitchInput = 0;
  if (input.held('ArrowLeft', 'KeyA')) rollInput -= 1;
  if (input.held('ArrowRight', 'KeyD')) rollInput += 1;
  if (input.held('ArrowUp')) pitchInput += 1;
  if (input.held('ArrowDown')) pitchInput -= 1;
  // Mouse steer blends in when the pointer has moved and no keys fight it.
  if (input.mouse.seen && rollInput === 0) rollInput = clamp(input.mouse.x * 1.5, -1, 1);
  if (input.mouse.seen && pitchInput === 0) pitchInput = clamp(-input.mouse.y * 1.4, -1, 1);
  let throttleDelta = 0;
  if (input.held('KeyW')) throttleDelta += 0.55;
  if (input.held('KeyS')) throttleDelta -= 0.55;
  return { rollInput, pitchInput, throttleDelta, wind: run.mission.wind };
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - lastTimestamp) / 1000, 0, 0.05);
  lastTimestamp = now;
  if (!shot) elapsedClock += dt;
  const time = elapsedClock;

  handleGlobalKeys();

  if (screen === 'title') {
    const backdrop = titleCamera(time);
    cameraMode = 'chase';
    renderWorld(backdrop.plane, time);
    drawTitleScreen(ctx, view, selectedMission, time);
    input.drainFrame();
    return;
  }

  if (screen === 'flying' && !shot) {
    const controls = readControls();
    const flightEvents = stepFlight(plane, controls, dt, time);
    const cargoLanded = stepCargo(dt);
    const missionEvents = stepMission(run, plane, dt, { events: flightEvents, cargoLanded });

    for (const event of flightEvents) {
      if (event === 'touchdown' && plane.lastTouchdown) {
        touchdownToast = { ...plane.lastTouchdown, at: time };
        audio.touchdownThump(plane.lastTouchdown.rating === 'HARD');
        statusLine.textContent = `Touchdown: ${plane.lastTouchdown.rating}. ${plane.lastTouchdown.reason}.`;
      }
      if (event === 'crash' || event === 'splash') audio.crash();
      if (event === 'liftoff') statusLine.textContent = 'Airborne.';
    }
    for (const event of missionEvents) {
      if (event === 'ring') audio.ringChime();
      if (event === 'beacon') audio.beaconPing();
      if (event === 'complete') audio.completeFanfare();
      if (event === 'complete' || event === 'failed') {
        screen = 'debrief';
        audio.silence();
        statusLine.textContent = run.failed ?? `Mission complete. Score ${run.score}.`;
      }
    }
    if (plane.stalled && time - stallBeepAt > 0.55) {
      stallBeepAt = time;
      audio.stallBeep();
    }
    audio.update(plane);
  }

  const camera = renderWorld(plane, time);
  if (cameraMode === 'chase') {
    const size = Math.min(view.width * 0.34, 430);
    drawChaseAircraft(ctx, view.width / 2, view.height * 0.66, size, plane, time);
  } else {
    const panel = drawCockpitShell(ctx, view, plane);
    drawInstrumentPanel(ctx, panel, plane, plane.y * TUNING.feetPerMeter);
  }
  drawHud(ctx, view, {
    plane, run, camera, time,
    objective: currentObjective(run), cameraMode,
    touchdownToast,
  });
  if (screen === 'paused') drawPauseOverlay(ctx, view, false);
  if (screen === 'help') drawPauseOverlay(ctx, view, true);
  if (screen === 'debrief') drawDebrief(ctx, view, run, plane);
  input.drainFrame();
}
requestAnimationFrame(frame);

// Small handle for automated playtests: read-only state snapshot.
window.__kestrel = {
  snapshot: () => ({
    screen, cameraMode,
    mission: run.mission.id, stage: run.stage, score: run.score,
    ringIndex: run.ringIndex, finished: run.finished, failed: run.failed,
    plane: {
      x: Math.round(plane.x), y: Math.round(plane.y), z: Math.round(plane.z),
      heading: plane.heading, pitch: plane.pitch, roll: plane.roll,
      speedKt: Math.round(plane.speedKt), throttle: plane.throttle,
      fuel: Math.round(plane.fuel), damage: Math.round(plane.damage),
      gearDown: plane.gearDown, flaps: plane.flaps, onGround: plane.onGround,
      stalled: plane.stalled,
    },
    cargo: cargo ? { x: Math.round(cargo.x), y: Math.round(cargo.y), landed: cargo.landed } : null,
  }),
  startMission,
};
