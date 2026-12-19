// LIFTLINE world: the Kestrel Wall fjord, its villages, thermals and sorties.
// Your 40-horsepower engine cannot climb the wall. The wind does the climbing:
// surf the windward ridge lift, dodge the lee rotor, land the mail before dark.
// 12 sorties, 48 rings, 18 villages, 26 thermals, 18 refits, 24 feats.

export const WORLD = {
  name: 'Kestrel Wall',
  strip: 'Cliff Strip 14',
  engineHp: 40,
  sorties: 12,
  rings: 48,
  villages: 18,
  thermals: 26,
  refitSlots: 18,
  feats: 24,
};

// Deterministic hash noise so terrain, trees and villages never flicker.
export function hashNoise(a, b) {
  let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const n00 = hashNoise(xi, zi), n10 = hashNoise(xi + 1, zi);
  const n01 = hashNoise(xi, zi + 1), n11 = hashNoise(xi + 1, zi + 1);
  return n00 + (n10 - n00) * u + (n01 - n00) * v + (n00 - n10 - n01 + n11) * u * v;
}

// Terrain height in feet. x: lateral metres from course centre (-900..900),
// z: metres along the fjord. Water sits at 0 on the left, the Kestrel Wall
// rises on the right, a lower shoulder guards the left bank.
export function terrainHeightFt(x, z) {
  const wall = Math.max(0, (x - 120) / 780);
  const shoulder = Math.max(0, (-x - 780) / 300);
  let h = Math.pow(wall, 1.65) * 3400 + Math.pow(shoulder, 1.8) * 1900;
  h += smoothNoise(x / 260, z / 260) * 620 * Math.min(1, h / 900 + 0.12);
  h += smoothNoise(x / 74, z / 74) * 130 * Math.min(1, h / 500);
  const headland = Math.exp(-Math.pow((z - 5200) / 1500, 2)) * Math.max(0, (x + 80) / 700) * 900;
  h += headland;
  if (x < -240 && h < 90) h = -14; // fjord water, wide and glittering
  return h;
}

export function terrainKind(heightFt, slope) {
  if (heightFt <= 2) return 'water';
  if (heightFt < 46) return 'shore';
  if (heightFt > 2650) return 'snow';
  if (heightFt > 1750 || slope > 0.92) return 'rock';
  if (heightFt > 980) return 'pine-high';
  return 'pine';
}

// The lift band hugs the windward face of the wall (right of course).
// Returns vertical air movement in feet per minute at a point.
export function ridgeLiftFpm(x, altFt, windKt) {
  const bandCentre = 330;
  const band = Math.exp(-Math.pow((x - bandCentre) / 230, 2));
  const heightFade = Math.max(0, 1 - Math.max(0, altFt - 2600) / 2200);
  return band * heightFade * windKt * 46;
}

// Lee rotor: tumbling sink just left of the crest line, marked red.
export function rotorSinkFpm(x, altFt, windKt) {
  const lee = Math.exp(-Math.pow((x - 40) / 150, 2));
  const heightFade = Math.max(0, 1 - Math.abs(altFt - 1900) / 2100);
  return -lee * heightFade * windKt * 58;
}

export const VILLAGES = [
  'Tarnwick', 'Ostrovik', 'Brackenholme', 'Selka', 'Vardholm', 'Mirek Quay',
  'Haldorvik', 'Fenwick', 'Rookhaven', 'Alder Strand', 'Kittiwake', 'Brynmoor',
  'Sablevik', 'Ornholm', 'Tesswick', 'Gullmar', 'Vestby', 'Harrow Quay',
].map((name, i) => ({
  name,
  x: -430 + hashNoise(i, 7) * 260 + (i % 3) * 210,
  z: 700 + i * 640 + hashNoise(i, 13) * 320,
  houses: 5 + Math.floor(hashNoise(i, 21) * 9),
  mailKg: 90 + Math.floor(hashNoise(i, 31) * 240),
}));

// 26 thermals: sun-warmed columns over dark rock and village roofs.
export const THERMALS = Array.from({ length: WORLD.thermals }, (_, i) => ({
  id: i + 1,
  x: -260 + hashNoise(i, 41) * 720,
  z: 900 + i * 470 + hashNoise(i, 43) * 300,
  radiusM: 95 + hashNoise(i, 47) * 80,
  strengthFpm: 620 + Math.floor(hashNoise(i, 53) * 780),
}));

export function thermalLiftFpm(x, z, altFt) {
  let lift = 0;
  for (const t of THERMALS) {
    const d = Math.hypot(x - t.x, (z - t.z) * 0.55);
    if (d < t.radiusM * 2.1) {
      const core = Math.exp(-Math.pow(d / t.radiusM, 2));
      const topFade = Math.max(0, 1 - Math.max(0, altFt - 3900) / 1600);
      lift += core * topFade * t.strengthFpm;
    }
  }
  return lift;
}

// 12 sorties: each is a mail run along the wall before dark.
export const SORTIES = [
  { to: 'Tarnwick', mailKg: 420, windKt: 12, rings: 3, pay: 380, darkMin: 42, note: 'First light, gentle lift' },
  { to: 'Selka', mailKg: 510, windKt: 14, rings: 4, pay: 460, darkMin: 40, note: 'Rotor wakes at noon' },
  { to: 'Vardholm', mailKg: 560, windKt: 15, rings: 4, pay: 520, darkMin: 38, note: 'Heavy sacks, thin air' },
  { to: 'Mirek Quay', mailKg: 480, windKt: 17, rings: 4, pay: 560, darkMin: 37, note: 'Crosswind on Strip 14' },
  { to: 'Haldorvik', mailKg: 640, windKt: 16, rings: 4, pay: 640, darkMin: 36, note: 'Medicine for the lighthouse' },
  { to: 'Fenwick', mailKg: 590, windKt: 19, rings: 4, pay: 700, darkMin: 35, note: 'Gust front over the wall' },
  { to: 'Rookhaven', mailKg: 720, windKt: 21, rings: 4, pay: 820, darkMin: 34, note: 'Rotor street, mail or height' },
  { to: 'Kittiwake', mailKg: 660, windKt: 20, rings: 4, pay: 860, darkMin: 33, note: 'Birds mark every thermal' },
  { to: 'Brynmoor', mailKg: 780, windKt: 23, rings: 4, pay: 940, darkMin: 32, note: 'Storm light, hard sink' },
  { to: 'Sablevik', mailKg: 840, windKt: 24, rings: 4, pay: 1040, darkMin: 31, note: 'Full sacks, weak engine' },
  { to: 'Gullmar', mailKg: 900, windKt: 26, rings: 4, pay: 1180, darkMin: 30, note: 'Last ferry missed, fly it' },
  { to: 'Harrow Quay', mailKg: 980, windKt: 28, rings: 5, pay: 1500, darkMin: 29, note: 'The wall at full temper' },
];

// Ring gates thread the lift band: fly the green line, not the straight line.
export function ringGate(sortieIdx, ringIdx) {
  const seed = sortieIdx * 17 + ringIdx * 7;
  return {
    x: 150 + hashNoise(seed, 61) * 380,
    z: 1500 + ringIdx * 2100 + hashNoise(seed, 67) * 500,
    altFt: 1650 + hashNoise(seed, 71) * 1500,
    radiusM: 62,
  };
}

// 6 refit lines x 3 tiers = 18 refit slots between sorties.
export const REFITS = [
  { id: 'wing', name: 'Longer wing', tiers: ['+6 ft span', 'Winglets', 'Carbon spar'], effect: 'sink -12% a tier' },
  { id: 'prop', name: 'Climb prop', tiers: ['Fine pitch', 'Three blades', 'Constant speed'], effect: 'thrust +10% a tier' },
  { id: 'cooling', name: 'Cowl flaps', tiers: ['Vented cowl', 'Oil cooler', 'Ram scoops'], effect: 'heat -18% a tier' },
  { id: 'hull', name: 'Hull bracing', tiers: ['Sister frames', 'Rotor straps', 'Mail cage'], effect: 'rotor damage -25% a tier' },
  { id: 'vario', name: 'Variometer', tiers: ['Audio vario', 'Total-energy probe', 'Lift computer'], effect: 'lift readout +forecast' },
  { id: 'tanks', name: 'Light tanks', tiers: ['Fabric tanks', 'Slim tanks', 'Jettison valve'], effect: 'fuel weight -15% a tier' },
];

// 24 feats the season log stamps as you earn them.
export const FEATS = [
  'First surf', 'Rotor survivor', 'Ring x5 clean', 'Mail intact', 'Dawn launch',
  'Thermal to 4,000', 'Strip 14 greaser', 'Crosswind master', 'No-engine minute',
  'Bird escort', 'Heavy lifter', 'Dark arrival', 'Ridge runner', 'Sink dodger',
  'Full sacks home', 'Gust rider', 'Village hero', 'Energy miser',
  'Wall whisperer', 'Perfect circuit', 'Storm mail', 'Last light',
  'Season ace', 'Liftline legend',
];
