// Logic tests: depth numbers are real, the inversion bites, calls are priced.
import {
  WORLD, SORTIES, VILLAGES, THERMALS, REFITS, FEATS,
  ridgeLiftFpm, rotorSinkFpm, thermalLiftFpm, terrainHeightFt,
} from '../game/src/world-terrain.js';
import {
  newSortieState, stepFlight, stillAirSinkFpm, engineClimbFpm,
  airMovementFpm, maybeOpenCall, resolveCall, gradeLanding, STRIP_Z,
} from '../game/src/flight-model.js';

let fails = 0;
const ok = (name, cond) => { console.log(cond ? 'PASS' : 'FAIL', name); if (!cond) fails++; };

ok('12 sorties', SORTIES.length === 12 && WORLD.sorties === 12);
ok('48 rings counted', SORTIES.reduce((a, s) => a + s.rings, 0) === 48);
ok('18 villages', VILLAGES.length === 18);
ok('26 thermals', THERMALS.length === 26);
ok('6 refit lines, 18 slots', REFITS.length === 6
  && REFITS.reduce((a, r) => a + r.tiers.length, 0) === 18);
ok('24 feats', FEATS.length === 24);
ok('wall rises east, water west',
  terrainHeightFt(900, 3000) > 2200 && terrainHeightFt(-700, 3000) <= 2);
ok('ridge lift strong on windward band', ridgeLiftFpm(330, 2000, 21) > 800);
ok('rotor sink strong on lee line', rotorSinkFpm(40, 1900, 21) < -900);
ok('thermal core lifts', thermalLiftFpm(THERMALS[3].x, THERMALS[3].z, 2000) > 300);

const heavy = newSortieState(6, {});
heavy.throttle = 1;
ok('full throttle cannot climb heavy', engineClimbFpm(heavy) < 120);
const light = newSortieState(0, { wing: 3, prop: 3 });
light.mailKg = 0; light.throttle = 1;
ok('light + refits climbs better', engineClimbFpm(light) > engineClimbFpm(heavy) + 180);
ok('heavy mail sinks faster',
  stillAirSinkFpm(heavy) > stillAirSinkFpm({ ...heavy, mailKg: 0 }) + 60);

let s = newSortieState(6, {});
s.x = 330; s.altFt = 2200;
for (let i = 0; i < 90; i++) s = stepFlight(s, { bank: 0, pitch: 0 }, 1 / 30);
ok('surfing the band gains or holds height', s.altFt > 2050 && s.liftFpm > 300);
ok('fuel burns and dark approaches', s.fuelPct < 64 && s.darkSec < SORTIES[6].darkMin * 60);

let r = newSortieState(6, {});
r.x = 40; r.altFt = 1900; r.varioFpm = -700;
const air = airMovementFpm(r);
ok('rotor air movement is sink', air.rotor < -600);
const call = maybeOpenCall(r, air);
ok('your call opens in rotor sink', !!call && call.options.length === 3);
ok('dump option priced pay 0', call.options[0].price.includes('PAY 0'));
const dumped = resolveCall(r, 0);
ok('dump clears mail and pay', r.mailKg === 0 && r.pay === 0 && !!dumped);

let h = newSortieState(6, {});
h.x = 40; h.altFt = 1900; h.varioFpm = -700;
maybeOpenCall(h, airMovementFpm(h));
resolveCall(h, 1);
ok('hug moves onto lift band, hull pays', h.x === 330 && h.hullPct < 92);

let d = newSortieState(6, {});
d.x = 40; d.altFt = 2400; d.varioFpm = -700; d.speedKt = 70;
maybeOpenCall(d, airMovementFpm(d));
resolveCall(d, 2);
ok('dive buys speed with height', d.speedKt > 90 && d.altFt < 2200);

const gentle = gradeLanding({ ...newSortieState(6, {}), speedKt: 54, varioFpm: -320, x: 260 });
ok('gentle centred landing grades greaser', gentle.grade === 'GREASER' && gentle.total >= 88);
const hard = gradeLanding({ ...newSortieState(6, {}), speedKt: 96, varioFpm: -1500, x: 40 });
ok('fast sinking landing grades badly', hard.total < 48);

let fly = newSortieState(0, { wing: 2, prop: 2 });
fly.x = 330; fly.altFt = 2600;
let steps = 0;
while (!fly.landed && !fly.crashed && steps < 20000) {
  const steer = fly.x < 300 ? 0.4 : fly.x > 380 ? -0.4 : 0;
  fly = stepFlight(fly, { bank: steer, pitch: fly.altFt < 1500 ? 0.3 : -0.1, throttleDelta: 0.2 }, 1 / 20);
  steps++;
  if (fly.call) resolveCall(fly, 1);
}
ok('a flown sortie reaches the strip', fly.z >= STRIP_Z - 1 || fly.landed !== null);

console.log(fails === 0 ? 'ALL LOGIC TESTS PASS' : `${fails} FAILURES`);
process.exit(fails ? 1 : 0);
