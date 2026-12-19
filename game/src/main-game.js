// LIFTLINE main: phases, input, scene composition and the season loop.
// Hangar refits → launch → surf the ridge lift → YOUR CALL when the rotor
// bites → thread rings → land Cliff Strip 14 before dark → debrief → hangar.
// Your engine cannot climb. The wind can. That is the whole game.

import { SORTIES, REFITS, FEATS } from './world-terrain.js';
import {
  newSortieState, stepFlight, resolveCall, clamp, STRIP_Z,
} from './flight-model.js';
import {
  VIEW_W, VIEW_H, PALETTES, makeCamera, drawSky, drawTerrain, drawVillages,
  drawThermals, drawLiftChevrons, drawRingGates, drawStrip,
  drawBoatsAndLighthouse,
} from './render-3d.js';
import { drawAircraft } from './aircraft-3d.js';
import {
  drawTopBar, drawChecklist, drawAircraftState, drawBanner, drawCallPanel,
  drawBigNumbers, drawGaugeStrip, drawMinimap, drawControlsHint,
} from './hud-crisis.js';
import { drawHangarBoard, drawDebriefBoard } from './screens-board.js';
import { createAudio } from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const audio = createAudio();
const keys = new Set();
let mouseBank = 0;
let mousePitch = 0;

const game = {
  phase: 'hangar', // hangar | fly | call | debrief
  sortieIdx: 6,
  refits: { wing: 1, vario: 1 },
  bank: 1240,
  seasonPay: 3860,
  sortiesDone: [0, 1, 2, 3, 4, 5],
  featsEarned: FEATS.slice(0, 9),
  state: null,
  palette: 'golden',
  banner: null,
  timeSec: 0,
  lastRingsHit: 0,
};
game.state = newSortieState(game.sortieIdx, game.refits);
window.__liftline = game;

function launchSortie() {
  game.state = newSortieState(game.sortieIdx, game.refits);
  game.state.score = 0;
  game.lastRingsHit = 0;
  game.phase = 'fly';
  game.banner = {
    title: 'YOUR ENGINE CANNOT CLIMB',
    subtitle: 'Surf the ridge lift — or sink in the rotor.',
    danger: true, until: game.timeSec + 4.2,
  };
  audio.start();
}

function finishSortie() {
  const s = game.state;
  if (s.landed && !s.crashed) {
    const total = s.landed.mailPay + s.landed.ringsPay + s.score
      - Math.round((100 - s.landed.hullPct) * 4);
    game.bank += total;
    game.seasonPay += Math.max(0, s.landed.mailPay);
    if (!game.sortiesDone.includes(game.sortieIdx)) game.sortiesDone.push(game.sortieIdx);
    earnFeat(s.landed.grade === 'GREASER' ? 'Strip 14 greaser' : 'Ridge runner');
    if (s.mailKg > 0) earnFeat('Mail intact');
    audio.touchdown();
  }
  game.phase = 'debrief';
}

function earnFeat(name) {
  if (FEATS.includes(name) && !game.featsEarned.includes(name)) {
    game.featsEarned.push(name);
  }
}

function buyRefit(index) {
  const refit = REFITS[index];
  if (!refit) return;
  const tier = game.refits[refit.id] || 0;
  if (tier >= 3) return;
  const cost = 180 + tier * 160;
  if (game.bank < cost) return;
  game.bank -= cost;
  game.refits[refit.id] = tier + 1;
  game.state.refits = game.refits;
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) {
    event.preventDefault();
  }
  audio.start();
  if (key === 'm') audio.toggleMute();
  if (game.phase === 'hangar') {
    if (key === 'enter') launchSortie();
    if (key >= '1' && key <= '6') buyRefit(Number(key) - 1);
  } else if (game.phase === 'call' && ['1', '2', '3'].includes(key)) {
    resolveCall(game.state, Number(key) - 1);
    game.phase = 'fly';
  } else if (game.phase === 'debrief' && key === 'enter') {
    game.sortieIdx = (game.sortieIdx + 1) % SORTIES.length;
    game.state = newSortieState(game.sortieIdx, game.refits);
    game.phase = 'hangar';
  } else if (game.phase === 'fly' && key === 'f') {
    game.state.flapsDown = !game.state.flapsDown;
  } else if (game.phase === 'fly' && key === 'r') {
    launchSortie();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouseBank = clamp(((event.clientX - rect.left) / rect.width - 0.5) * 2, -1, 1);
  mousePitch = clamp(((event.clientY - rect.top) / rect.height - 0.5) * 2, -1, 1);
});
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  game.state.throttle = clamp(game.state.throttle - Math.sign(event.deltaY) * 0.06, 0, 1);
}, { passive: false });
canvas.addEventListener('pointerdown', () => audio.start());

function readInput() {
  let bank = mouseBank * 0.55;
  let pitch = mousePitch * 0.4;
  if (keys.has('arrowleft') || keys.has('a')) bank = -1;
  if (keys.has('arrowright') || keys.has('d')) bank = 1;
  if (keys.has('arrowup') || keys.has('w')) pitch = -1; // push: dive for speed
  if (keys.has('arrowdown') || keys.has('s')) pitch = 1; // pull: trade speed for height
  let throttleDelta = 0;
  if (keys.has('shift')) throttleDelta += 0.55;
  if (keys.has('control')) throttleDelta -= 0.55;
  return { bank, pitch, throttleDelta, brake: keys.has(' ') };
}

function update(dt) {
  game.timeSec += dt;
  if (game.phase !== 'fly' && game.phase !== 'call') return;
  const input = game.phase === 'call'
    ? { bank: 0, pitch: 0, throttleDelta: 0 }
    : readInput();
  // Slow motion while YOUR CALL is open: the decision is the gameplay.
  stepFlight(game.state, input, game.phase === 'call' ? dt * 0.22 : dt);
  const s = game.state;
  if (s.ringsHit > game.lastRingsHit) {
    game.lastRingsHit = s.ringsHit;
    audio.ringChime(s.combo);
    earnFeat('Ring x5 clean');
    game.banner = {
      title: `RING CLEAN x${s.combo} · +${200 * Math.max(1, s.combo)}`,
      subtitle: 'On the lift line. The wall is carrying you.',
      danger: false, until: game.timeSec + 2.2,
    };
  }
  if (s.call && game.phase === 'fly') {
    game.phase = 'call';
    audio.callAlarm();
  }
  if (s.liftFpm > 700) earnFeat('First surf');
  if (s.altFt > 4000) earnFeat('Thermal to 4,000');
  if (s.landed || s.crashed) finishSortie();
  audio.update(s, game.timeSec);
}

function drawWorld() {
  const s = game.state;
  const pal = PALETTES[game.palette];
  const cam = makeCamera(s);
  drawSky(ctx, pal, game.timeSec);
  drawTerrain(ctx, cam, pal, game.timeSec);
  drawBoatsAndLighthouse(ctx, cam, game.timeSec);
  drawVillages(ctx, cam, pal);
  drawThermals(ctx, cam, game.timeSec);
  drawLiftChevrons(ctx, cam, game.timeSec);
  drawStrip(ctx, cam, s, game.timeSec);
  drawRingGates(ctx, cam, s, game.timeSec);
  drawAircraft(ctx, s, game.timeSec);
}

function drawHud() {
  const s = game.state;
  drawTopBar(ctx, s);
  drawChecklist(ctx, s);
  drawAircraftState(ctx, s);
  if (game.banner && game.timeSec < game.banner.until) {
    drawBanner(ctx, game.banner.title, game.banner.subtitle, game.banner.danger);
  } else if (s.call) {
    drawBanner(ctx, 'YOUR ENGINE CANNOT CLIMB',
      `Rotor sink ${Math.round(Math.min(0, s.liftFpm))} fpm — dump, hug, or dive.`, true);
  } else if (s.liftFpm > 520) {
    drawBanner(ctx, `SURFING LIFT +${Math.round(s.liftFpm)} FPM`,
      'Throttle back. The wall is doing the climbing.', false);
  }
  drawCallPanel(ctx, s);
  drawBigNumbers(ctx, s);
  drawMinimap(ctx, s);
  drawControlsHint(ctx);
  drawGaugeStrip(ctx, s);
}

function draw() {
  drawWorld();
  if (game.phase === 'hangar') {
    drawHangarBoard(ctx, game);
  } else if (game.phase === 'debrief') {
    drawHud();
    drawDebriefBoard(ctx, game);
  } else {
    drawHud();
  }
}

let lastStamp = performance.now();
function frame(stamp) {
  const dt = clamp((stamp - lastStamp) / 1000, 0, 0.05);
  lastStamp = stamp;
  if (!game.frozen) update(dt);
  draw();
  requestAnimationFrame(frame);
}

// Screenshot scenes: real game states posed for the maker's screenshots.
// ?shot=cover|approach|hangar|dawn — the same code a player flies.
function poseScene(name) {
  game.frozen = true;
  game.timeSec = 14.5;
  if (name === 'cover') {
    game.sortieIdx = 6;
    game.state = newSortieState(6, game.refits);
    Object.assign(game.state, {
      x: 150, z: 5150, altFt: 3140, speedKt: 74, headingDeg: 14,
      bankDeg: 12, pitchDeg: -3, throttle: 0.94, fuelPct: 41, heatPct: 84,
      hullPct: 88, flapPct: 91, propPct: 94, mailKg: 720, darkSec: 238,
      ringsHit: 2, nextRing: 2, combo: 2, score: 1850,
      liftFpm: -640, varioFpm: -512, energyFt: 3140 + 74 * 74 * 0.55,
      call: {
        title: 'ROTOR AHEAD — SINKING 512 FPM',
        options: [
          { key: '1', label: 'DUMP 720 KG MAIL', price: 'PAY 0 · CLIMB +302 FPM' },
          { key: '2', label: 'HUG THE RIDGE LIFT', price: 'PAY 820 · HULL RISK -9%' },
          { key: '3', label: 'DIVE THROUGH THE ROTOR', price: 'PAY +180 · SPEED, NO HEIGHT' },
        ],
      },
    });
    game.phase = 'call';
    game.palette = 'golden';
  } else if (name === 'approach') {
    game.sortieIdx = 6;
    game.state = newSortieState(6, game.refits);
    Object.assign(game.state, {
      x: 112, z: STRIP_Z - 1480, altFt: 1580, speedKt: 57, headingDeg: 14,
      bankDeg: -6, pitchDeg: -5, throttle: 0.34, fuelPct: 33, heatPct: 52,
      hullPct: 84, flapPct: 88, propPct: 92, mailKg: 720, darkSec: 168,
      ringsHit: 4, nextRing: 4, combo: 4, score: 2640, flapsDown: true,
      liftFpm: 310, varioFpm: -420, energyFt: 1760 + 57 * 57 * 0.55,
    });
    game.phase = 'fly';
    game.palette = 'golden';
    game.banner = {
      title: 'FINAL — CLIFF STRIP 14',
      subtitle: 'Two white, two red. 57 kt, mail aboard, dark in 2:48.',
      danger: false, until: 9999,
    };
  } else if (name === 'hangar') {
    game.phase = 'hangar';
    game.palette = 'dawn';
    game.state = newSortieState(6, game.refits);
    Object.assign(game.state, { x: 260, z: STRIP_Z - 900, altFt: 1500, bankDeg: 0 });
  } else if (name === 'dawn') {
    game.sortieIdx = 0;
    game.state = newSortieState(0, game.refits);
    Object.assign(game.state, {
      x: 330, z: 3300, altFt: 3560, speedKt: 66, headingDeg: 14,
      bankDeg: 15, pitchDeg: 2, throttle: 0.22, fuelPct: 78, heatPct: 34,
      hullPct: 97, flapPct: 100, propPct: 99, mailKg: 420, darkSec: 2210,
      ringsHit: 1, nextRing: 1, combo: 1, score: 620,
      liftFpm: 1240, varioFpm: 1085, energyFt: 3560 + 66 * 66 * 0.55,
    });
    game.phase = 'fly';
    game.palette = 'dawn';
    game.banner = {
      title: 'THERMAL +1,240 FPM — CLIMB FREE',
      subtitle: 'Engine idle. Birds mark the column, the wall does the work.',
      danger: false, until: 9999,
    };
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) poseScene(shot);
requestAnimationFrame(frame);
