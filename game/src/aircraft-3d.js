// LIFTLINE aircraft: a high-wing mail plane drawn as shaded polygons from a
// three-quarter chase view. Long wing, struts, riveted panels, striped tail
// with the strip number, spinning prop blur, nav lights, exhaust puffs and a
// shadow that races over the terrain below. Bank and pitch move the whole
// airframe; rotor turbulence shakes it in proportion to the sink.

import { clamp } from './flight-model.js';

function poly(ctx, points, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function line(ctx, x1, y1, x2, y2, stroke, width) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

// Local airframe coordinates: x right, y down, nose toward -y (away, up-screen).
// The transform banks, pitches and scales the whole aircraft as one rigid body.
export function drawAircraft(ctx, state, timeSec, cx = 592, cy = 468, scale = 1) {
  const turbulence = clamp(-Math.min(0, state.liftFpm) / 1400, 0, 1);
  const shakeX = Math.sin(timeSec * 31) * turbulence * 5;
  const shakeY = Math.cos(timeSec * 27) * turbulence * 4
    + Math.sin(timeSec * 2.1) * 3; // gentle bob in living air
  const bank = state.bankDeg * Math.PI / 180;
  const pitchSquash = 1 - Math.abs(state.pitchDeg) * 0.006;
  const s = scale * 1.02;
  const pt = (x, y) => {
    const rx = x * Math.cos(bank) - y * Math.sin(bank) * pitchSquash;
    const ry = x * Math.sin(bank) + y * Math.cos(bank) * pitchSquash;
    return [cx + shakeX + rx * s, cy + shakeY + ry * s];
  };
  const P = (pts) => pts.map(([x, y]) => pt(x, y));

  drawAircraftShadow(ctx, state, cx, cy, scale);

  // Far wing (left) behind the fuselage, then tail, then near wing on top.
  poly(ctx, P([[-8, -34], [-168, -58], [-178, -38], [-30, -6]]), '#d8d2c2');
  poly(ctx, P([[-168, -58], [-178, -38], [-150, -34], [-142, -52]]), '#c84b3c');
  // Wing panel lines and rivets on the far wing.
  for (let i = 1; i <= 4; i++) {
    const a = pt(-30 - i * 30, -10 - i * 8), b = pt(-38 - i * 30, -34 - i * 6);
    line(ctx, a[0], a[1], b[0], b[1], 'rgba(90,84,70,0.45)', 1.6);
  }

  // Tailplane and striped fin carrying the strip number 14.
  poly(ctx, P([[-64, 78], [58, 78], [44, 98], [-50, 98]]), '#e4ddca');
  poly(ctx, P([[-64, 78], [-50, 98], [-34, 98], [-42, 78]]), '#c84b3c');
  poly(ctx, P([[42, 78], [58, 78], [44, 98], [30, 98]]), '#c84b3c');
  poly(ctx, P([[-7, 96], [-4, 34], [16, 30], [20, 96]]), '#c84b3c');
  poly(ctx, P([[-4, 34], [16, 30], [17, 52], [-5, 56]]), '#f0ead8');
  const finNum = pt(6, 84);
  ctx.save();
  ctx.translate(finNum[0], finNum[1]);
  ctx.rotate(bank);
  ctx.font = `900 ${Math.round(25 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('14', 0, 8 * s);
  ctx.restore();

  // Fuselage: tapered body with a sunlit spine and shaded belly.
  poly(ctx, P([[-26, 92], [-30, 6], [-20, -58], [0, -86], [22, -58], [30, 6], [24, 92]]), '#efe8d6');
  poly(ctx, P([[0, -86], [22, -58], [30, 6], [24, 92], [6, 92], [10, -20]]), '#ddd3ba');
  poly(ctx, P([[-26, 92], [-30, 6], [-20, -58], [-8, -78], [-6, 92]]), '#f7f1de');
  // Mail livery stripe along the flank.
  poly(ctx, P([[-29, 34], [29, 34], [27, 50], [-27, 50]]), '#1f6f6b');
  poly(ctx, P([[-28, 50], [27, 50], [26, 56], [-26, 56]]), '#e8a33c');
  const reg = pt(0, 46);
  ctx.save();
  ctx.translate(reg[0], reg[1]);
  ctx.rotate(bank);
  ctx.font = `800 ${Math.round(11.5 * s)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('LIFTLINE MAIL', 0, 4 * s);
  ctx.restore();

  // Cabin glass with sky reflection and two pilot silhouettes.
  poly(ctx, P([[-19, -44], [19, -44], [23, -12], [-23, -12]]), '#274b63');
  poly(ctx, P([[-19, -44], [-2, -44], [-8, -12], [-23, -12]]), '#4d84a8');
  poly(ctx, P([[4, -44], [12, -44], [8, -12], [0, -12]]), 'rgba(190,228,255,0.75)');
  for (const hx of [-10, 10]) {
    const head = pt(hx, -27);
    ctx.fillStyle = '#1c2432';
    ctx.beginPath(); ctx.arc(head[0], head[1], 6.4 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8a33c';
    ctx.beginPath(); ctx.arc(head[0], head[1] - 2.4 * s, 6.4 * s, Math.PI, Math.PI * 2); ctx.fill();
  }

  // Near wing (right) over the cabin, with struts down to the gear legs.
  poly(ctx, P([[6, -40], [176, -66], [188, -42], [34, -2]]), '#f2ecda');
  poly(ctx, P([[150, -61], [176, -66], [188, -42], [160, -38]]), '#c84b3c');
  poly(ctx, P([[6, -40], [176, -66], [180, -56], [20, -28]]), '#ffffff');
  for (let i = 1; i <= 5; i++) {
    const a = pt(34 + i * 26, -6 - i * 7), b = pt(26 + i * 26, -34 - i * 6);
    line(ctx, a[0], a[1], b[0], b[1], 'rgba(90,84,70,0.45)', 1.6);
  }
  // Aileron hinge line and flap that droops when flaps are down.
  const flapDrop = state.flapsDown ? 13 : 3;
  poly(ctx, P([[52, -8], [128, -30], [130, -30 + flapDrop], [54, -8 + flapDrop]]), '#d8d2c2');
  const strutTop = pt(96, -34), strutBot = pt(30, 44);
  line(ctx, strutTop[0], strutTop[1], strutBot[0], strutBot[1], '#8a8272', 4.4 * s);
  const strutTopL = pt(-92, -30), strutBotL = pt(-28, 44);
  line(ctx, strutTopL[0], strutTopL[1], strutBotL[0], strutBotL[1], '#8a8272', 4.4 * s);

  // Fixed gear with spats, wheels touching nothing but air.
  for (const gx of [-30, 30]) {
    const legTop = pt(gx * 0.7, 40), wheel = pt(gx, 82);
    line(ctx, legTop[0], legTop[1], wheel[0], wheel[1], '#6e675a', 5 * s);
    ctx.fillStyle = '#2c2c30';
    ctx.beginPath(); ctx.ellipse(wheel[0], wheel[1], 11 * s, 14 * s, bank, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9c2ae';
    ctx.beginPath(); ctx.ellipse(wheel[0], wheel[1], 4.6 * s, 6 * s, bank, 0, Math.PI * 2); ctx.fill();
    poly(ctx, P([[gx - 10, 58], [gx + 10, 58], [gx + 8, 76], [gx - 8, 76]]), '#1f6f6b');
  }

  // Engine cowl and spinning prop blur ahead of the nose.
  poly(ctx, P([[-17, -58], [19, -58], [14, -88], [-12, -88]]), '#b03a2e');
  const nose = pt(1, -92);
  const propR = (58 + state.throttle * 26) * s;
  ctx.strokeStyle = `rgba(240,236,220,${0.24 + state.throttle * 0.30})`;
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.ellipse(nose[0], nose[1], propR, propR * 0.30, bank, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(60,54,48,0.55)';
  ctx.lineWidth = 3 * s;
  const bladeAng = timeSec * (14 + state.throttle * 40);
  for (let i = 0; i < 3; i++) {
    const a = bladeAng + i * Math.PI * 2 / 3;
    line(ctx, nose[0], nose[1],
      nose[0] + Math.cos(a) * propR * 0.96,
      nose[1] + Math.sin(a) * propR * 0.29, 'rgba(60,54,48,0.55)', 3.4 * s);
  }
  ctx.fillStyle = '#e8a33c';
  ctx.beginPath(); ctx.arc(nose[0], nose[1], 7 * s, 0, Math.PI * 2); ctx.fill();

  // Exhaust puffs trail when the little engine works hard.
  if (state.throttle > 0.55) {
    for (let i = 0; i < 6; i++) {
      const phase = (timeSec * 1.6 + i / 6) % 1;
      const puff = pt(20 + phase * 26, -52 + phase * 120);
      ctx.fillStyle = `rgba(240,238,232,${0.34 * (1 - phase)})`;
      ctx.beginPath();
      ctx.arc(puff[0], puff[1], (5 + phase * 17) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Nav lights: red left, green right, white tail strobe.
  const navL = pt(-176, -48), navR = pt(186, -52), navT = pt(6, 98);
  glowDot(ctx, navL, '#ff5040', 6 * s);
  glowDot(ctx, navR, '#3cff7a', 6 * s);
  if (Math.sin(timeSec * 6) > 0.72) glowDot(ctx, navT, '#ffffff', 8 * s);

  // Mail sacks visible in the open rear door when the load is still aboard.
  if (state.mailKg > 0) {
    poly(ctx, P([[18, 58], [30, 58], [29, 84], [19, 84]]), '#7a5c38');
    poly(ctx, P([[20, 62], [28, 62], [27, 74], [21, 74]]), '#c9a86a');
    const sackLabel = pt(24, 70);
    ctx.font = `800 ${Math.round(7 * s)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5a4326';
    ctx.fillText('MAIL', sackLabel[0], sackLabel[1] + 2);
  }
}

function glowDot(ctx, p, color, r) {
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.28;
  ctx.beginPath(); ctx.arc(p[0], p[1], r * 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.beginPath(); ctx.arc(p[0], p[1], r * 0.62, 0, Math.PI * 2); ctx.fill();
}

// The shadow races over water and rock far below, shrinking with altitude.
export function drawAircraftShadow(ctx, state, cx, cy, scale) {
  const heightAbove = clamp((state.altFt - 600) / 3200, 0, 1);
  const shadowY = cy + 150 + heightAbove * 60;
  const shadowX = cx - 90 - heightAbove * 70;
  const w = (240 - heightAbove * 110) * scale;
  ctx.fillStyle = `rgba(24,30,44,${0.30 - heightAbove * 0.14})`;
  ctx.beginPath();
  ctx.ellipse(shadowX, shadowY, w, w * 0.16, -0.10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(shadowX, shadowY, w * 0.22, w * 0.30, -0.10, 0, Math.PI * 2);
  ctx.fill();
}
