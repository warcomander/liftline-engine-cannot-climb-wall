// LIFTLINE flight model: energy flying with an engine too weak to climb.
// Throttle buys minutes, not altitude. Altitude comes from ridge lift and
// thermals; speed comes from trading height back. Every sortie is the same
// bargain: surf the green line, dodge the red rotor, land before dark.

import { ridgeLiftFpm, rotorSinkFpm, thermalLiftFpm, ringGate, SORTIES } from './world-terrain.js';

export const STALL_KT = 38;
export const VNE_KT = 132;
export const STRIP_Z = 11800; // Cliff Strip 14 sits at the end of the course

export function newSortieState(sortieIdx, refits = {}) {
  const s = SORTIES[sortieIdx % SORTIES.length];
  return {
    sortieIdx,
    to: s.to,
    mailKg: s.mailKg,
    mailStartKg: s.mailKg,
    windKt: s.windKt,
    pay: s.pay,
    darkSec: s.darkMin * 60,
    x: 240, z: 0, altFt: 1450, speedKt: 72, headingDeg: 14,
    bankDeg: 0, pitchDeg: 0, throttle: 0.62,
    fuelPct: 64, heatPct: 38, hullPct: 92, flapPct: 100, propPct: 96,
    varioFpm: 0, liftFpm: 0, sinkFpm: 0, energyFt: 0,
    flapsDown: false, gearDown: true,
    ringsHit: 0, ringsTotal: s.rings, nextRing: 0, combo: 0,
    score: 0, call: null, callCooldown: 0, landed: null, crashed: false,
    refits,
    featsEarned: [],
  };
}

// Still-air sink of the airframe: heavy mail and slow flight sink faster,
// the long wing refit buys it back. This is the number the engine must beat.
export function stillAirSinkFpm(state) {
  const weight = 1 + (state.mailKg / 900) * 0.55;
  const speedPolar = 240 + Math.pow(Math.max(0, state.speedKt - 58) / 9, 2) * 26
    + Math.pow(Math.max(0, 52 - state.speedKt) / 4, 2) * 34;
  const flapDrag = state.flapsDown ? 1.22 : 1;
  const wingTier = state.refits.wing || 0;
  return speedPolar * weight * flapDrag * Math.pow(0.88, wingTier);
}

// What the 40 hp engine can actually do: at full throttle, light, it just
// holds height. Heavy or hot, it cannot. That gap is the whole game.
export function engineClimbFpm(state) {
  const propTier = state.refits.prop || 0;
  const heatFade = state.heatPct > 82 ? Math.max(0.35, 1 - (state.heatPct - 82) / 26) : 1;
  const gross = 370 * Math.pow(1.10, propTier) * heatFade;
  return gross * state.throttle - stillAirSinkFpm(state) * 0.62;
}

export function airMovementFpm(state) {
  const ridge = ridgeLiftFpm(state.x, state.altFt, state.windKt);
  const rotor = rotorSinkFpm(state.x, state.altFt, state.windKt);
  const thermal = thermalLiftFpm(state.x, state.z, state.altFt);
  return { ridge, rotor, thermal, total: ridge + rotor + thermal };
}

// One physics step. input: {bank, pitch, throttleDelta, flaps, brake}
export function stepFlight(state, input, dt) {
  if (state.landed || state.crashed) return state;
  const bankTarget = (input.bank || 0) * 42;
  state.bankDeg += (bankTarget - state.bankDeg) * Math.min(1, dt * 3.2);
  const pitchTarget = (input.pitch || 0) * 14;
  state.pitchDeg += (pitchTarget - state.pitchDeg) * Math.min(1, dt * 2.6);
  state.throttle = clamp(state.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  if (input.flaps) state.flapsDown = !state.flapsDown;

  // Turn: bank swings the course across the lift band and the rotor.
  state.headingDeg = wrapDeg(state.headingDeg + state.bankDeg * dt * 0.55);
  const lateralRate = Math.sin(state.bankDeg * Math.PI / 180) * state.speedKt * 0.51;
  state.x = clamp(state.x + lateralRate * dt * 2.1, -760, 760);
  state.z += state.speedKt * 0.514 * dt * 3.4; // course metres, arcade-scaled

  // Energy: pitching up spends speed, diving buys it back.
  const air = airMovementFpm(state);
  const sink = stillAirSinkFpm(state);
  const engine = engineClimbFpm(state);
  const pitchClimb = Math.sin(state.pitchDeg * Math.PI / 180) * state.speedKt * 52;
  state.liftFpm = air.total;
  state.sinkFpm = sink;
  state.varioFpm = air.total + engine + pitchClimb - sink * 0.38;
  state.altFt += state.varioFpm / 60 * dt;
  const speedTrade = -Math.sin(state.pitchDeg * Math.PI / 180) * 26
    + (state.throttle - 0.45) * 7 - (input.brake ? 16 : 0)
    - Math.abs(state.bankDeg) * 0.045;
  state.speedKt = clamp(state.speedKt + speedTrade * dt, 26, VNE_KT + 18);
  state.energyFt = state.altFt + Math.pow(state.speedKt, 2) * 0.55;

  // Engine heat and fuel: full throttle is a loan you repay in the lift.
  const coolTier = state.refits.cooling || 0;
  state.heatPct = clamp(state.heatPct
    + (state.throttle > 0.8 ? (state.throttle - 0.8) * 46 : -7)
    * Math.pow(0.82, coolTier) * dt, 12, 108);
  const tankTier = state.refits.tanks || 0;
  state.fuelPct = clamp(state.fuelPct
    - state.throttle * dt * 0.16 * Math.pow(0.85, tankTier), 0, 100);
  if (state.fuelPct <= 0) state.throttle = 0;

  // Rotor battering: hull and flaps pay for the red line.
  if (air.rotor < -420) {
    const braceTier = state.refits.hull || 0;
    const dmg = (-air.rotor - 420) / 900 * Math.pow(0.75, braceTier) * dt;
    state.hullPct = clamp(state.hullPct - dmg * 3.2, 0, 100);
    state.flapPct = clamp(state.flapPct - dmg * 2.1, 0, 100);
  }

  // Rings: thread the gate near its altitude for combo pay.
  if (state.nextRing < state.ringsTotal) {
    const gate = ringGate(state.sortieIdx, state.nextRing);
    if (state.z >= gate.z) {
      const centred = Math.abs(state.x - gate.x) < gate.radiusM * 2.4
        && Math.abs(state.altFt - gate.altFt) < 560;
      if (centred) {
        state.ringsHit += 1;
        state.combo += 1;
        state.score += 200 * Math.max(1, state.combo);
      } else {
        state.combo = 0;
      }
      state.nextRing += 1;
    }
  }

  state.darkSec -= dt;
  state.callCooldown = Math.max(0, state.callCooldown - dt);
  maybeOpenCall(state, air);

  // Ground truth: the fjord and the wall do not negotiate.
  if (state.altFt < 90 && state.z < STRIP_Z - 500) state.crashed = true;
  if (state.hullPct <= 0) state.crashed = true;
  if (state.z >= STRIP_Z) state.landed = gradeLanding(state);
  return state;
}

// YOUR CALL: the priced decision when the rotor, the mail and the dark agree.
export function maybeOpenCall(state, air) {
  if (state.call || state.callCooldown > 0 || state.z > STRIP_Z - 2600) return null;
  const rotorAhead = air.rotor < -300 || (state.x < 150 && state.windKt >= 19);
  const sinking = state.varioFpm < -260;
  if (rotorAhead && sinking && state.mailKg > 0) {
    state.call = {
      title: 'ROTOR AHEAD — SINKING ' + Math.round(-state.varioFpm) + ' FPM',
      options: [
        { key: '1', label: 'DUMP ' + state.mailKg + ' KG MAIL', price: 'PAY 0 · CLIMB +' + Math.round(state.mailKg * 0.42) + ' FPM' },
        { key: '2', label: 'HUG THE RIDGE LIFT', price: 'PAY ' + state.pay + ' · HULL RISK -9%' },
        { key: '3', label: 'DIVE THROUGH THE ROTOR', price: 'PAY +' + Math.round(state.pay * 0.22) + ' · SPEED, NO HEIGHT' },
      ],
    };
    return state.call;
  }
  return null;
}

export function resolveCall(state, choice) {
  if (!state.call) return null;
  const picked = state.call.options[choice];
  if (choice === 0) {
    state.mailKg = 0;
    state.pay = 0;
    state.altFt += 160;
  } else if (choice === 1) {
    state.x = 330; // onto the lift band, close enough to feel the wall
    state.hullPct = clamp(state.hullPct - 9 * Math.pow(0.75, state.refits.hull || 0), 0, 100);
    state.score += 150;
  } else if (choice === 2) {
    state.speedKt = clamp(state.speedKt + 26, 0, VNE_KT);
    state.altFt -= 320;
    state.score += Math.round(state.pay * 0.22);
  }
  state.call = null;
  state.callCooldown = 26;
  return picked;
}

export function gradeLanding(state) {
  const speedScore = Math.max(0, 100 - Math.abs(state.speedKt - 54) * 2.4);
  const sinkScore = Math.max(0, 100 - Math.abs(Math.min(0, state.varioFpm)) / 9);
  const centreScore = Math.max(0, 100 - Math.abs(state.x - 260) / 4.2);
  const total = Math.round(speedScore * 0.4 + sinkScore * 0.35 + centreScore * 0.25);
  const grade = total >= 88 ? 'GREASER' : total >= 70 ? 'FIRM' : total >= 48 ? 'HARD' : 'WRECKED GEAR';
  const mailPay = state.mailKg > 0 ? state.pay : 0;
  return {
    grade, total, mailPay,
    ringsPay: state.ringsHit * 120,
    hullPct: Math.round(state.hullPct),
    darkLeftSec: Math.max(0, Math.round(state.darkSec)),
  };
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function wrapDeg(d) { return ((d % 360) + 360) % 360; }

export function formatClock(sec) {
  const s = Math.max(0, Math.round(sec));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
