// LIFTLINE renderer: a hand-written software 3D chase view over the fjord.
// Faceted terrain with fog, glittering water, villages with lit windows,
// thermal columns with circling birds, red rotor swirls on the lee side,
// green lift chevrons on the windward face, ring gates and Cliff Strip 14.
// No library, no assets: every pixel is drawn from the world model.

import { terrainHeightFt, terrainKind, hashNoise, VILLAGES, THERMALS, ringGate } from './world-terrain.js';
import { STRIP_Z, clamp } from './flight-model.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const PALETTES = {
  golden: {
    skyTop: '#2e4a7a', skyMid: '#c96f4a', skyLow: '#f4b266', sun: '#ffe9b0',
    fog: [226, 166, 116], water: [30, 88, 112], waterGlitter: '#ffd98a',
    shore: [188, 158, 104], pine: [34, 88, 50], pineHigh: [48, 100, 58],
    rock: [106, 94, 90], snow: [242, 238, 232], cloud: 'rgba(255,226,196,',
  },
  dawn: {
    skyTop: '#3a4470', skyMid: '#b45a7a', skyLow: '#f2a56b', sun: '#fff0c0',
    fog: [242, 165, 107], water: [44, 84, 112], waterGlitter: '#ffc4d6',
    shore: [190, 152, 108], pine: [40, 88, 60], pineHigh: [58, 98, 68],
    rock: [116, 98, 98], snow: [246, 236, 238], cloud: 'rgba(255,214,220,',
  },
  storm: {
    skyTop: '#26324a', skyMid: '#5a6478', skyLow: '#a8a49a', sun: '#e8e4d8',
    fog: [150, 152, 150], water: [36, 70, 88], waterGlitter: '#cfd8dc',
    shore: [150, 134, 104], pine: [36, 76, 52], pineHigh: [50, 84, 58],
    rock: [104, 98, 96], snow: [232, 234, 236], cloud: 'rgba(210,214,220,',
  },
};

function mixFog(rgb, fog, t) {
  const r = Math.round(rgb[0] + (fog[0] - rgb[0]) * t);
  const g = Math.round(rgb[1] + (fog[1] - rgb[1]) * t);
  const b = Math.round(rgb[2] + (fog[2] - rgb[2]) * t);
  return `rgb(${r},${g},${b})`;
}

// Camera sits behind and above the aircraft, looking down the fjord.
export function makeCamera(state) {
  return {
    x: state.x * 0.82,
    yFt: state.altFt + 210,
    z: state.z - 340,
    horizonY: 292 - state.pitchDeg * 4 - state.bankDeg * 0.6,
    focal: 760,
  };
}

export function project(cam, x, yFt, z) {
  const dz = Math.max(24, z - cam.z);
  const scale = cam.focal / dz;
  return {
    sx: VIEW_W / 2 + (x - cam.x) * scale,
    sy: cam.horizonY + (cam.yFt - yFt) * 0.30 * scale,
    scale, dz,
  };
}

export function drawSky(ctx, pal, timeSec) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.55, pal.skyMid);
  grad.addColorStop(1, pal.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun low over the fjord mouth, with a halo the water answers.
  const sunX = 470, sunY = 252;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 240);
  halo.addColorStop(0, 'rgba(255,240,190,0.95)');
  halo.addColorStop(0.18, 'rgba(255,214,140,0.55)');
  halo.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 260, sunY - 260, 520, 520);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  drawDistantPeaks(ctx, pal, 0.35, 300, 150, 11);
  drawDistantPeaks(ctx, pal, 0.55, 330, 110, 23);
  drawClouds(ctx, pal, timeSec);
}

function drawDistantPeaks(ctx, pal, alpha, baseY, amp, seed) {
  ctx.fillStyle = `rgba(58,64,96,${alpha})`;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let sx = 0; sx <= VIEW_W; sx += 64) {
    const peak = baseY - amp * (0.35 + hashNoise(sx / 64, seed) * 0.85);
    ctx.lineTo(sx + 32, peak);
    ctx.lineTo(sx + 64, baseY - amp * 0.18 * hashNoise(sx / 64, seed + 5));
  }
  ctx.lineTo(VIEW_W, baseY + 90);
  ctx.lineTo(0, baseY + 90);
  ctx.closePath(); ctx.fill();
  // Snow caps catch the last light.
  ctx.fillStyle = `rgba(255,244,224,${alpha * 0.9})`;
  for (let sx = 0; sx <= VIEW_W; sx += 64) {
    const peak = baseY - amp * (0.35 + hashNoise(sx / 64, seed) * 0.85);
    if (peak < baseY - amp * 0.72) {
      ctx.beginPath();
      ctx.moveTo(sx + 20, peak + 20); ctx.lineTo(sx + 32, peak);
      ctx.lineTo(sx + 44, peak + 20); ctx.lineTo(sx + 32, peak + 12);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawClouds(ctx, pal, timeSec) {
  for (let i = 0; i < 16; i++) {
    const drift = (timeSec * (3 + hashNoise(i, 3) * 5) + hashNoise(i, 5) * 1600) % 1700;
    const cx = drift - 220;
    const cy = 46 + hashNoise(i, 7) * 210;
    const w = 90 + hashNoise(i, 9) * 190;
    const puffs = 5 + Math.floor(hashNoise(i, 11) * 4);
    for (let p = 0; p < puffs; p++) {
      const px = cx + (p / puffs - 0.5) * w;
      const py = cy + Math.sin(p * 1.7 + i) * 9;
      const r = w * (0.16 + hashNoise(i * 9 + p, 13) * 0.14);
      ctx.fillStyle = pal.cloud + (0.20 + hashNoise(i, p) * 0.22) + ')';
      ctx.beginPath(); ctx.ellipse(px, py, r * 1.7, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(70,52,80,0.20)';
    ctx.beginPath(); ctx.ellipse(cx, cy + w * 0.09, w * 0.52, w * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  }
}

// Faceted terrain: far rows first, each quad flat-shaded by height, slope
// and a hash speckle, then fogged toward the sky colour.
export function drawTerrain(ctx, cam, pal, timeSec) {
  const cols = [];
  for (let x = -1050; x <= 1050; x += 105) cols.push(x);
  const rows = [];
  for (let i = 0; i <= 30; i++) rows.push(cam.z + 260 + Math.pow(i / 30, 1.72) * 9800);
  const grid = rows.map((z) => cols.map((x) => {
    const h = terrainHeightFt(x, z);
    const p = project(cam, x, Math.max(h, 0), z);
    return { x, z, h, sx: p.sx, sy: p.sy };
  }));
  for (let r = rows.length - 2; r >= 0; r--) {
    const fogT = clamp((rows[r] - cam.z) / 10500, 0, 0.86);
    for (let c = 0; c < cols.length - 1; c++) {
      const a = grid[r][c], b = grid[r][c + 1], d = grid[r + 1][c + 1], e = grid[r + 1][c];
      if (Math.max(a.sx, b.sx, d.sx, e.sx) < -80 || Math.min(a.sx, b.sx, d.sx, e.sx) > VIEW_W + 80) continue;
      const hMid = (a.h + b.h + d.h + e.h) / 4;
      const slope = Math.abs(b.h - a.h) / 105;
      const kind = terrainKind(hMid, slope);
      let base = pal[kind === 'pine-high' ? 'pineHigh' : kind];
      const shade = 0.82 + hashNoise(c * 3 + Math.floor(rows[r] / 300), r) * 0.36
        - clamp(slope, 0, 1.4) * 0.10;
      const rgb = base.map((v) => clamp(Math.round(v * shade), 0, 255));
      ctx.fillStyle = mixFog(rgb, pal.fog, fogT);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy);
      ctx.lineTo(d.sx, d.sy); ctx.lineTo(e.sx, e.sy);
      ctx.closePath(); ctx.fill();
      if (kind === 'water') drawWaterGlitter(ctx, a, b, d, e, pal, timeSec, r, c);
      if ((kind === 'pine' || kind === 'pine-high') && r < 17) {
        drawTreeSpeckle(ctx, a, b, d, e, fogT, r, c);
      }
    }
  }
}

function drawWaterGlitter(ctx, a, b, d, e, pal, timeSec, r, c) {
  const sparkle = hashNoise(c * 13 + Math.floor(timeSec * 2), r * 7);
  if (sparkle < 0.45) return;
  const cx = (a.sx + b.sx + d.sx + e.sx) / 4;
  const cy = (a.sy + b.sy + d.sy + e.sy) / 4;
  const w = Math.abs(b.sx - a.sx) * (0.24 + sparkle * 0.3);
  ctx.strokeStyle = pal.waterGlitter;
  ctx.globalAlpha = 0.25 + sparkle * 0.5;
  ctx.lineWidth = Math.max(1, (b.sx - a.sx) * 0.03);
  ctx.beginPath(); ctx.moveTo(cx - w / 2, cy); ctx.lineTo(cx + w / 2, cy); ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawTreeSpeckle(ctx, a, b, d, e, fogT, r, c) {
  const n = 3;
  for (let i = 0; i < n; i++) {
    const u = hashNoise(c * 31 + i, r * 17);
    const v = hashNoise(c * 37 + i, r * 19);
    const sx = a.sx + (b.sx - a.sx) * u + (e.sx - a.sx) * v * 0.6;
    const sy = a.sy + (e.sy - a.sy) * v;
    const size = clamp(Math.abs(b.sx - a.sx) * 0.16, 2, 15);
    ctx.fillStyle = mixFog([26, 62, 38], [244, 178, 102], fogT);
    ctx.beginPath();
    ctx.moveTo(sx, sy - size); ctx.lineTo(sx - size * 0.42, sy);
    ctx.lineTo(sx + size * 0.42, sy); ctx.closePath(); ctx.fill();
  }
}

// Villages: little houses with warm windows on both banks.
export function drawVillages(ctx, cam, pal) {
  const sorted = [...VILLAGES].sort((p, q) => q.z - p.z);
  for (const v of sorted) {
    const dz = v.z - cam.z;
    if (dz < 200 || dz > 9000) continue;
    const groundFt = Math.max(24, terrainHeightFt(v.x, v.z));
    for (let i = 0; i < v.houses; i++) {
      const hx = v.x + (hashNoise(i, v.z) - 0.5) * 190;
      const hz = v.z + (hashNoise(i, v.x) - 0.5) * 240;
      const hy = Math.max(24, terrainHeightFt(hx, hz));
      const p = project(cam, hx, hy, hz);
      const w = clamp(46 * p.scale, 2, 34);
      if (w < 3 || p.sx < -40 || p.sx > VIEW_W + 40) continue;
      const hgt = w * 0.72;
      ctx.fillStyle = mixFog([232, 220, 198], pal.fog, clamp(dz / 10000, 0, 0.8));
      ctx.fillRect(p.sx - w / 2, p.sy - hgt, w, hgt);
      ctx.fillStyle = mixFog([148, 62, 48], pal.fog, clamp(dz / 10000, 0, 0.8));
      ctx.beginPath();
      ctx.moveTo(p.sx - w * 0.62, p.sy - hgt);
      ctx.lineTo(p.sx, p.sy - hgt - w * 0.44);
      ctx.lineTo(p.sx + w * 0.62, p.sy - hgt);
      ctx.closePath(); ctx.fill();
      if (w > 9) {
        ctx.fillStyle = '#ffd977';
        ctx.fillRect(p.sx - w * 0.26, p.sy - hgt * 0.62, w * 0.18, w * 0.22);
        ctx.fillRect(p.sx + w * 0.10, p.sy - hgt * 0.62, w * 0.18, w * 0.22);
      }
    }
    if (dz < 5200) {
      const p = project(cam, v.x, groundFt + 260, v.z);
      if (p.sx > 30 && p.sx < VIEW_W - 30 && p.sy > 90 && p.sy < VIEW_H - 160) {
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(20,26,40,0.55)';
        const label = v.name.toUpperCase();
        const w = ctx.measureText(label).width + 12;
        ctx.fillRect(p.sx - w / 2, p.sy - 9, w, 17);
        ctx.fillStyle = '#ffe9c4';
        ctx.fillText(label, p.sx, p.sy + 3);
      }
    }
  }
}

// Thermal columns: translucent rising spirals with birds riding the top.
export function drawThermals(ctx, cam, timeSec) {
  for (const t of THERMALS) {
    const dz = t.z - cam.z;
    if (dz < 300 || dz > 7600) continue;
    const base = project(cam, t.x, 120, t.z);
    const top = project(cam, t.x, 3900, t.z);
    const w = clamp(t.radiusM * 2 * base.scale, 4, 190);
    if (base.sx < -220 || base.sx > VIEW_W + 220) continue;
    const grad = ctx.createLinearGradient(0, top.sy, 0, base.sy);
    grad.addColorStop(0, 'rgba(255,214,140,0)');
    grad.addColorStop(0.7, 'rgba(255,196,110,0.16)');
    grad.addColorStop(1, 'rgba(255,170,90,0.30)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(base.sx, (base.sy + top.sy) / 2, w / 2, Math.abs(base.sy - top.sy) / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rising spiral dots make the invisible air legible.
    ctx.fillStyle = 'rgba(255,232,180,0.85)';
    for (let i = 0; i < 7; i++) {
      const phase = (timeSec * 0.14 + i / 7 + hashNoise(t.id, i)) % 1;
      const sy = base.sy + (top.sy - base.sy) * phase;
      const sx = base.sx + Math.sin(phase * 9 + t.id) * w * 0.30;
      const r = clamp(w * 0.035, 1, 4.5);
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
    }
    if (dz < 4200) drawThermalBirds(ctx, top.sx, top.sy + 26, w, timeSec, t.id);
  }
}

function drawThermalBirds(ctx, cx, cy, w, timeSec, seed) {
  ctx.strokeStyle = 'rgba(30,34,52,0.9)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const ang = timeSec * 0.7 + i * 1.26 + seed;
    const bx = cx + Math.cos(ang) * w * 0.42;
    const by = cy + Math.sin(ang) * w * 0.13;
    const flap = Math.sin(timeSec * 9 + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap);
    ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 9, by + flap);
    ctx.stroke();
  }
}

// Green chevrons climb the windward face: the road the wind built.
export function drawLiftChevrons(ctx, cam, timeSec) {
  for (let i = 0; i < 9; i++) {
    const z = cam.z + 900 + i * 780;
    const x = 330 + Math.sin(z / 900) * 60;
    const altFt = 1500 + ((timeSec * 260 + i * 340) % 1700);
    const p = project(cam, x, altFt, z);
    const s = clamp(105 * p.scale, 5, 33);
    if (p.sx < 0 || p.sx > VIEW_W) continue;
    ctx.strokeStyle = 'rgba(94,255,170,0.92)';
    ctx.lineWidth = clamp(s * 0.16, 2, 7);
    ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      const yy = p.sy + k * s * 0.52;
      ctx.beginPath();
      ctx.moveTo(p.sx - s * 0.62, yy);
      ctx.lineTo(p.sx, yy - s * 0.55);
      ctx.lineTo(p.sx + s * 0.62, yy);
      ctx.stroke();
    }
  }
  // Red rotor swirls tumble on the lee side, left of the crest.
  for (let i = 0; i < 5; i++) {
    const z = cam.z + 1300 + i * 1250;
    const p = project(cam, 30 + Math.sin(z / 700) * 50, 1950, z);
    const r = clamp(170 * p.scale, 8, 56);
    if (p.sx < -100 || p.sx > VIEW_W + 100) continue;
    ctx.strokeStyle = 'rgba(255,92,80,0.66)';
    ctx.lineWidth = clamp(r * 0.09, 2, 6);
    for (let k = 0; k < 3; k++) {
      const start = timeSec * 2.4 + k * 2.1 + i;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, r * (0.45 + k * 0.26), start, start + 3.6);
      ctx.stroke();
    }
    if (r > 26 && i === 1) { // one label; five would shout over the plane
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb3a8';
      ctx.fillText('ROTOR', p.sx, p.sy - r - 8);
    }
  }
}

// Ring gates glow on the lift line; the next one pulses with its distance.
export function drawRingGates(ctx, cam, state, timeSec) {
  for (let i = state.nextRing; i < Math.min(state.ringsTotal, state.nextRing + 3); i++) {
    const gate = ringGate(state.sortieIdx, i);
    const p = project(cam, gate.x, gate.altFt, gate.z);
    const r = clamp(gate.radiusM * 2.1 * p.scale, 7, 150);
    if (p.sx < -180 || p.sx > VIEW_W + 180 || p.sy < -120 || p.sy > VIEW_H) continue;
    const isNext = i === state.nextRing;
    const pulse = isNext ? 1 + Math.sin(timeSec * 5) * 0.05 : 1;
    ctx.strokeStyle = isNext ? '#ffe066' : 'rgba(255,224,102,0.55)';
    ctx.lineWidth = clamp(r * 0.10, 3, 11);
    ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r * pulse, r * 0.82 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(p.sx, p.sy, r * 0.86 * pulse, r * 0.70 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    if (isNext && r > 24) {
      const distNm = Math.max(0, (gate.z - state.z) / 1852).toFixed(1);
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(20,26,40,0.62)';
      const label = `RING ${i + 1}/${state.ringsTotal} · ${distNm} NM`;
      const w = ctx.measureText(label).width + 14;
      ctx.fillRect(p.sx - w / 2, p.sy - r - 30, w, 20);
      ctx.fillStyle = '#ffe9a8';
      ctx.fillText(label, p.sx, p.sy - r - 16);
    }
  }
}

// Cliff Strip 14: a plateau runway with threshold, numbers, PAPI and windsock.
export function drawStrip(ctx, cam, state, timeSec) {
  const dz = STRIP_Z - cam.z;
  if (dz < 260 || dz > 9800) return;
  const cx = 260, altFt = 1180;
  const nearL = project(cam, cx - 46, altFt, STRIP_Z - 620);
  const nearR = project(cam, cx + 46, altFt, STRIP_Z - 620);
  const farR = project(cam, cx + 46, altFt, STRIP_Z + 620);
  const farL = project(cam, cx - 46, altFt, STRIP_Z + 620);
  // Plateau shoulder under the strip.
  ctx.fillStyle = 'rgba(88,96,66,0.95)';
  ctx.beginPath();
  const shL = project(cam, cx - 210, altFt - 260, STRIP_Z - 700);
  const shR = project(cam, cx + 230, altFt - 260, STRIP_Z - 700);
  const shFR = project(cam, cx + 230, altFt - 120, STRIP_Z + 760);
  const shFL = project(cam, cx - 210, altFt - 120, STRIP_Z + 760);
  ctx.moveTo(shL.sx, shL.sy); ctx.lineTo(shR.sx, shR.sy);
  ctx.lineTo(shFR.sx, shFR.sy); ctx.lineTo(shFL.sx, shFL.sy);
  ctx.closePath(); ctx.fill();
  // Asphalt with edge lines and centreline dashes in perspective.
  ctx.fillStyle = '#33383f';
  ctx.beginPath();
  ctx.moveTo(nearL.sx, nearL.sy); ctx.lineTo(nearR.sx, nearR.sy);
  ctx.lineTo(farR.sx, farR.sy); ctx.lineTo(farL.sx, farL.sy);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#f4f1e6';
  ctx.lineWidth = clamp(90 * nearL.scale, 1.5, 5);
  ctx.beginPath(); ctx.moveTo(nearL.sx, nearL.sy); ctx.lineTo(farL.sx, farL.sy); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(nearR.sx, nearR.sy); ctx.lineTo(farR.sx, farR.sy); ctx.stroke();
  ctx.fillStyle = '#f4f1e6';
  for (let i = 0; i < 8; i++) {
    const z0 = STRIP_Z - 520 + i * 140;
    const a = project(cam, cx - 4, altFt, z0);
    const b = project(cam, cx + 4, altFt, z0);
    const c = project(cam, cx + 4, altFt, z0 + 70);
    const d = project(cam, cx - 4, altFt, z0 + 70);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.lineTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy);
    ctx.closePath(); ctx.fill();
  }
  // Threshold bars and the big 14.
  for (let i = -2; i <= 2; i++) {
    const a = project(cam, cx + i * 17 - 5, altFt, STRIP_Z - 600);
    const b = project(cam, cx + i * 17 + 5, altFt, STRIP_Z - 600);
    const c = project(cam, cx + i * 17 + 5, altFt, STRIP_Z - 470);
    const d = project(cam, cx + i * 17 - 5, altFt, STRIP_Z - 470);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy); ctx.lineTo(b.sx, b.sy); ctx.lineTo(c.sx, c.sy); ctx.lineTo(d.sx, d.sy);
    ctx.closePath(); ctx.fill();
  }
  const numP = project(cam, cx, altFt, STRIP_Z - 330);
  const numSize = clamp(340 * numP.scale, 8, 64);
  if (numSize > 14 && dz < 4200) {
    ctx.font = `900 ${numSize}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(244,241,230,0.92)';
    ctx.fillText('14', numP.sx, numP.sy);
  }
  // PAPI lights: two white, two red means on the glidepath.
  for (let i = 0; i < 4; i++) {
    const p = project(cam, cx - 78 - i * 15, altFt + 26, STRIP_Z - 560);
    const r = clamp(34 * p.scale, 2, 9);
    ctx.fillStyle = i < 2 ? '#ffffff' : '#ff5040';
    ctx.beginPath(); ctx.arc(p.sx, p.sy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < 2 ? 'rgba(255,255,255,0.30)' : 'rgba(255,80,64,0.34)';
    ctx.beginPath(); ctx.arc(p.sx, p.sy, r * 2.3, 0, Math.PI * 2); ctx.fill();
  }
  // Windsock streams toward the rotor: the wind made visible.
  const sockBase = project(cam, cx + 96, altFt, STRIP_Z - 520);
  const sockTop = project(cam, cx + 96, altFt + 190, STRIP_Z - 520);
  ctx.strokeStyle = '#e8e2d2';
  ctx.lineWidth = clamp(16 * sockBase.scale, 1.5, 4);
  ctx.beginPath(); ctx.moveTo(sockBase.sx, sockBase.sy); ctx.lineTo(sockTop.sx, sockTop.sy); ctx.stroke();
  const flap = Math.sin(timeSec * 7) * 4;
  ctx.fillStyle = '#ff7a3c';
  ctx.beginPath();
  ctx.moveTo(sockTop.sx, sockTop.sy);
  ctx.lineTo(sockTop.sx - clamp(190 * sockBase.scale, 8, 58), sockTop.sy + 5 + flap);
  ctx.lineTo(sockTop.sx, sockTop.sy + clamp(52 * sockBase.scale, 3, 15));
  ctx.closePath(); ctx.fill();
  if (dz < 5600) {
    const labelP = project(cam, cx, altFt + 420, STRIP_Z);
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(20,26,40,0.62)';
    const label = `CLIFF STRIP 14 · ${Math.max(0, (STRIP_Z - state.z) / 1852).toFixed(1)} NM`;
    const w = ctx.measureText(label).width + 14;
    ctx.fillRect(labelP.sx - w / 2, labelP.sy - 11, w, 21);
    ctx.fillStyle = '#c9ffd9';
    ctx.fillText(label, labelP.sx, labelP.sy + 4);
  }
}

// Boats on the fjord and the lighthouse that marks the turn for home.
export function drawBoatsAndLighthouse(ctx, cam, timeSec) {
  for (let i = 0; i < 6; i++) {
    const z = 1400 + i * 1750 + Math.sin(timeSec * 0.05 + i) * 60;
    const x = -520 + hashNoise(i, 83) * 260;
    const p = project(cam, x, 0, z);
    const w = clamp(150 * p.scale, 3, 52);
    if (p.sx < -60 || p.sx > VIEW_W + 60 || w < 5) continue;
    ctx.fillStyle = '#f0ead8';
    ctx.beginPath();
    ctx.moveTo(p.sx - w / 2, p.sy); ctx.lineTo(p.sx + w / 2, p.sy);
    ctx.lineTo(p.sx + w * 0.32, p.sy + w * 0.20); ctx.lineTo(p.sx - w * 0.32, p.sy + w * 0.20);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.sx - w * 0.9, p.sy + w * 0.24);
    ctx.lineTo(p.sx - w * 0.3, p.sy + w * 0.16);
    ctx.lineTo(p.sx + w * 0.3, p.sy + w * 0.16);
    ctx.lineTo(p.sx + w * 0.9, p.sy + w * 0.24);
    ctx.stroke();
    ctx.fillStyle = '#c84b3c';
    ctx.fillRect(p.sx - w * 0.10, p.sy - w * 0.30, w * 0.22, w * 0.30);
  }
  const lh = project(cam, -300, 0, 8600);
  const lhTop = project(cam, -300, 620, 8600);
  const w = clamp(90 * lh.scale, 3, 30);
  if (lh.sx > -40 && lh.sx < VIEW_W + 40 && w > 5) {
    for (let i = 0; i < 4; i++) {
      const y0 = lh.sy + (lhTop.sy - lh.sy) * (i / 4);
      const y1 = lh.sy + (lhTop.sy - lh.sy) * ((i + 1) / 4);
      ctx.fillStyle = i % 2 ? '#e8e2d2' : '#c84b3c';
      ctx.fillRect(lh.sx - w / 2 + i * w * 0.05, y1, w - i * w * 0.10, y0 - y1);
    }
    const beam = 0.35 + 0.30 * Math.sin(timeSec * 0.9);
    ctx.fillStyle = `rgba(255,240,180,${beam})`;
    ctx.beginPath();
    ctx.moveTo(lhTop.sx, lhTop.sy);
    ctx.lineTo(lhTop.sx + 260, lhTop.sy - 46);
    ctx.lineTo(lhTop.sx + 260, lhTop.sy + 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.arc(lhTop.sx, lhTop.sy, clamp(w * 0.34, 2, 9), 0, Math.PI * 2); ctx.fill();
  }
}
