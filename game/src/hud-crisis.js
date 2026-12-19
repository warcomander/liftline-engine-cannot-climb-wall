// LIFTLINE crisis dashboard: checklist left, aircraft state right, priced
// YOUR CALL panel, centre banner, heading tape, big speed/altitude numbers,
// seven lit round gauges along the bottom and a circular minimap. The HUD
// sells the bargain at a glance: lift gained, sink owed, mail at stake.

import { WORLD, SORTIES, THERMALS, VILLAGES } from './world-terrain.js';
import { STRIP_Z, STALL_KT, clamp, formatClock } from './flight-model.js';

const INK = '#f4ecd8';
const DIM = '#c9bfa4';
const PANEL = 'rgba(16,22,36,0.82)';
const EDGE = 'rgba(244,236,216,0.28)';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function drawTopBar(ctx, state) {
  ctx.fillStyle = 'rgba(12,17,30,0.92)';
  ctx.fillRect(0, 0, 1280, 46);
  text(ctx, 'LIFTLINE', 18, 31, 24, '#ffd977', 900);
  const sortie = SORTIES[state.sortieIdx % SORTIES.length];
  text(ctx, `SORTIE ${state.sortieIdx + 1}/12 → ${state.to.toUpperCase()} · ${state.mailKg} KG MAIL`,
    178, 29, 15, INK, 800);
  text(ctx, formatClock(state.darkSec), 640, 34, 30,
    state.darkSec < 600 ? '#ff8a7a' : '#ffd977', 900, 'center');
  text(ctx, 'TO DARK', 640, 13, 10, DIM, 800, 'center');
  text(ctx, `SCORE ${state.score}`, 1010, 29, 17, INK, 900, 'right');
  text(ctx, `ALT ${Math.round(state.altFt).toLocaleString('en-US')} FT`, 1262, 29, 17, '#8fd8ff', 900, 'right');
  drawHeadingTape(ctx, state);
  void sortie;
}

function drawHeadingTape(ctx, state) {
  const cx = 640, y = 58;
  panel(ctx, cx - 150, y - 13, 300, 26);
  for (let d = -40; d <= 40; d += 10) {
    const hdg = ((Math.round(state.headingDeg / 10) * 10 + d) % 360 + 360) % 360;
    const x = cx + d * 3.4;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y + 8); ctx.lineTo(x, y + 13); ctx.stroke();
    if (d % 30 === 0) {
      const label = hdg === 0 ? 'N' : hdg === 90 ? 'E' : hdg === 180 ? 'S' : hdg === 270 ? 'W'
        : String(Math.round(hdg / 10)).padStart(2, '0');
      text(ctx, label, x, y + 2, 11, INK, 800, 'center');
    }
  }
  ctx.fillStyle = '#ffd977';
  ctx.beginPath();
  ctx.moveTo(cx - 7, y - 13); ctx.lineTo(cx + 7, y - 13); ctx.lineTo(cx, y - 4);
  ctx.closePath(); ctx.fill();
  text(ctx, `${String(Math.round(state.headingDeg)).padStart(3, '0')}°`, cx, y + 30, 13, '#ffd977', 900, 'center');
}

export function drawChecklist(ctx, state) {
  const x = 14, y = 86, w = 252;
  panel(ctx, x, y, w, 168);
  text(ctx, `SORTIE ${state.sortieIdx + 1} OF 12 · ${state.to.toUpperCase()}`, x + 12, y + 24, 13, '#ffd977', 900);
  const items = [
    [`Deliver ${state.mailStartKg.toLocaleString('en-US')} kg mail`, state.mailKg > 0],
    [`Thread rings ${state.ringsHit}/${state.ringsTotal}`, state.ringsHit >= state.ringsTotal],
    [`Surf lift, dodge rotor`, state.liftFpm > 240],
    [`Land Cliff Strip 14, hull ${Math.round(state.hullPct)}%`, false],
    [`Pay ${state.pay} on delivery`, state.mailKg > 0],
  ];
  items.forEach(([label, done], i) => {
    const iy = y + 50 + i * 23;
    ctx.strokeStyle = done ? '#5effaa' : DIM;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 12, iy - 11, 14, 14);
    if (done) {
      ctx.strokeStyle = '#5effaa';
      ctx.beginPath();
      ctx.moveTo(x + 14, iy - 4); ctx.lineTo(x + 18, iy); ctx.lineTo(x + 25, iy - 10);
      ctx.stroke();
    }
    text(ctx, label, x + 34, iy + 1, 13.5, done ? INK : DIM, 700);
  });
  const windLine = `WIND ${state.windKt} KT · LIFT EAST · ROTOR LEE`;
  text(ctx, windLine, x + 12, y + 168 - 8, 11.5, '#8fd8ff', 800);
}

export function drawAircraftState(ctx, state) {
  const x = 1014, y = 86, w = 252;
  panel(ctx, x, y, w, 168);
  text(ctx, 'AIRCRAFT STATE', x + 12, y + 24, 13, '#ffd977', 900);
  const rows = [
    ['ENGINE 40 HP', state.heatPct, state.heatPct > 82 ? '#ff6a55' : '#ffb35c'],
    ['HULL', state.hullPct, '#8fd8ff'],
    ['FLAPS', state.flapPct, '#5effaa'],
    ['PROP', state.propPct, '#ffe066'],
    ['FUEL', state.fuelPct, state.fuelPct < 22 ? '#ff6a55' : '#ffb35c'],
  ];
  rows.forEach(([label, pct, color], i) => {
    const ry = y + 48 + i * 22;
    text(ctx, label, x + 12, ry, 12, DIM, 800);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(x + 112, ry - 10, 92, 11);
    ctx.fillStyle = color;
    ctx.fillRect(x + 112, ry - 10, 92 * clamp(pct, 0, 100) / 100, 11);
    text(ctx, `${Math.round(pct)}%`, x + w - 12, ry, 12.5, INK, 800, 'right');
  });
  const lift = Math.round(state.liftFpm);
  text(ctx, lift >= 0 ? `LIFT +${lift} FPM · SURFING` : `SINK ${lift} FPM · ROTOR`,
    x + 12, y + 168 - 8, 12.5, lift >= 0 ? '#5effaa' : '#ff8a7a', 900);
}

export function drawBanner(ctx, title, subtitle, danger = true) {
  const w = 560, x = 640 - w / 2, y = 96;
  ctx.fillStyle = danger ? 'rgba(146,38,30,0.94)' : 'rgba(24,92,66,0.94)';
  ctx.strokeStyle = '#ffd977';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, 58, 8); ctx.fill(); ctx.stroke();
  text(ctx, title, 640, y + 27, 25, '#ffffff', 900, 'center');
  text(ctx, subtitle, 640, y + 48, 14, '#ffe9c4', 700, 'center');
}

export function drawCallPanel(ctx, state) {
  if (!state.call) return;
  const x = 986, y = 268, w = 280;
  panel(ctx, x, y, w, 148);
  ctx.strokeStyle = '#ffd977';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, 148, 8); ctx.stroke();
  text(ctx, 'YOUR CALL — CHOOSE NOW', x + 14, y + 26, 15, '#ffd977', 900);
  state.call.options.forEach((opt, i) => {
    const oy = y + 56 + i * 34;
    text(ctx, `[${opt.key}] ${opt.label}`, x + 14, oy, 14.5, INK, 900);
    text(ctx, opt.price, x + 14, oy + 17, 12, '#ffb35c', 800);
  });
}

export function drawBigNumbers(ctx, state) {
  text(ctx, `${Math.round(state.speedKt)}`, 34, 356, 62, '#ffffff', 900);
  text(ctx, 'KT', 36, 380, 17, '#8fd8ff', 900);
  if (state.speedKt < STALL_KT + 8) {
    text(ctx, 'STALL NEAR', 36, 404, 14, '#ff8a7a', 900);
  }
  const alt = `${Math.round(state.altFt).toLocaleString('en-US')} FT`;
  const altX = state.call ? 968 : 1246; // never under the YOUR CALL panel
  if (state.call) panel(ctx, 748, 314, 228, 80); // backing so ring/terrain never eat the number
  text(ctx, alt, altX, 356, 44, '#ffffff', 900, 'right');
  const vario = Math.round(state.varioFpm);
  text(ctx, `${vario >= 0 ? '▲ +' : '▼ '}${vario} FPM`, altX, 384, 17,
    vario >= 0 ? '#5effaa' : '#ff8a7a', 900, 'right');
  // Energy bar: height plus speed, the only currency that matters.
  const energyPct = clamp(state.energyFt / 6800, 0, 1);
  panel(ctx, 34, 420, 210, 34);
  text(ctx, 'ENERGY', 44, 442, 11, DIM, 900);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(104, 431, 128, 12);
  ctx.fillStyle = energyPct > 0.42 ? '#5effaa' : energyPct > 0.26 ? '#ffe066' : '#ff6a55';
  ctx.fillRect(104, 431, 128 * energyPct, 12);
}

const GAUGES = [
  { label: 'ALT', unit: 'FT', min: 0, max: 5000, get: (s) => s.altFt, fmt: (v) => Math.round(v) },
  { label: 'SPD', unit: 'KT', min: 0, max: 140, get: (s) => s.speedKt, fmt: (v) => Math.round(v) },
  { label: 'HDG', unit: '°', min: 0, max: 360, get: (s) => s.headingDeg, fmt: (v) => Math.round(v) + '°' },
  { label: 'VARIO', unit: 'FPM', min: -1600, max: 1600, get: (s) => s.varioFpm, fmt: (v) => Math.round(v) },
  { label: 'LIFT', unit: 'FPM', min: -1200, max: 1600, get: (s) => s.liftFpm, fmt: (v) => Math.round(v) },
  { label: 'THR', unit: '%', min: 0, max: 100, get: (s) => s.throttle * 100, fmt: (v) => Math.round(v) + '%' },
  { label: 'FUEL', unit: '%', min: 0, max: 100, get: (s) => s.fuelPct, fmt: (v) => Math.round(v) + '%' },
];

export function drawGaugeStrip(ctx, state) {
  ctx.fillStyle = 'rgba(12,17,30,0.94)';
  ctx.fillRect(0, 612, 1280, 108);
  ctx.strokeStyle = EDGE;
  ctx.beginPath(); ctx.moveTo(0, 612); ctx.lineTo(1280, 612); ctx.stroke();
  GAUGES.forEach((g, i) => {
    const cx = 108 + i * 142, cy = 660, r = 42;
    const value = clamp(g.get(state), g.min, g.max);
    const frac = (value - g.min) / (g.max - g.min);
    ctx.fillStyle = '#1a2236';
    ctx.strokeStyle = i === 4 ? '#5effaa' : '#c9bfa4';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    for (let t = 0; t <= 8; t++) {
      const a = Math.PI * 0.75 + t / 8 * Math.PI * 1.5;
      ctx.strokeStyle = 'rgba(244,236,216,0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - 7), cy + Math.sin(a) * (r - 7));
      ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
      ctx.stroke();
    }
    if (g.min < 0) {
      const zeroA = Math.PI * 0.75 + (0 - g.min) / (g.max - g.min) * Math.PI * 1.5;
      ctx.strokeStyle = '#5effaa';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(zeroA) * (r - 10), cy + Math.sin(zeroA) * (r - 10));
      ctx.lineTo(cx + Math.cos(zeroA) * (r - 1), cy + Math.sin(zeroA) * (r - 1));
      ctx.stroke();
    }
    const needleA = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd977';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleA) * (r - 9), cy + Math.sin(needleA) * (r - 9));
    ctx.stroke();
    ctx.fillStyle = '#ffd977';
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    text(ctx, g.label, cx, cy + 24, 11, DIM, 900, 'center');
    text(ctx, String(g.fmt(g.get(state))), cx, cy + 38, 12.5, INK, 900, 'center');
  });
  // Depth strip under the gauges: the whole season in one line.
  text(ctx, '12 SORTIES · 48 RINGS · 18 VILLAGES · 26 THERMALS · 18 REFITS · 24 FEATS · CLIFF STRIP 14',
    640, 714, 13, '#ffd977', 900, 'center');
}

export function drawMinimap(ctx, state) {
  const cx = 1176, cy = 516, r = 78;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#274b63'; // fjord water
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = '#3d6b4a'; // the wall, east side
  ctx.beginPath();
  ctx.moveTo(cx + 6, cy - r);
  ctx.bezierCurveTo(cx + r * 0.7, cy - r * 0.4, cx + r * 0.5, cy + r * 0.3, cx + r, cy + r);
  ctx.lineTo(cx + r, cy - r);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#557d4e'; // west shoulder
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r);
  ctx.bezierCurveTo(cx - r * 0.55, cy - r * 0.2, cx - r * 0.7, cy + r * 0.4, cx - r, cy + r);
  ctx.closePath(); ctx.fill();
  // Lift band green, rotor red: the two lines that run your life.
  ctx.strokeStyle = 'rgba(94,255,170,0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx + 20, cy + r);
  ctx.bezierCurveTo(cx + 30, cy + 20, cx + 24, cy - 30, cx + 34, cy - r);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,92,80,0.9)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx + 2, cy + r);
  ctx.bezierCurveTo(cx + 8, cy + 16, cx + 4, cy - 34, cx + 12, cy - r);
  ctx.stroke();
  // Thermals as amber dots, villages as warm squares.
  for (const t of THERMALS) {
    const mz = cy + r - (t.z / (STRIP_Z + 1200)) * r * 2;
    const mx = cx + t.x / 900 * r;
    ctx.fillStyle = 'rgba(255,196,110,0.9)';
    ctx.beginPath(); ctx.arc(mx, mz, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  for (const v of VILLAGES) {
    const mz = cy + r - (v.z / (STRIP_Z + 1200)) * r * 2;
    const mx = cx + v.x / 900 * r;
    ctx.fillStyle = '#ffe9c4';
    ctx.fillRect(mx - 2, mz - 2, 4, 4);
  }
  // Strip 14 and the aircraft arrow.
  const stripY = cy + r - (STRIP_Z / (STRIP_Z + 1200)) * r * 2;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx + 16, stripY - 2, 16, 4);
  const planeY = cy + r - clamp(state.z / (STRIP_Z + 1200), 0, 1) * r * 2;
  const planeX = cx + state.x / 900 * r;
  ctx.fillStyle = '#ffd977';
  ctx.strokeStyle = '#1a2236';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(planeX, planeY - 11);
  ctx.lineTo(planeX - 7, planeY + 8);
  ctx.lineTo(planeX, planeY + 4);
  ctx.lineTo(planeX + 7, planeY + 8);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'N', cx, cy - r + 16, 13, INK, 900, 'center');
  const distNm = Math.max(0, (STRIP_Z - state.z) / 1852).toFixed(1);
  text(ctx, `${distNm} NM`, cx, cy + r - 8, 12, INK, 900, 'center');
  void WORLD;
}

export function drawControlsHint(ctx) {
  panel(ctx, 14, 560, 430, 40);
  text(ctx, '←→ BANK · ↑ DIVE ↓ CLIMB · SHIFT/CTRL THROTTLE · F FLAPS · 1/2/3 CALL',
    26, 585, 13, DIM, 800);
}
