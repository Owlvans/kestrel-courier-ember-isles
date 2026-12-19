// Lit cockpit instruments: artificial horizon, altimeter, airspeed,
// compass card, vertical speed, fuel, throttle quadrant and warning lamps.
// Every gauge reads the live flight model — nothing is decoration.

import { PALETTE, clamp, headingDegrees, TUNING } from './config.js';
import { roundedRect } from './render-aircraft.js';

function gaugeFace(ctx, cx, cy, r, label) {
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#06181e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,169,59,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const face = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.2, cx, cy, r);
  face.addColorStop(0, '#17454f');
  face.addColorStop(1, '#0a2c34');
  ctx.fillStyle = face;
  ctx.fill();
  if (label) {
    ctx.fillStyle = PALETTE.creamDim;
    ctx.font = `700 ${Math.max(10, r * 0.21)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + r * 0.62);
  }
}

function needle(ctx, cx, cy, r, angle, colour, width = 3.4) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * r * 0.16, cy - Math.sin(angle) * r * 0.16);
  ctx.lineTo(cx + Math.cos(angle) * r * 0.8, cy + Math.sin(angle) * r * 0.8);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.saffron;
  ctx.fill();
}

function tickLabels(ctx, cx, cy, r, labels, startAngle, sweep) {
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `700 ${Math.max(10, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  labels.forEach((text, i) => {
    const a = startAngle + (i / (labels.length - 1)) * sweep;
    ctx.fillText(text, cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7);
    ctx.strokeStyle = PALETTE.creamDim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    ctx.lineTo(cx + Math.cos(a) * r * 0.96, cy + Math.sin(a) * r * 0.96);
    ctx.stroke();
  });
  ctx.textBaseline = 'alphabetic';
}

export function drawArtificialHorizon(ctx, cx, cy, r, plane) {
  gaugeFace(ctx, cx, cy, r, '');
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch, -0.6, 0.6) * r * 1.5;
  ctx.fillStyle = '#2a8a94'; // sky half
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5a33'; // ground half, warm earth
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = PALETTE.saffron;
  ctx.fillRect(-r * 1.6, pitchPx - 2, r * 3.2, 4);
  ctx.strokeStyle = 'rgba(247,234,210,0.85)';
  ctx.lineWidth = 2;
  for (const step of [-2, -1, 1, 2]) {
    const y = pitchPx + step * r * 0.3;
    const half = step % 2 === 0 ? r * 0.42 : r * 0.26;
    ctx.beginPath();
    ctx.moveTo(-half, y); ctx.lineTo(half, y);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol + bank pointer.
  ctx.strokeStyle = PALETTE.saffron;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.18, cy); ctx.lineTo(cx - r * 0.18, cy + r * 0.12);
  ctx.moveTo(cx + r * 0.62, cy); ctx.lineTo(cx + r * 0.18, cy); ctx.lineTo(cx + r * 0.18, cy + r * 0.12);
  ctx.stroke();
  ctx.fillStyle = PALETTE.saffron;
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  const bankA = -Math.PI / 2 - plane.roll;
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(bankA) * r * 0.88, cy + Math.sin(bankA) * r * 0.88);
  ctx.lineTo(cx + Math.cos(bankA + 0.16) * r * 0.72, cy + Math.sin(bankA + 0.16) * r * 0.72);
  ctx.lineTo(cx + Math.cos(bankA - 0.16) * r * 0.72, cy + Math.sin(bankA - 0.16) * r * 0.72);
  ctx.closePath(); ctx.fill();
}

export function drawAltimeter(ctx, cx, cy, r, altitudeFt) {
  gaugeFace(ctx, cx, cy, r, '');
  tickLabels(ctx, cx, cy, r, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'], -Math.PI / 2, Math.PI * 2);
  const hundreds = ((altitudeFt % 1000) / 1000) * Math.PI * 2 - Math.PI / 2;
  const thousands = ((altitudeFt % 10000) / 10000) * Math.PI * 2 - Math.PI / 2;
  needle(ctx, cx, cy, r * 0.72, thousands, PALETTE.amber, 5);
  needle(ctx, cx, cy, r, hundreds, PALETTE.cream, 3.4);
  ctx.fillStyle = PALETTE.ink;
  roundedRect(ctx, cx - r * 0.52, cy + r * 0.2, r * 1.04, r * 0.36, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.saffron;
  ctx.font = `800 ${r * 0.27}px ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.max(0, Math.round(altitudeFt))} FT`, cx, cy + r * 0.47);
}

export function drawAirspeed(ctx, cx, cy, r, speedKt, flaps) {
  gaugeFace(ctx, cx, cy, r, 'KNOTS');
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  // Colour arcs: white flap range, green normal, amber caution, red line.
  const arc = (fromKt, toKt, colour) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, start + (fromKt / 180) * sweep, start + (toKt / 180) * sweep);
    ctx.strokeStyle = colour;
    ctx.lineWidth = r * 0.1;
    ctx.stroke();
  };
  arc(40, 95, PALETTE.cream);
  arc(52, 140, '#3aff8a');
  arc(140, 168, PALETTE.amber);
  arc(168, 180, PALETTE.coral);
  tickLabels(ctx, cx, cy, r, ['0', '30', '60', '90', '120', '150', '180'], start, sweep);
  needle(ctx, cx, cy, r, start + (clamp(speedKt, 0, 180) / 180) * sweep, PALETTE.cream);
  if (flaps > 0) {
    ctx.fillStyle = 'rgba(8,34,41,0.88)';
    roundedRect(ctx, cx - r * 0.44, cy + r * 0.3, r * 0.88, r * 0.3, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.saffron;
    ctx.font = `800 ${r * 0.23}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(`FLAP ${flaps}`, cx, cy + r * 0.52);
  }
}

export function drawCompassCard(ctx, cx, cy, r, headingRad) {
  gaugeFace(ctx, cx, cy, r, 'HDG');
  const heading = headingDegrees(headingRad);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-headingRad);
  const points = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
  points.forEach((text, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = text === 'N' ? PALETTE.coral : PALETTE.cream;
    ctx.font = `800 ${r * (text.length === 1 ? 0.3 : 0.2)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  });
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  // Lubber line + digital readout.
  ctx.fillStyle = PALETTE.saffron;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.98);
  ctx.lineTo(cx - 7, cy - r * 0.78);
  ctx.lineTo(cx + 7, cy - r * 0.78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  roundedRect(ctx, cx - r * 0.4, cy + r * 0.16, r * 0.8, r * 0.34, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.saffron;
  ctx.font = `800 ${r * 0.3}px ui-monospace, monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(`${String(heading).padStart(3, '0')}°`, cx, cy + r * 0.42);
  // Mini plane symbol.
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 0.3); ctx.lineTo(cx, cy + r * 0.1);
  ctx.moveTo(cx - r * 0.3, cy - r * 0.05); ctx.lineTo(cx + r * 0.3, cy - r * 0.05);
  ctx.stroke();
}

export function drawVerticalSpeed(ctx, cx, cy, r, verticalMps) {
  gaugeFace(ctx, cx, cy, r, 'VSI');
  const fpm = verticalMps * 196.85;
  tickLabels(ctx, cx, cy, r, ['-2', '-1', '0', '1', '2'], Math.PI * 0.78, Math.PI * 1.44);
  const angle = Math.PI * 1.5 + clamp(fpm / 2000, -1, 1) * Math.PI * 0.72;
  needle(ctx, cx, cy, r, angle, Math.abs(fpm) > 900 ? PALETTE.coralSoft : PALETTE.cream);
  ctx.fillStyle = PALETTE.creamDim;
  ctx.font = `700 ${r * 0.2}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('1000 FPM', cx, cy - r * 0.36);
}

export function drawFuelGauge(ctx, cx, cy, r, fuelPercent) {
  gaugeFace(ctx, cx, cy, r, 'FUEL');
  const start = Math.PI * 0.8;
  const sweep = Math.PI * 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.9, start, start + sweep * 0.18);
  ctx.strokeStyle = PALETTE.coral;
  ctx.lineWidth = r * 0.11;
  ctx.stroke();
  tickLabels(ctx, cx, cy, r, ['E', '1/2', 'F'], start, sweep);
  needle(ctx, cx, cy, r, start + (clamp(fuelPercent, 0, 100) / 100) * sweep,
    fuelPercent < 18 ? PALETTE.coralSoft : PALETTE.saffron);
}

/** Throttle quadrant: a vertical lever in a slotted gate with % readout. */
export function drawThrottleQuadrant(ctx, x, y, w, h, plane) {
  ctx.fillStyle = '#06181e';
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,169,59,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const slotX = x + w / 2;
  const slotTop = y + h * 0.14;
  const slotBottom = y + h * 0.78;
  ctx.strokeStyle = '#0e3d47';
  ctx.lineWidth = w * 0.22;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(slotX, slotTop); ctx.lineTo(slotX, slotBottom); ctx.stroke();
  ctx.lineCap = 'butt';
  // Detent ticks.
  ctx.fillStyle = PALETTE.creamDim;
  ctx.font = `700 ${Math.max(10, w * 0.2)}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  for (const pct of [0, 25, 50, 75, 100]) {
    const ty = slotBottom - (pct / 100) * (slotBottom - slotTop);
    ctx.fillRect(slotX + w * 0.17, ty - 1, w * 0.12, 2);
    ctx.fillText(String(pct), slotX + w * 0.32, ty + 4);
  }
  const leverY = slotBottom - plane.throttle * (slotBottom - slotTop);
  ctx.strokeStyle = '#c8b98f';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(slotX, slotBottom); ctx.lineTo(slotX, leverY); ctx.stroke();
  const knob = ctx.createRadialGradient(slotX - 5, leverY - 6, 2, slotX, leverY, w * 0.3);
  knob.addColorStop(0, PALETTE.coralSoft);
  knob.addColorStop(1, '#a83a26');
  ctx.fillStyle = knob;
  ctx.beginPath(); ctx.arc(slotX, leverY, w * 0.27, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `800 ${Math.min(19, Math.max(11, w * 0.17))}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(`THR ${Math.round(plane.throttle * 100)}%`, slotX, y + h * 0.95);
}

/** Gear/flap/stall/fuel annunciator lamps. */
export function drawAnnunciators(ctx, x, y, w, plane, time) {
  const lamps = [
    { label: 'GEAR', on: plane.gearDown, colour: '#3aff8a' },
    { label: 'FLAP', on: plane.flaps > 0, colour: PALETTE.saffron },
    { label: 'STALL', on: plane.stalled && (time % 0.5 < 0.32), colour: PALETTE.coral },
    { label: 'FUEL', on: plane.fuel < 18, colour: PALETTE.coral },
    { label: 'DMG', on: plane.damage > 35, colour: PALETTE.coralSoft },
  ];
  const lampW = w / lamps.length;
  lamps.forEach((lamp, i) => {
    const lx = x + i * lampW + 3;
    ctx.fillStyle = lamp.on ? lamp.colour : 'rgba(20,60,68,0.9)';
    roundedRect(ctx, lx, y, lampW - 6, 30, 6);
    ctx.fill();
    ctx.fillStyle = lamp.on ? PALETTE.ink : 'rgba(232,213,174,0.45)';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lamp.label, lx + (lampW - 6) / 2, y + 20);
  });
}

/** Compose the full six-pack + quadrant inside the cockpit panel rect. */
export function drawInstrumentPanel(ctx, panel, plane, altitudeFt) {
  const gaugeR = Math.min(panel.height * 0.235, panel.width * 0.058);
  const topRowY = panel.y + gaugeR + 8;
  const bottomRowY = panel.y + panel.height - gaugeR - 16;
  const colX = (i) => panel.x + panel.width * (0.09 + i * 0.145);
  drawAirspeed(ctx, colX(0), topRowY, gaugeR, plane.speedKt, plane.flaps);
  drawArtificialHorizon(ctx, colX(1), topRowY, gaugeR * 1.12, plane);
  drawAltimeter(ctx, colX(2), topRowY, gaugeR, altitudeFt);
  drawCompassCard(ctx, colX(1), bottomRowY, gaugeR, plane.heading);
  drawVerticalSpeed(ctx, colX(2), bottomRowY, gaugeR * 0.92, plane.verticalMps);
  drawFuelGauge(ctx, colX(0), bottomRowY, gaugeR * 0.92, plane.fuel);
  // Right side: throttle quadrant + annunciators + placard.
  const quadW = panel.width * 0.11;
  drawThrottleQuadrant(ctx, panel.x + panel.width * 0.845, panel.y + 4, quadW, panel.height - 14, plane);
  drawAnnunciators(ctx, panel.x + panel.width * 0.52, panel.y + 8, panel.width * 0.32, plane, performance.now() / 1000);
  // Courier placard with the aircraft name + registration.
  const placardX = panel.x + panel.width * 0.52;
  const placardY = panel.y + panel.height * 0.42;
  ctx.fillStyle = PALETTE.cream;
  roundedRect(ctx, placardX, placardY, panel.width * 0.32, panel.height * 0.34, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'left';
  ctx.font = `800 ${Math.max(13, panel.height * 0.11)}px system-ui, sans-serif`;
  ctx.fillText('KESTREL COURIER', placardX + 14, placardY + panel.height * 0.14);
  ctx.font = `600 ${Math.max(11, panel.height * 0.085)}px system-ui, sans-serif`;
  ctx.fillStyle = PALETTE.teal;
  ctx.fillText('Ember Isles Air Mail · KC-07', placardX + 14, placardY + panel.height * 0.24);
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(placardX + 14, placardY + panel.height * 0.275, panel.width * 0.32 - 28, 3);
  void TUNING;
}
