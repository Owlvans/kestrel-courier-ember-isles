// The Kestrel herself: a built-looking prop courier drawn from the rear
// three-quarter in chase view, plus the cockpit shell that frames the
// instrument panel. Cream + amber livery, teal cheatline, coral tips.

import { PALETTE, clamp } from './config.js';

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/**
 * Chase-view aircraft centred at (cx, cy), `size` = wingspan in px.
 * Banked by plane.roll, nose offset by pitch, prop disc spinning.
 */
export function drawChaseAircraft(ctx, cx, cy, size, plane, time) {
  const s = size / 340; // design units -> px
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.88);
  ctx.translate(0, plane.pitch * -46 * s);

  // Soft contact shadow glow under the airframe (sun from the west).
  ctx.fillStyle = 'rgba(11,46,53,0.22)';
  ctx.beginPath();
  ctx.ellipse(10 * s, 58 * s, 150 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  const wingY = 6 * s;
  const flapDroop = plane.flaps * 7 * s;

  // --- Tailplane + fin (behind fuselage) -----------------------------------
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); // horizontal stabiliser
  ctx.moveTo(-72 * s, 44 * s); ctx.lineTo(72 * s, 44 * s);
  ctx.lineTo(58 * s, 58 * s); ctx.lineTo(-58 * s, 58 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.coral;
  ctx.fillRect(-72 * s, 44 * s, 13 * s, 14 * s);
  ctx.fillRect(59 * s, 44 * s, 13 * s, 14 * s);

  // --- Main wing, slight dihedral, coral tips, flap + aileron lines -------
  const wingGrad = ctx.createLinearGradient(-170 * s, 0, 170 * s, 0);
  wingGrad.addColorStop(0, '#d98a2b');
  wingGrad.addColorStop(0.5, PALETTE.saffron);
  wingGrad.addColorStop(1, '#d98a2b');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-170 * s, wingY - 16 * s);
  ctx.lineTo(-34 * s, wingY - 4 * s);
  ctx.lineTo(34 * s, wingY - 4 * s);
  ctx.lineTo(170 * s, wingY - 16 * s);
  ctx.lineTo(164 * s, wingY + 16 * s + flapDroop);
  ctx.lineTo(40 * s, wingY + 22 * s + flapDroop);
  ctx.lineTo(-40 * s, wingY + 22 * s + flapDroop);
  ctx.lineTo(-164 * s, wingY + 16 * s + flapDroop);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(-170 * s, wingY - 16 * s); ctx.lineTo(-146 * s, wingY - 13 * s);
  ctx.lineTo(-142 * s, wingY + 15 * s + flapDroop); ctx.lineTo(-164 * s, wingY + 16 * s + flapDroop);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(170 * s, wingY - 16 * s); ctx.lineTo(146 * s, wingY - 13 * s);
  ctx.lineTo(142 * s, wingY + 15 * s + flapDroop); ctx.lineTo(164 * s, wingY + 16 * s + flapDroop);
  ctx.closePath(); ctx.fill();
  // Panel lines + registration-ish stripes on the wing.
  ctx.strokeStyle = 'rgba(11,46,53,0.35)';
  ctx.lineWidth = 1.6 * s;
  for (const x of [-110, -70, 70, 110]) {
    ctx.beginPath();
    ctx.moveTo(x * s, wingY - 10 * s);
    ctx.lineTo(x * s * 0.96, wingY + 18 * s + flapDroop);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(-96 * s, wingY - 2 * s, 52 * s, 9 * s);
  ctx.fillRect(44 * s, wingY - 2 * s, 52 * s, 9 * s);

  // --- Fuselage: tapered body from tail (near) to cowling (far) ------------
  const bodyGrad = ctx.createLinearGradient(-40 * s, 0, 40 * s, 0);
  bodyGrad.addColorStop(0, '#e3d3ae');
  bodyGrad.addColorStop(0.42, PALETTE.cream);
  bodyGrad.addColorStop(0.72, '#fff6e0');
  bodyGrad.addColorStop(1, '#d9c69c');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -64 * s);                       // cowling top
  ctx.bezierCurveTo(30 * s, -58 * s, 40 * s, -30 * s, 38 * s, 2 * s);
  ctx.bezierCurveTo(36 * s, 34 * s, 24 * s, 56 * s, 10 * s, 66 * s);
  ctx.lineTo(-10 * s, 66 * s);
  ctx.bezierCurveTo(-24 * s, 56 * s, -36 * s, 34 * s, -38 * s, 2 * s);
  ctx.bezierCurveTo(-40 * s, -30 * s, -30 * s, -58 * s, 0, -64 * s);
  ctx.closePath(); ctx.fill();
  // Teal cheatline sweeping along the flank.
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.moveTo(-34 * s, -6 * s);
  ctx.bezierCurveTo(-30 * s, 26 * s, -18 * s, 48 * s, -8 * s, 62 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(34 * s, -6 * s);
  ctx.bezierCurveTo(30 * s, 26 * s, 18 * s, 48 * s, 8 * s, 62 * s);
  ctx.stroke();
  // Amber belly band.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.ellipse(0, 58 * s, 17 * s, 10 * s, 0, 0, Math.PI);
  ctx.fill();

  // --- Vertical fin with coral flash + kestrel roundel ----------------------
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(-4 * s, 66 * s);
  ctx.lineTo(-4 * s, 6 * s);
  ctx.quadraticCurveTo(16 * s, -2 * s, 22 * s, 22 * s);
  ctx.lineTo(14 * s, 66 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath();
  ctx.moveTo(-4 * s, 30 * s); ctx.lineTo(20 * s, 22 * s); ctx.lineTo(17 * s, 40 * s); ctx.lineTo(-4 * s, 46 * s);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.arc(6 * s, 56 * s, 7 * s, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.saffron; ctx.fill();
  ctx.beginPath();
  ctx.arc(6 * s, 56 * s, 3.4 * s, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ink; ctx.fill();

  // --- Canopy: teal glass with sun streak, pilot silhouette ----------------
  const glassGrad = ctx.createLinearGradient(-24 * s, -52 * s, 24 * s, -8 * s);
  glassGrad.addColorStop(0, '#7fd4d9');
  glassGrad.addColorStop(0.45, '#1d6f7a');
  glassGrad.addColorStop(1, '#0e3d47');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(-23 * s, -6 * s);
  ctx.bezierCurveTo(-25 * s, -34 * s, -14 * s, -50 * s, 0, -52 * s);
  ctx.bezierCurveTo(14 * s, -50 * s, 25 * s, -34 * s, 23 * s, -6 * s);
  ctx.quadraticCurveTo(0, 2 * s, -23 * s, -6 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4 * s;
  ctx.stroke();
  // Canopy frame bars.
  ctx.lineWidth = 2 * s;
  ctx.beginPath(); ctx.moveTo(0, -52 * s); ctx.lineTo(0, -2 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-23 * s, -24 * s); ctx.quadraticCurveTo(0, -18 * s, 23 * s, -24 * s); ctx.stroke();
  // Pilot head + shoulders.
  ctx.fillStyle = 'rgba(11,46,53,0.85)';
  ctx.beginPath(); ctx.arc(0, -26 * s, 8.5 * s, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -10 * s, 13 * s, 8 * s, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = PALETTE.amber; // headset band
  ctx.fillRect(-9 * s, -30 * s, 18 * s, 3.4 * s);
  // Sun streak on the glass.
  ctx.strokeStyle = 'rgba(255,240,200,0.75)';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(-16 * s, -44 * s);
  ctx.quadraticCurveTo(-8 * s, -30 * s, -13 * s, -14 * s);
  ctx.stroke();

  // --- Cowling + propeller blur disc ----------------------------------------
  ctx.fillStyle = PALETTE.tealDeep;
  ctx.beginPath();
  ctx.ellipse(0, -62 * s, 27 * s, 13 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.ellipse(0, -66 * s, 10 * s, 7 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const propAlpha = clamp(0.14 + plane.throttle * 0.3, 0, 0.48);
  ctx.fillStyle = `rgba(20,40,46,${propAlpha})`;
  ctx.beginPath();
  ctx.ellipse(0, -68 * s, 74 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(247,234,210,${propAlpha + 0.18})`;
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.ellipse(0, -68 * s, 74 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Two ghost blades sweeping the disc.
  for (let blade = 0; blade < 2; blade++) {
    const a = plane.propAngle + blade * Math.PI;
    const bx = Math.cos(a) * 70 * s;
    const by = -68 * s + Math.sin(a) * 13.5 * s;
    ctx.strokeStyle = `rgba(11,46,53,${0.35 + plane.throttle * 0.3})`;
    ctx.lineWidth = 6 * s;
    ctx.beginPath(); ctx.moveTo(0, -68 * s); ctx.lineTo(bx, by); ctx.stroke();
    ctx.fillStyle = PALETTE.saffron;
    ctx.beginPath(); ctx.arc(bx, by, 4 * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = PALETTE.coral;
  ctx.beginPath(); ctx.arc(0, -68 * s, 6.5 * s, 0, Math.PI * 2); ctx.fill();

  // --- Landing gear (when down): struts, spats, wheels ----------------------
  if (plane.gearDown) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#3a4448';
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(side * 30 * s, 20 * s);
      ctx.lineTo(side * 44 * s, 52 * s);
      ctx.stroke();
      ctx.fillStyle = PALETTE.teal;
      ctx.beginPath();
      ctx.ellipse(side * 46 * s, 56 * s, 13 * s, 17 * s, side * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1c2226';
      ctx.beginPath();
      ctx.ellipse(side * 46 * s, 66 * s, 9 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.creamDim;
      ctx.beginPath(); ctx.arc(side * 46 * s, 66 * s, 3.6 * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#3a4448';
    ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(0, 62 * s); ctx.lineTo(0, 78 * s); ctx.stroke();
    ctx.fillStyle = '#1c2226';
    ctx.beginPath(); ctx.ellipse(0, 81 * s, 6 * s, 8 * s, 0, 0, Math.PI * 2); ctx.fill();
  }

  // --- Navigation lights: red port, green starboard, white tail strobe -----
  const strobe = (time % 1.1) < 0.09;
  const light = (x, y, colour, r) => {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    glow.addColorStop(0, colour);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, r * 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  };
  light(-168 * s, wingY - 8 * s, '#ff4b3a', 4.2 * s);
  light(168 * s, wingY - 8 * s, '#3aff8a', 4.2 * s);
  if (strobe) light(0, 68 * s, '#ffffff', 4.6 * s);
  light(0, -70 * s, PALETTE.saffron, 3 * s); // landing light glow

  // --- Wingtip wake ribbons when pulling / banking hard ---------------------
  const wakeStrength = clamp(Math.abs(plane.roll) * 1.2 + Math.max(0, plane.pitch) * 1.4, 0, 1);
  if (wakeStrength > 0.22 && !plane.onGround) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = `rgba(247,234,210,${0.4 * wakeStrength})`;
      ctx.lineWidth = 3.4 * s;
      ctx.beginPath();
      ctx.moveTo(side * 166 * s, wingY + 4 * s);
      ctx.bezierCurveTo(
        side * 190 * s, wingY + 44 * s,
        side * 176 * s, wingY + 96 * s,
        side * 196 * s, wingY + 150 * s,
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Cockpit shell: glareshield, pillars and panel backplate. Gauges are
 *  drawn by instruments.js into the returned panel rectangle. */
export function drawCockpitShell(ctx, view, plane) {
  const { width: w, height: h } = view;
  const panelTop = h * 0.56;
  // Windshield pillars.
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(w * 0.075, 0); ctx.lineTo(w * 0.16, panelTop + 10); ctx.lineTo(0, panelTop + 30);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0); ctx.lineTo(w * 0.925, 0); ctx.lineTo(w * 0.84, panelTop + 10); ctx.lineTo(w, panelTop + 30);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.045); // header rail
  // Centre post, slim.
  ctx.fillRect(w / 2 - 3, h * 0.045, 6, panelTop * 0.34);
  // Glareshield brow over the panel.
  const browGrad = ctx.createLinearGradient(0, panelTop - 26, 0, panelTop + 16);
  browGrad.addColorStop(0, '#123a42');
  browGrad.addColorStop(1, '#081f26');
  ctx.fillStyle = browGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.06, panelTop + 14);
  ctx.quadraticCurveTo(w / 2, panelTop - 34, w * 0.94, panelTop + 14);
  ctx.lineTo(w * 0.94, panelTop + 30);
  ctx.quadraticCurveTo(w / 2, panelTop - 12, w * 0.06, panelTop + 30);
  ctx.closePath(); ctx.fill();
  // Panel backplate.
  const panelGrad = ctx.createLinearGradient(0, panelTop, 0, h);
  panelGrad.addColorStop(0, '#10404a');
  panelGrad.addColorStop(1, '#082730');
  ctx.fillStyle = panelGrad;
  ctx.fillRect(0, panelTop + 18, w, h - panelTop);
  ctx.fillStyle = 'rgba(242,169,59,0.5)';
  ctx.fillRect(0, panelTop + 18, w, 2.5);
  // Yoke hint at the bottom centre, tilting with roll.
  ctx.save();
  ctx.translate(w / 2, h * 1.02);
  ctx.rotate(plane.roll * 0.7);
  ctx.strokeStyle = '#0a2229';
  ctx.lineWidth = h * 0.035;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.085, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.restore();
  return { x: w * 0.045, y: panelTop + h * 0.055, width: w * 0.91, height: h - panelTop - h * 0.075 };
}

export { roundedRect };
