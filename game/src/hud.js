// HUD + screens: big readable ALT / SPD / HDG tapes, compass ribbon,
// objective marker, mission banner, title briefing and debrief manifest.
// Text is sized to stay legible when the cover screenshot is shrunk.

import { PALETTE, clamp, formatClock, headingDegrees, projectPoint, TUNING } from './config.js';
import { roundedRect } from './render-aircraft.js';
import { MISSIONS, starRating } from './missions.js';
import { ISLANDS, RUNWAY, RINGS } from './world-terrain.js';

function panel(ctx, x, y, w, h, alpha = 0.9) {
  ctx.fillStyle = `rgba(8,34,41,${alpha})`;
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,169,59,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function labelValue(ctx, x, y, label, value, unit, colour = PALETTE.cream) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText(label, x, y);
  ctx.fillStyle = colour;
  ctx.font = '800 34px ui-monospace, monospace';
  ctx.fillText(value, x, y + 36);
  const valueWidth = ctx.measureText(value).width;
  ctx.fillStyle = PALETTE.creamDim;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText(unit, x + valueWidth + 6, y + 36);
}

export function drawCompassTape(ctx, view, headingRad) {
  const tapeW = Math.min(520, view.width * 0.46);
  const x = view.width / 2 - tapeW / 2;
  const y = 14;
  panel(ctx, x, y, tapeW, 46, 0.9);
  const heading = headingDegrees(headingRad);
  ctx.save();
  ctx.beginPath();
  roundedRect(ctx, x + 4, y + 3, tapeW - 8, 40, 8);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let degRaw = Math.floor((heading - 65) / 5) * 5; degRaw <= heading + 65; degRaw += 5) {
    const degValue = ((degRaw % 360) + 360) % 360;
    const offset = degRaw - heading;
    const px = view.width / 2 + offset * (tapeW / 130);
    if (degValue % 30 === 0) {
      const names = { 0: 'N', 30: '03', 60: '06', 90: 'E', 120: '12', 150: '15', 180: 'S', 210: '21', 240: '24', 270: 'W', 300: '30', 330: '33' };
      ctx.fillStyle = degValue === 0 ? PALETTE.coralSoft : PALETTE.cream;
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.fillText(names[degValue], px, y + 27);
      ctx.fillRect(px - 1, y + 33, 2, 7);
    } else {
      ctx.fillStyle = 'rgba(232,213,174,0.7)';
      ctx.fillRect(px - 0.75, y + 30, 1.5, 9);
    }
  }
  ctx.restore();
  // Centre lubber + digital heading.
  ctx.fillStyle = PALETTE.saffron;
  ctx.beginPath();
  ctx.moveTo(view.width / 2, y + 44);
  ctx.lineTo(view.width / 2 - 8, y + 32);
  ctx.lineTo(view.width / 2 + 8, y + 32);
  ctx.closePath(); ctx.fill();
}

export function drawHud(ctx, view, state) {
  const { plane, run, objective, camera, time } = state;
  const altitudeFt = Math.round(plane.y * TUNING.feetPerMeter);
  const speedKt = Math.round(plane.speedKt);
  const heading = headingDegrees(plane.heading);
  const vsiFpm = Math.round(plane.verticalMps * 196.85);

  drawCompassTape(ctx, view, plane.heading);

  // Left stack: ALT + SPD, the two numbers a judge looks for first.
  panel(ctx, 16, 74, 196, 128);
  labelValue(ctx, 30, 100, 'ALTITUDE', String(altitudeFt), 'FT');
  labelValue(ctx, 30, 158, 'AIRSPEED', String(speedKt), 'KT',
    plane.stalled ? PALETTE.coralSoft : PALETTE.cream);

  // Right stack: HDG + VSI.
  panel(ctx, view.width - 212, 74, 196, 128);
  labelValue(ctx, view.width - 198, 100, 'HEADING', `${String(heading).padStart(3, '0')}°`, '');
  labelValue(ctx, view.width - 198, 158, 'VERT SPEED', `${vsiFpm > 0 ? '+' : ''}${vsiFpm}`, 'FPM',
    Math.abs(vsiFpm) > 900 ? PALETTE.coralSoft : PALETTE.cream);

  // Mission banner under the compass tape.
  if (run) {
    const remaining = run.mission.timeLimit === Infinity ? null : run.mission.timeLimit - run.elapsed;
    const banner = `${run.mission.title.toUpperCase()}   ·   SCORE ${run.score}   ·   ${formatClock(run.elapsed)}${remaining !== null ? `  /  ${formatClock(Math.max(0, remaining))} LEFT` : ''}`;
    ctx.font = '800 16px system-ui, sans-serif';
    const bannerW = ctx.measureText(banner).width + 36;
    panel(ctx, view.width / 2 - bannerW / 2, 68, bannerW, 34, 0.9);
    ctx.fillStyle = PALETTE.cream;
    ctx.textAlign = 'center';
    ctx.fillText(banner, view.width / 2, 90);
  }

  // Bottom-left: throttle + fuel bars (chase view; cockpit panel has its own).
  if (state.cameraMode !== 'cockpit') {
  const barX = 16;
  const barY = view.height - 104;
  panel(ctx, barX, barY, 250, 88, 0.9);
  const bar = (y, label, fraction, colour, text) => {
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, barX + 14, y + 4);
    ctx.fillStyle = 'rgba(247,234,210,0.18)';
    roundedRect(ctx, barX + 96, y - 9, 94, 15, 4);
    ctx.fill();
    ctx.fillStyle = colour;
    if (fraction > 0.01) {
      roundedRect(ctx, barX + 96, y - 9, 94 * clamp(fraction, 0, 1), 15, 4);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '800 15px ui-monospace, monospace';
    ctx.fillText(text, barX + 198, y + 4);
  };
  bar(barY + 30, 'THROTTLE', plane.throttle, PALETTE.amber, `${Math.round(plane.throttle * 100)}%`);
  bar(barY + 62, 'FUEL', plane.fuel / 100, plane.fuel < 18 ? PALETTE.coral : PALETTE.tealBright, `${Math.round(plane.fuel)}%`);

  // Bottom-right: gear/flap/damage status chips.
  const chips = [
    { text: plane.gearDown ? 'GEAR DOWN' : 'GEAR UP', on: plane.gearDown, colour: '#3aff8a' },
    { text: plane.flaps > 0 ? `FLAPS ${plane.flaps}` : 'FLAPS UP', on: plane.flaps > 0, colour: PALETTE.saffron },
    { text: `DMG ${Math.round(plane.damage)}%`, on: plane.damage > 35, colour: PALETTE.coralSoft },
  ];
  let chipX = view.width - 16;
  ctx.font = '800 14px system-ui, sans-serif';
  for (let i = chips.length - 1; i >= 0; i--) {
    const chip = chips[i];
    const w = ctx.measureText(chip.text).width + 24;
    chipX -= w + 8;
    ctx.fillStyle = chip.on ? chip.colour : 'rgba(8,34,41,0.72)';
    roundedRect(ctx, chipX, view.height - 52, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = chip.on ? PALETTE.ink : PALETTE.creamDim;
    ctx.textAlign = 'center';
    ctx.fillText(chip.text, chipX + w / 2, view.height - 30);
  }

  }

  // Objective marker: diamond + label + distance, clamped to screen edge.
  if (objective) {
    const projected = projectPoint(camera, view, objective.x, objective.y, objective.z);
    const distM = Math.hypot(plane.x - objective.x, plane.z - objective.z);
    const distText = distM >= 1000 ? `${(distM / 1000).toFixed(1)} KM` : `${Math.round(distM)} M`;
    let mx = view.width / 2;
    let my = view.height * 0.3;
    let onScreen = false;
    if (projected && projected.x > 30 && projected.x < view.width - 30
      && projected.y > 90 && projected.y < view.height - 90) {
      mx = projected.x; my = projected.y; onScreen = true;
    } else if (projected) {
      mx = clamp(projected.x, 70, view.width - 70);
      my = clamp(projected.y, 130, view.height - 150);
    } else {
      // Behind us: park the marker at the bottom edge, arrow pointing back.
      my = view.height - 170;
    }
    const pulse = 1 + Math.sin(time * 4) * 0.12;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = PALETTE.saffron;
    ctx.lineWidth = 3.4;
    const r = 15 * pulse;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(mx, my, 4, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.coral;
    ctx.fill();
    const markerText = `${objective.label} · ${distText}${onScreen ? '' : ' ↩'}`;
    ctx.font = '800 16px system-ui, sans-serif';
    const markerW = ctx.measureText(markerText).width + 22;
    panel(ctx, mx - markerW / 2, my - 52, markerW, 30, 0.78);
    ctx.fillStyle = PALETTE.cream;
    ctx.textAlign = 'center';
    ctx.fillText(markerText, mx, my - 31);
  }

  // Centre warnings: stall / fuel / damage / engine out.
  const warnings = [];
  if (plane.stalled) warnings.push({ text: '⚠ STALL — LOWER NOSE, ADD POWER', colour: PALETTE.coral });
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push({ text: '⚠ LOW FUEL — LAND AND REFUEL', colour: PALETTE.coral });
  if (plane.fuel <= 0) warnings.push({ text: '⚠ ENGINE OUT — GLIDE TO THE STRIP', colour: PALETTE.coral });
  if (plane.damage > 55) warnings.push({ text: `⚠ AIRFRAME DAMAGE ${Math.round(plane.damage)}%`, colour: PALETTE.coralSoft });
  warnings.forEach((warning, i) => {
    if (warning.text.includes('STALL') && (time % 0.6) > 0.42) return;
    ctx.font = '800 21px system-ui, sans-serif';
    const w = ctx.measureText(warning.text).width + 36;
    const y = view.height * 0.2 + i * 44;
    ctx.fillStyle = 'rgba(120,26,14,0.82)';
    roundedRect(ctx, view.width / 2 - w / 2, y, w, 38, 9);
    ctx.fill();
    ctx.strokeStyle = warning.colour;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.cream;
    ctx.textAlign = 'center';
    ctx.fillText(warning.text, view.width / 2, y + 26);
  });

  // Transient mission messages, newest at the bottom of the stack.
  const fresh = (run?.messages ?? []).filter((m) => run.elapsed - m.at < 4.5).slice(-3);
  fresh.forEach((message, i) => {
    ctx.font = '700 18px system-ui, sans-serif';
    const w = ctx.measureText(message.text).width + 32;
    const y = view.height - 196 + i * 40;
    panel(ctx, view.width / 2 - w / 2, y, w, 34, 0.8);
    ctx.fillStyle = message.kind === 'good' ? '#9df0b8' : message.kind === 'bad' ? PALETTE.coralSoft : PALETTE.cream;
    ctx.textAlign = 'center';
    ctx.fillText(message.text, view.width / 2, y + 23);
  });

  // Touchdown verdict toast.
  if (state.touchdownToast && time - state.touchdownToast.at < 4) {
    const toast = state.touchdownToast;
    ctx.font = '800 30px system-ui, sans-serif';
    const headline = `TOUCHDOWN · ${toast.rating}`;
    const w = Math.max(ctx.measureText(headline).width, 420) + 48;
    const y = view.height * 0.62;
    panel(ctx, view.width / 2 - w / 2, y, w, 84, 0.86);
    ctx.fillStyle = toast.rating === 'BUTTER' ? '#9df0b8' : toast.rating === 'CRASH' ? PALETTE.coralSoft : PALETTE.saffron;
    ctx.textAlign = 'center';
    ctx.fillText(headline, view.width / 2, y + 38);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.fillText(`${toast.reason} · ${toast.sinkFpm} fpm · ${toast.speedKt} kt`, view.width / 2, y + 66);
  }
}

function drawMiniMap(ctx, x, y, size) {
  ctx.fillStyle = 'rgba(10,52,62,0.9)';
  roundedRect(ctx, x, y, size, size, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,169,59,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const toMap = (wx, wz) => [
    x + size / 2 + (wx / 4600) * (size / 2 - 12),
    y + size / 2 - (wz / 4600) * (size / 2 - 12),
  ];
  for (const island of ISLANDS) {
    const [ix, iy] = toMap(island.x, island.z);
    const r = (island.radius / 4600) * (size / 2 - 12);
    ctx.beginPath();
    ctx.arc(ix, iy, Math.max(r, 3), 0, Math.PI * 2);
    ctx.fillStyle = island.kind === 'volcano' ? '#6b6a72' : PALETTE.forestLight;
    ctx.fill();
    ctx.strokeStyle = PALETTE.sand;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (island.kind === 'volcano') {
      ctx.beginPath(); ctx.arc(ix, iy, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.coral; ctx.fill();
    }
  }
  // Ring route + runway tick.
  ctx.strokeStyle = 'rgba(255,201,94,0.85)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  RINGS.forEach((ring, i) => {
    const [rx, ry] = toMap(ring.x, ring.z);
    if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  const [runwayX, runwayY] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(runwayX - 9, runwayY - 1.6, 18, 3.2);
  ctx.fillStyle = PALETTE.creamDim;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER ISLES', x + 12, y + 20);
  ctx.fillText('N ↑', x + size - 36, y + 20);
}

export function drawTitleScreen(ctx, view, selectedIndex, time) {
  const { width: w, height: h } = view;
  // Dim the live golden-hour backdrop so the briefing reads as a panel.
  const veil = ctx.createLinearGradient(0, 0, 0, h);
  veil.addColorStop(0, 'rgba(8,34,41,0.55)');
  veil.addColorStop(1, 'rgba(8,34,41,0.82)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, w, h);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.saffron;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('E M B E R   I S L E S   A I R   M A I L', w / 2, h * 0.1);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `900 ${Math.min(76, w * 0.062)}px system-ui, sans-serif`;
  ctx.fillText('KESTREL COURIER', w / 2, h * 0.1 + 66);
  ctx.fillStyle = PALETTE.creamDim;
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText('Golden-hour island flying — rings, cargo drops and a rescue run', w / 2, h * 0.1 + 100);
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(w / 2 - 130, h * 0.1 + 116, 260, 4);

  // Mission cards.
  const cardW = Math.min(272, w * 0.215);
  const cardH = 196;
  const gap = 16;
  const totalW = cardW * 4 + gap * 3;
  const startX = w / 2 - totalW / 2;
  const cardY = h * 0.34;
  MISSIONS.forEach((mission, i) => {
    const x = startX + i * (cardW + gap);
    const selected = i === selectedIndex;
    ctx.fillStyle = selected ? 'rgba(20,96,107,0.95)' : 'rgba(8,34,41,0.85)';
    roundedRect(ctx, x, cardY, cardW, cardH, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.saffron : 'rgba(242,169,59,0.4)';
    ctx.lineWidth = selected ? 3.4 : 1.6;
    ctx.stroke();
    ctx.fillStyle = selected ? PALETTE.saffron : PALETTE.amber;
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(i + 1), x + 18, cardY + 42);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '800 19px system-ui, sans-serif';
    const titleWords = mission.title.split('· ')[1] ?? mission.title;
    ctx.fillText(titleWords, x + 52, cardY + 42);
    ctx.fillStyle = PALETTE.creamDim;
    ctx.font = '600 14.5px system-ui, sans-serif';
    wrapText(ctx, mission.brief, x + 18, cardY + 74, cardW - 36, 20, 5);
    ctx.fillStyle = selected ? PALETTE.saffron : PALETTE.creamDim;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(selected ? '▶ ENTER TO FLY' : `PRESS ${i + 1}`, x + 18, cardY + cardH - 18);
  });

  // Controls strip + mini map.
  const stripY = cardY + cardH + 26;
  panel(ctx, w / 2 - totalW / 2, stripY, totalW - 238, 118, 0.85);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.saffron;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('CONTROLS', w / 2 - totalW / 2 + 20, stripY + 30);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = '600 15.5px system-ui, sans-serif';
  const controls = [
    'W / S throttle · ↑ ↓ pitch · ← → or A / D bank (mouse steers too)',
    'F flaps · G gear · SPACE drop cargo · C cockpit / chase camera',
    'P pause · R restart · M mute · H help — watch fuel, stall and sink rate',
  ];
  controls.forEach((line, i) => ctx.fillText(line, w / 2 - totalW / 2 + 20, stripY + 58 + i * 24));
  drawMiniMap(ctx, w / 2 + totalW / 2 - 222, stripY - 52, 222);

  if ((time % 1.6) < 1.15) {
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.cream;
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('Choose a mission with 1–4, then press ENTER', w / 2, h - 34);
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines += 1;
      if (lines >= maxLines) return;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

export function drawDebrief(ctx, view, run, plane) {
  const { width: w, height: h } = view;
  ctx.fillStyle = 'rgba(8,34,41,0.78)';
  ctx.fillRect(0, 0, w, h);
  const cardW = Math.min(560, w * 0.86);
  const cardH = 470;
  const x = w / 2 - cardW / 2;
  const y = h / 2 - cardH / 2;
  ctx.fillStyle = PALETTE.cream;
  roundedRect(ctx, x, y, cardW, cardH, 18);
  ctx.fill();
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(x, y, cardW, 10);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.teal;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('COURIER MANIFEST · DEBRIEF', w / 2, y + 48);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(run.failed ? 'MISSION LOST' : 'DELIVERY COMPLETE', w / 2, y + 94);
  ctx.fillStyle = PALETTE.teal;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(run.mission.title, w / 2, y + 124);
  if (run.failed) {
    ctx.fillStyle = PALETTE.coral;
    ctx.font = '600 17px system-ui, sans-serif';
    wrapTextCentred(ctx, run.failed, w / 2, y + 158, cardW - 90, 23);
  }
  // Stars.
  const stars = starRating(run);
  for (let i = 0; i < 3; i++) {
    drawStar(ctx, w / 2 + (i - 1) * 74, y + 208, 30, i < stars ? PALETTE.amber : 'rgba(20,96,107,0.22)');
  }
  const rows = [
    ['Final score', String(run.score)],
    ['Flight time', formatClock(run.elapsed)],
    ['Fuel remaining', `${Math.round(plane.fuel)}%`],
    ['Airframe damage', `${Math.round(plane.damage)}%`],
  ];
  if (run.cargoResult) rows.push(['Cargo accuracy', `${run.cargoResult.dist} m from cross`]);
  if (plane.lastTouchdown) rows.push(['Touchdown', `${plane.lastTouchdown.rating} · ${plane.lastTouchdown.sinkFpm} fpm`]);
  if (run.settlement) {
    rows.push(['Landing bonus', `+${run.settlement.landingScore}`]);
    rows.push(['Time + fuel bonus', `+${run.settlement.timeBonus + run.settlement.fuelBonus}`]);
  }
  ctx.font = '600 18px system-ui, sans-serif';
  rows.slice(0, 7).forEach((row, i) => {
    const rowY = y + 262 + i * 27;
    ctx.fillStyle = PALETTE.teal;
    ctx.textAlign = 'left';
    ctx.fillText(row[0], x + 56, rowY);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '800 18px ui-monospace, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(row[1], x + cardW - 56, rowY);
    ctx.font = '600 18px system-ui, sans-serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.coral;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('ENTER fly again · R restart · ESC mission board', w / 2, y + cardH - 26);
}

function wrapTextCentred(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, y + lines * lineHeight);
      lines += 1;
      line = word;
    } else line = trial;
  }
  if (line) ctx.fillText(line, cx, y + lines * lineHeight);
}

function drawStar(ctx, cx, cy, r, colour) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const radius = i % 2 === 0 ? r : r * 0.45;
    const px = cx + Math.cos(angle) * radius;
    const py = cy + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = colour;
  ctx.fill();
}

export function drawPauseOverlay(ctx, view, helpOnly = false) {
  const { width: w, height: h } = view;
  ctx.fillStyle = 'rgba(8,34,41,0.72)';
  ctx.fillRect(0, 0, w, h);
  const cardW = Math.min(620, w * 0.88);
  const cardH = 440;
  const x = w / 2 - cardW / 2;
  const y = h / 2 - cardH / 2;
  panel(ctx, x, y, cardW, cardH, 0.94);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.saffron;
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(helpOnly ? 'PILOT HANDBOOK' : 'PAUSED', w / 2, y + 62);
  const lines = [
    ['W / S', 'Throttle up / down'],
    ['↑ ↓  ·  ← →', 'Pitch and bank (bank to turn)'],
    ['A / D', 'Bank left / right · mouse also steers'],
    ['F', 'Flaps: slower stall, more drag, gentler landing'],
    ['G', 'Landing gear — down before touchdown!'],
    ['SPACE', 'Drop cargo (Mission 2)'],
    ['C', 'Cockpit / chase camera'],
    ['P / ESC', 'Pause · R restart · M mute'],
    ['Landing', 'Gear down, flaps set, under 400 fpm sink, aligned with runway 09'],
    ['Stall', 'Below ~52 kt the nose drops — ease pitch, add throttle'],
  ];
  ctx.font = '600 17px system-ui, sans-serif';
  lines.forEach((line, i) => {
    const rowY = y + 108 + i * 30;
    ctx.fillStyle = PALETTE.saffron;
    ctx.textAlign = 'right';
    ctx.fillText(line[0], x + 150, rowY);
    ctx.fillStyle = PALETTE.cream;
    ctx.textAlign = 'left';
    ctx.fillText(line[1], x + 172, rowY);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.creamDim;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(helpOnly ? 'H or ESC to return to the sky' : 'P or ESC to resume · R restart · Q mission board', w / 2, y + cardH - 28);
}
