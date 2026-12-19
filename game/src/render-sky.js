// World rendering: golden-hour sky, sun glitter sea, layered islands,
// runway with PAPI lights, courier rings, villages and the lighthouse.
// Everything is projected from the same camera the HUD marker uses.

import { PALETTE, clamp, lerp, projectPoint, seededRandom } from './config.js';
import { ISLANDS, RUNWAY, RINGS, DROP_ZONE, BEACON, LIGHTHOUSE, terrainHeightAt } from './world-terrain.js';

export function drawSky(ctx, view, camera, weather) {
  const horizon = view.horizonY;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
  if (weather.storm) {
    grad.addColorStop(0, '#22383f');
    grad.addColorStop(0.55, '#3d5a5e');
    grad.addColorStop(1, '#8a7a5c');
  } else {
    grad.addColorStop(0, '#12455c');
    grad.addColorStop(0.42, '#1d7f86');
    grad.addColorStop(0.74, '#e8a558');
    grad.addColorStop(1, '#ffd98a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, Math.max(horizon, 0) + 2);

  // Sun low over the western sea (heading 270°), with a warm halo.
  const sun = projectPoint(camera, view, camera.x - 6000, camera.y + 260, camera.z + 900);
  if (sun && sun.y < horizon + 60) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, view.height * 0.42);
    halo.addColorStop(0, weather.storm ? 'rgba(255,201,94,0.35)' : 'rgba(255,214,130,0.85)');
    halo.addColorStop(0.25, 'rgba(242,169,59,0.35)');
    halo.addColorStop(1, 'rgba(242,169,59,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, view.width, view.height);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, view.height * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = weather.storm ? '#d9c49a' : '#ffe9b0';
    ctx.fill();
  }
  return sun;
}

export function drawSea(ctx, view, camera, time, weather) {
  const horizon = view.horizonY;
  const grad = ctx.createLinearGradient(0, horizon, 0, view.height);
  if (weather.storm) {
    grad.addColorStop(0, '#274b52');
    grad.addColorStop(1, '#0d2f38');
  } else {
    grad.addColorStop(0, '#2a8a94');
    grad.addColorStop(0.35, PALETTE.sea);
    grad.addColorStop(1, '#0c3d4a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, horizon, view.width, view.height - horizon);

  // Sun-glitter lane + moving wave flecks, denser near the camera.
  const rand = seededRandom(4242);
  ctx.save();
  for (let i = 0; i < 340; i++) {
    const lane = rand();
    const depthBand = Math.pow(rand(), 1.7);
    const y = horizon + depthBand * (view.height - horizon);
    const spread = view.width * (0.06 + depthBand * 0.75);
    const centreBias = (lane - 0.5) * 2;
    const x = view.width * 0.38 + centreBias * spread
      + Math.sin(time * 1.4 + i * 1.7) * 6 * depthBand;
    const w = 3 + depthBand * 26 * rand();
    const alpha = (1 - depthBand * 0.55) * (weather.storm ? 0.16 : 0.5);
    ctx.fillStyle = i % 3 === 0
      ? `rgba(255,201,94,${alpha})`
      : `rgba(190,240,235,${alpha * 0.7})`;
    ctx.fillRect(x, y, w, Math.max(1, depthBand * 2.4));
  }
  ctx.restore();
}

function islandLayerColour(island, t, storm) {
  // t: 0 shore -> 1 peak. Cream beach, teal forest, rock, ember crater.
  if (t < 0.1) return storm ? '#c9b98f' : PALETTE.sand;
  if (t < 0.34) return storm ? '#1a4a44' : PALETTE.forestLight;
  if (t < 0.62) return storm ? '#143c3a' : PALETTE.forest;
  if (t < 0.85) return island.kind === 'volcano' ? PALETTE.rock : (storm ? '#1d4f47' : '#256b57');
  return island.kind === 'volcano' ? '#3c3a44' : '#2e7d63';
}

export function drawIslands(ctx, view, camera, time, weather) {
  const sorted = [...ISLANDS]
    .map((island) => ({ island, dist: Math.hypot(island.x - camera.x, island.z - camera.z) }))
    .sort((a, b) => b.dist - a.dist);

  for (const { island, dist } of sorted) {
    if (dist > 9500) continue;
    const layers = 9;
    for (let layer = 0; layer <= layers; layer++) {
      const t = layer / layers;
      const ringRadius = island.radius * (1 - t * 0.94);
      const ringHeight = island.peak * Math.pow(t, 1.55);
      ctx.beginPath();
      let started = false;
      const steps = 44;
      for (let i = 0; i <= steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        const wobble = 1 + 0.07 * Math.sin(angle * 5 + island.x * 0.01) * t
          + 0.05 * Math.sin(angle * 9 + island.z * 0.02);
        const px = island.x + Math.cos(angle) * ringRadius * wobble;
        const pz = island.z + Math.sin(angle) * ringRadius * wobble;
        const py = layer === 0 ? 1.5 : Math.max(ringHeight * wobble, terrainHeightAt(px, pz) * 0.98);
        const p = projectPoint(camera, view, px, py, pz);
        if (!p) { started = false; continue; }
        if (!started) { ctx.moveTo(p.x, p.y); started = true; }
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.fillStyle = islandLayerColour(island, t, weather.storm);
      ctx.fill();
      if (layer === 0) {
        // Cream surf line where sand meets sea.
        ctx.strokeStyle = 'rgba(247,234,210,0.85)';
        ctx.lineWidth = clamp(900 / Math.max(dist, 200), 1, 4);
        ctx.stroke();
      }
    }
    // Volcano crater ember + drifting smoke plume.
    if (island.kind === 'volcano') {
      const crater = projectPoint(camera, view, island.x, island.peak * 0.99, island.z);
      if (crater) {
        const r = clamp(crater.scale * island.radius * 0.07, 2, 46);
        const glow = ctx.createRadialGradient(crater.x, crater.y, 1, crater.x, crater.y, r * 2.4);
        glow.addColorStop(0, 'rgba(255,122,92,0.95)');
        glow.addColorStop(0.4, 'rgba(228,87,61,0.55)');
        glow.addColorStop(1, 'rgba(228,87,61,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(crater.x, crater.y, r * 2.4, r * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(247,234,210,0.5)';
        for (let i = 0; i < 6; i++) {
          const drift = ((time * 14 + i * 46) % 300);
          const puffR = r * (0.5 + drift / 220);
          ctx.beginPath();
          ctx.arc(crater.x + drift * crater.scale * 0.9, crater.y - drift * crater.scale * 1.15, puffR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

export function drawScenery(ctx, view, camera, scenery, time, weather) {
  const items = [];
  for (const house of scenery.houses) items.push({ kind: 'house', ...house, dist: Math.hypot(house.x - camera.x, house.z - camera.z) });
  for (const palm of scenery.palms) items.push({ kind: 'palm', ...palm, dist: Math.hypot(palm.x - camera.x, palm.z - camera.z) });
  for (const boat of scenery.boats) items.push({ kind: 'boat', ...boat, y: 0, dist: Math.hypot(boat.x - camera.x, boat.z - camera.z) });
  items.sort((a, b) => b.dist - a.dist);

  for (const item of items) {
    if (item.dist > 4200) continue;
    const base = projectPoint(camera, view, item.x, item.y, item.z);
    if (!base) continue;
    const s = base.scale;
    if (item.kind === 'house') {
      const w = clamp(item.size * s, 1.5, 60);
      const h = w * 0.72;
      ctx.fillStyle = weather.storm ? '#d8c8a4' : PALETTE.cream;
      ctx.fillRect(base.x - w / 2, base.y - h, w, h);
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.62, base.y - h);
      ctx.lineTo(base.x, base.y - h - w * 0.42);
      ctx.lineTo(base.x + w * 0.62, base.y - h);
      ctx.closePath();
      ctx.fillStyle = item.roof > 0.5 ? PALETTE.coral : PALETTE.teal;
      ctx.fill();
      if (item.lit && w > 4) {
        ctx.fillStyle = PALETTE.saffron;
        ctx.fillRect(base.x - w * 0.22, base.y - h * 0.62, w * 0.16, h * 0.3);
        ctx.fillRect(base.x + w * 0.1, base.y - h * 0.62, w * 0.16, h * 0.3);
      }
    } else if (item.kind === 'palm') {
      const h = clamp(item.height * s, 1, 70);
      if (h < 3) continue;
      ctx.strokeStyle = '#5c4a33';
      ctx.lineWidth = clamp(h * 0.07, 1, 4);
      ctx.beginPath();
      ctx.moveTo(base.x, base.y);
      ctx.quadraticCurveTo(base.x + item.lean * h * 0.4, base.y - h * 0.6, base.x + item.lean * h, base.y - h);
      ctx.stroke();
      ctx.strokeStyle = weather.storm ? '#1d5c4c' : PALETTE.forestLight;
      ctx.lineWidth = clamp(h * 0.09, 1, 5);
      for (let frond = 0; frond < 5; frond++) {
        const a = -Math.PI / 2 + (frond - 2) * 0.55;
        ctx.beginPath();
        ctx.moveTo(base.x + item.lean * h, base.y - h);
        ctx.quadraticCurveTo(
          base.x + item.lean * h + Math.cos(a) * h * 0.34, base.y - h + Math.sin(a) * h * 0.3,
          base.x + item.lean * h + Math.cos(a) * h * 0.52, base.y - h + Math.sin(a) * h * 0.3 + h * 0.16,
        );
        ctx.stroke();
      }
    } else {
      const w = clamp(26 * s, 1.5, 54);
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath();
      ctx.moveTo(base.x - w / 2, base.y);
      ctx.lineTo(base.x + w / 2, base.y);
      ctx.lineTo(base.x + w * 0.32, base.y + w * 0.16);
      ctx.lineTo(base.x - w * 0.32, base.y + w * 0.16);
      ctx.closePath();
      ctx.fill();
      if (item.sail && w > 5) {
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(base.x, base.y - w * 0.95);
        ctx.lineTo(base.x + w * 0.44, base.y - w * 0.08);
        ctx.closePath();
        ctx.fillStyle = 'rgba(247,234,210,0.94)';
        ctx.fill();
      }
      // Wake fleck behind the hull.
      ctx.fillStyle = 'rgba(247,234,210,0.4)';
      ctx.fillRect(base.x - w * 0.7, base.y + w * 0.2, w * 1.4, Math.max(1, w * 0.05));
    }
  }
}

export function drawRunway(ctx, view, camera, time) {
  const halfL = RUNWAY.length / 2;
  const halfW = RUNWAY.width / 2;
  const corners = [
    [RUNWAY.x - halfL, RUNWAY.z - halfW], [RUNWAY.x + halfL, RUNWAY.z - halfW],
    [RUNWAY.x + halfL, RUNWAY.z + halfW], [RUNWAY.x - halfL, RUNWAY.z + halfW],
  ].map(([x, z]) => projectPoint(camera, view, x, RUNWAY.elevation + 0.4, z));
  if (corners.some((p) => !p)) return;
  ctx.beginPath();
  corners.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = '#46525a';
  ctx.fill();
  ctx.strokeStyle = PALETTE.cream;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Threshold piano keys + centreline dashes + touchdown zone marks.
  const quad = (x0, z0, x1, z1, colour) => {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
      .map(([x, z]) => projectPoint(camera, view, x, RUNWAY.elevation + 0.7, z));
    if (pts.some((p) => !p)) return;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = colour;
    ctx.fill();
  };
  for (const endSign of [-1, 1]) {
    for (let stripe = -2; stripe <= 2; stripe++) {
      quad(
        RUNWAY.x + endSign * (halfL - 34), RUNWAY.z + stripe * 8 - 2.4,
        RUNWAY.x + endSign * (halfL - 6), RUNWAY.z + stripe * 8 + 2.4,
        PALETTE.cream,
      );
    }
  }
  for (let dash = -halfL + 60; dash < halfL - 50; dash += 44) {
    quad(RUNWAY.x + dash, RUNWAY.z - 1.6, RUNWAY.x + dash + 24, RUNWAY.z + 1.6, PALETTE.cream);
  }
  // Edge lights, amber, brighter as dusk deepens.
  for (let x = -halfL; x <= halfL; x += 52) {
    for (const side of [-1, 1]) {
      const p = projectPoint(camera, view, RUNWAY.x + x, RUNWAY.elevation + 1.6, RUNWAY.z + side * (halfW + 3));
      if (!p) continue;
      const r = clamp(p.scale * 2.6, 1.8, 7);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.saffron;
      ctx.fill();
    }
  }
  // Approach lights: a sequenced row of white flashers west of the
  // threshold plus green threshold bar, so the strip reads on final.
  for (let i = 1; i <= 7; i++) {
    const p = projectPoint(camera, view, RUNWAY.x - halfL - i * 42, RUNWAY.elevation + 2.2, RUNWAY.z);
    if (!p) continue;
    const flash = ((time * 1.6 + i * 0.14) % 1) < 0.22;
    const r = clamp(p.scale * (flash ? 4.2 : 2.6), 2, 9);
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
    glow.addColorStop(0, flash ? 'rgba(255,255,240,0.95)' : 'rgba(255,233,176,0.75)');
    glow.addColorStop(1, 'rgba(255,233,176,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = -3; i <= 3; i++) {
    const p = projectPoint(camera, view, RUNWAY.x - halfL, RUNWAY.elevation + 1.8, RUNWAY.z + i * 6.5);
    if (!p) continue;
    ctx.fillStyle = '#3aff8a';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 2.4, 1.8, 6.5), 0, Math.PI * 2); ctx.fill();
  }
  // PAPI: two white, two red beside the west threshold.
  const papiColours = ['#ffffff', '#ffffff', PALETTE.coral, PALETTE.coral];
  papiColours.forEach((colour, i) => {
    const p = projectPoint(camera, view, RUNWAY.x - halfL + 90, RUNWAY.elevation + 2, RUNWAY.z - halfW - 16 - i * 7);
    if (!p) return;
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(p.scale * 2.2, 1.6, 6), 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  });
  // Apron + hangar + windsock near mid-field.
  quad(RUNWAY.x - 60, RUNWAY.z + halfW + 8, RUNWAY.x + 90, RUNWAY.z + halfW + 64, '#3a4448');
  const hangar = projectPoint(camera, view, RUNWAY.x + 150, RUNWAY.elevation, RUNWAY.z + halfW + 52);
  if (hangar) {
    const w = clamp(hangar.scale * 64, 4, 150);
    ctx.fillStyle = PALETTE.teal;
    ctx.fillRect(hangar.x - w / 2, hangar.y - w * 0.42, w, w * 0.42);
    ctx.beginPath();
    ctx.arc(hangar.x, hangar.y - w * 0.42, w / 2, Math.PI, 0);
    ctx.fillStyle = PALETTE.amber;
    ctx.fill();
  }
  const sockBase = projectPoint(camera, view, RUNWAY.x - 130, RUNWAY.elevation, RUNWAY.z - halfW - 30);
  const sockTop = projectPoint(camera, view, RUNWAY.x - 130, RUNWAY.elevation + 17, RUNWAY.z - halfW - 30);
  if (sockBase && sockTop) {
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flutter = Math.sin(time * 6) * 3;
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + clamp(sockTop.scale * 15, 6, 34), sockTop.y + 3 + flutter);
    ctx.lineTo(sockTop.x, sockTop.y + clamp(sockTop.scale * 4, 2, 9));
    ctx.closePath();
    ctx.fillStyle = PALETTE.coral;
    ctx.fill();
  }
}

export function drawRings(ctx, view, camera, activeIndex, time) {
  RINGS.forEach((ring, index) => {
    const centre = projectPoint(camera, view, ring.x, ring.y, ring.z);
    if (!centre) return;
    const isActive = index === activeIndex;
    const isDone = index < activeIndex;
    const radius = 46;
    // Ring plane faces its flight heading: sample the circle in 3D.
    const rightX = Math.cos(ring.heading);
    const rightZ = -Math.sin(ring.heading);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const px = ring.x + rightX * Math.cos(a) * radius;
      const pz = ring.z + rightZ * Math.cos(a) * radius;
      const py = ring.y + Math.sin(a) * radius;
      const p = projectPoint(camera, view, px, py, pz);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; }
      else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    const pulse = isActive ? 0.75 + Math.sin(time * 4) * 0.25 : 1;
    ctx.strokeStyle = isDone
      ? 'rgba(46,125,99,0.55)'
      : isActive ? `rgba(255,201,94,${pulse})` : 'rgba(242,169,59,0.4)';
    ctx.lineWidth = clamp(centre.scale * (isActive ? 5.2 : 3), 1.6, 15);
    ctx.shadowColor = isActive ? 'rgba(242,169,59,0.8)' : 'transparent';
    ctx.shadowBlur = isActive ? 18 : 0;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Number pennant at the top of the active ring.
    if (isActive) {
      const top = projectPoint(camera, view, ring.x, ring.y + radius + 16, ring.z);
      if (top) {
        ctx.fillStyle = PALETTE.coral;
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(top.x + 26, top.y + 8);
        ctx.lineTo(top.x, top.y + 16);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = PALETTE.cream;
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(index + 1), top.x + 9, top.y + 13);
      }
    }
  });
}

export function drawDropZone(ctx, view, camera, time) {
  const pulse = 0.65 + Math.sin(time * 3.2) * 0.35;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const px = DROP_ZONE.x + Math.cos(a) * DROP_ZONE.radius;
    const pz = DROP_ZONE.z + Math.sin(a) * DROP_ZONE.radius;
    const p = projectPoint(camera, view, px, terrainHeightAt(px, pz) + 2, pz);
    if (!p) { started = false; continue; }
    if (!started) { ctx.moveTo(p.x, p.y); started = true; }
    else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
  ctx.strokeStyle = `rgba(255,201,94,${pulse})`;
  ctx.lineWidth = 4;
  ctx.setLineDash([14, 9]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Corner flags + centre cross.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const px = DROP_ZONE.x + Math.cos(a) * DROP_ZONE.radius;
    const pz = DROP_ZONE.z + Math.sin(a) * DROP_ZONE.radius;
    const base = projectPoint(camera, view, px, terrainHeightAt(px, pz), pz);
    const top = projectPoint(camera, view, px, terrainHeightAt(px, pz) + 22, pz);
    if (!base || !top) continue;
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = PALETTE.coral;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y); ctx.lineTo(top.x + 18, top.y + 5); ctx.lineTo(top.x, top.y + 11);
    ctx.closePath(); ctx.fill();
  }
  const centre = projectPoint(camera, view, DROP_ZONE.x, terrainHeightAt(DROP_ZONE.x, DROP_ZONE.z) + 3, DROP_ZONE.z);
  if (centre) {
    const r = clamp(centre.scale * 26, 5, 60);
    ctx.strokeStyle = PALETTE.cream;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(centre.x - r, centre.y); ctx.lineTo(centre.x + r, centre.y);
    ctx.moveTo(centre.x, centre.y - r * 0.5); ctx.lineTo(centre.x, centre.y + r * 0.5);
    ctx.stroke();
  }
}

export function drawLighthouseAndBeacon(ctx, view, camera, time, beaconActive) {
  const baseY = terrainHeightAt(LIGHTHOUSE.x, LIGHTHOUSE.z);
  const base = projectPoint(camera, view, LIGHTHOUSE.x, baseY, LIGHTHOUSE.z);
  const top = projectPoint(camera, view, LIGHTHOUSE.x, baseY + LIGHTHOUSE.height, LIGHTHOUSE.z);
  if (base && top) {
    const w = clamp(base.scale * 15, 2, 44);
    // Rotating beam first, under the tower.
    const beamAngle = time * 0.55;
    const beamEnd = projectPoint(camera, view,
      LIGHTHOUSE.x + Math.sin(beamAngle) * 900, baseY + LIGHTHOUSE.height - 30,
      LIGHTHOUSE.z + Math.cos(beamAngle) * 900);
    if (beamEnd) {
      const beamGrad = ctx.createLinearGradient(top.x, top.y, beamEnd.x, beamEnd.y);
      beamGrad.addColorStop(0, 'rgba(255,233,176,0.5)');
      beamGrad.addColorStop(1, 'rgba(255,233,176,0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(beamEnd.x, beamEnd.y - 26);
      ctx.lineTo(beamEnd.x, beamEnd.y + 26);
      ctx.closePath();
      ctx.fill();
    }
    for (let band = 0; band < 4; band++) {
      const y0 = lerp(base.y, top.y, band / 4);
      const y1 = lerp(base.y, top.y, (band + 1) / 4);
      const w0 = w * (1 - band * 0.11);
      const w1 = w * (1 - (band + 1) * 0.11);
      ctx.beginPath();
      ctx.moveTo(base.x - w0 / 2, y0); ctx.lineTo(base.x + w0 / 2, y0);
      ctx.lineTo(base.x + w1 / 2, y1); ctx.lineTo(base.x - w1 / 2, y1);
      ctx.closePath();
      ctx.fillStyle = band % 2 === 0 ? PALETTE.cream : PALETTE.coral;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(top.x, top.y - w * 0.12, w * 0.3, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.saffron;
    ctx.fill();
  }
  if (beaconActive) {
    const beacon = projectPoint(camera, view, BEACON.x, BEACON.y, BEACON.z);
    if (beacon) {
      const blink = (Math.sin(time * 5) > 0) ? 1 : 0.25;
      const r = clamp(beacon.scale * 30, 4, 40) * blink;
      const glow = ctx.createRadialGradient(beacon.x, beacon.y, 1, beacon.x, beacon.y, r * 3);
      glow.addColorStop(0, `rgba(255,122,92,${0.9 * blink})`);
      glow.addColorStop(1, 'rgba(228,87,61,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(beacon.x, beacon.y, r * 3, 0, Math.PI * 2); ctx.fill();
      // Smoke column so the wreck reads from far away.
      ctx.fillStyle = 'rgba(60,60,66,0.55)';
      for (let i = 0; i < 7; i++) {
        const rise = ((time * 22 + i * 34) % 240);
        ctx.beginPath();
        ctx.arc(beacon.x + rise * beacon.scale * 0.5, beacon.y - rise * beacon.scale, clamp(beacon.scale * (9 + rise * 0.09), 2, 34), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function drawClouds(ctx, view, camera, clouds, time, weather) {
  const sorted = [...clouds]
    .map((cloud) => ({ cloud, dist: Math.hypot(cloud.x - camera.x, cloud.z - camera.z) }))
    .sort((a, b) => b.dist - a.dist);
  for (const { cloud, dist } of sorted) {
    if (dist > 8000) continue;
    const driftX = cloud.x + Math.sin(time * 0.02 + cloud.seed) * 60;
    const centre = projectPoint(camera, view, driftX, cloud.y, cloud.z);
    if (!centre) continue;
    const baseR = clamp(centre.scale * cloud.radius, 4, 340);
    if (baseR < 7) continue;
    for (let puff = 0; puff < cloud.puffs; puff++) {
      const offset = (puff - (cloud.puffs - 1) / 2) * baseR * 0.52;
      const r = baseR * (0.55 - Math.abs(puff - (cloud.puffs - 1) / 2) * 0.09);
      const grad = ctx.createRadialGradient(
        centre.x + offset, centre.y - r * 0.32, r * 0.1,
        centre.x + offset, centre.y, r,
      );
      if (weather.storm) {
        grad.addColorStop(0, 'rgba(214,205,190,0.85)');
        grad.addColorStop(1, 'rgba(90,104,108,0)');
      } else {
        grad.addColorStop(0, 'rgba(255,240,214,0.92)');
        grad.addColorStop(0.65, 'rgba(247,205,160,0.55)');
        grad.addColorStop(1, 'rgba(247,205,160,0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(centre.x + offset, centre.y, r, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawRain(ctx, view, time) {
  ctx.strokeStyle = 'rgba(210,235,238,0.4)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const rand = seededRandom(9911);
  for (let i = 0; i < 150; i++) {
    const x = rand() * view.width;
    const speed = 620 + rand() * 420;
    const y = (rand() * view.height + time * speed) % (view.height + 40);
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 22);
  }
  ctx.stroke();
}
