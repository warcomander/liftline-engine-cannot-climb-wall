// LIFTLINE boards: the hangar refit wall, season log and landing debrief.
// Between sorties you spend mail pay on the 18 refit slots and read the
// 24-feat season log; after landing, the debrief grades the arrival and
// prices every ring, sack and minute of daylight you brought home.

import { REFITS, FEATS, SORTIES, WORLD } from './world-terrain.js';
import { formatClock } from './flight-model.js';

const INK = '#f4ecd8';
const DIM = '#c9bfa4';
const GOLD = '#ffd977';

function boardPanel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(16,22,36,0.90)';
  ctx.strokeStyle = 'rgba(244,236,216,0.30)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill(); ctx.stroke();
  if (title) {
    ctx.font = '900 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = GOLD;
    ctx.fillText(title, x + 16, y + 28);
  }
}

function line(ctx, str, x, y, size, color = INK, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

// Hangar: refit cards left, season log right, next sortie across the top.
export function drawHangarBoard(ctx, game) {
  const state = game.state;
  const sortie = SORTIES[state.sortieIdx % SORTIES.length];
  ctx.fillStyle = 'rgba(10,14,26,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  line(ctx, 'LIFTLINE HANGAR — CLIFF STRIP 14', 36, 52, 30, GOLD, 900);
  line(ctx, `BANK ${game.bank} · SEASON PAY ${game.seasonPay} · FEATS ${game.featsEarned.length}/24`,
    1244, 52, 16, INK, 900, 'right');
  boardPanel(ctx, 36, 72, 1208, 86,
    `NEXT: SORTIE ${state.sortieIdx + 1}/12 → ${sortie.to.toUpperCase()} · ${sortie.mailKg} KG MAIL · WIND ${sortie.windKt} KT · PAY ${sortie.pay} · DARK IN ${sortie.darkMin} MIN`);
  line(ctx, `“${sortie.note}.”  Your 40 hp engine cannot climb the Kestrel Wall — surf ridge lift, thread ${sortie.rings} rings, dodge the lee rotor, land before dark.`,
    52, 128, 16, INK, 700);
  line(ctx, 'ENTER launch · 1-6 buy refit tier · M mute', 52, 150, 14, DIM, 800);

  REFITS.forEach((refit, i) => {
    const x = 36 + (i % 3) * 282;
    const y = 176 + Math.floor(i / 3) * 168;
    const tier = game.refits[refit.id] || 0;
    boardPanel(ctx, x, y, 266, 152);
    line(ctx, `[${i + 1}] ${refit.name.toUpperCase()}`, x + 14, y + 30, 16, GOLD, 900);
    line(ctx, refit.effect, x + 14, y + 52, 13, DIM, 700);
    refit.tiers.forEach((tierName, t) => {
      const ty = y + 82 + t * 24;
      const owned = t < tier;
      ctx.strokeStyle = owned ? '#5effaa' : DIM;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 14, ty - 11, 14, 14);
      if (owned) {
        ctx.strokeStyle = '#5effaa';
        ctx.beginPath();
        ctx.moveTo(x + 16, ty - 4); ctx.lineTo(x + 20, ty); ctx.lineTo(x + 27, ty - 10);
        ctx.stroke();
      }
      line(ctx, tierName, x + 36, ty + 1, 14, owned ? INK : DIM, owned ? 800 : 700);
      line(ctx, owned ? 'FITTED' : `${180 + t * 160}`, x + 252, ty + 1, 12,
        owned ? '#5effaa' : '#ffb35c', 900, 'right');
    });
  });

  // Season log: every sortie, paid or still waiting on the wall.
  boardPanel(ctx, 902, 176, 342, 320, 'SEASON LOG — 12 SORTIES');
  SORTIES.forEach((s, i) => {
    const y = 176 + 56 + i * 22;
    const done = game.sortiesDone.includes(i);
    const current = i === state.sortieIdx;
    line(ctx, `${String(i + 1).padStart(2, '0')} ${s.to}`, 918, y, 13.5,
      current ? GOLD : done ? INK : DIM, current ? 900 : 700);
    line(ctx, done ? 'PAID' : current ? 'NEXT' : `${s.pay}`, 1228, y, 13,
      done ? '#5effaa' : current ? GOLD : DIM, 900, 'right');
  });

  boardPanel(ctx, 36, 524, 1208, 150, 'FEATS — 24 STAMPS ON THE HANGAR WALL');
  FEATS.forEach((feat, i) => {
    const x = 52 + (i % 6) * 198;
    const y = 524 + 58 + Math.floor(i / 6) * 26;
    const earned = game.featsEarned.includes(feat);
    line(ctx, `${earned ? '★' : '☆'} ${feat}`, x, y, 13, earned ? GOLD : DIM, earned ? 900 : 700);
  });
  line(ctx, '12 SORTIES · 48 RINGS · 18 VILLAGES · 26 THERMALS · 18 REFITS · 24 FEATS',
    640, 700, 14, GOLD, 900, 'center');
  void WORLD;
}

// Debrief: the landing grade, the money, and what the wall took.
export function drawDebriefBoard(ctx, game) {
  const state = game.state;
  const result = state.landed;
  ctx.fillStyle = 'rgba(10,14,26,0.58)';
  ctx.fillRect(0, 0, 1280, 720);
  boardPanel(ctx, 340, 110, 600, 470);
  if (state.crashed) {
    line(ctx, 'THE WALL WINS THIS ONE', 640, 180, 34, '#ff8a7a', 900, 'center');
    line(ctx, `Sortie ${state.sortieIdx + 1} to ${state.to} ends in the fjord.`, 640, 216, 17, INK, 700, 'center');
    line(ctx, 'The mail floats. The villages wait. The lift is still there tomorrow.', 640, 244, 15, DIM, 700, 'center');
  } else if (result) {
    line(ctx, `TOUCHDOWN — ${result.grade}`, 640, 180, 36,
      result.total >= 70 ? '#5effaa' : '#ffd977', 900, 'center');
    line(ctx, `Landing score ${result.total}/100 · Cliff Strip 14 · hull ${result.hullPct}% · dark in ${formatClock(result.darkLeftSec)}`,
      640, 216, 16, INK, 800, 'center');
    const rows = [
      ['Mail delivered', state.mailKg > 0 ? `${state.mailKg} kg` : 'dumped', result.mailPay],
      ['Rings threaded', `${state.ringsHit}/${state.ringsTotal}`, result.ringsPay],
      ['Combo bonus', `x${Math.max(1, state.combo)}`, state.score],
      ['Hull repairs', `${100 - result.hullPct}% damage`, -Math.round((100 - result.hullPct) * 4)],
    ];
    rows.forEach(([label, detail, amount], i) => {
      const y = 272 + i * 40;
      line(ctx, label, 400, y, 17, INK, 800);
      line(ctx, detail, 700, y, 15, DIM, 700);
      line(ctx, `${amount >= 0 ? '+' : ''}${amount}`, 880, y, 17,
        amount >= 0 ? '#5effaa' : '#ff8a7a', 900, 'right');
    });
    const total = result.mailPay + result.ringsPay + state.score
      - Math.round((100 - result.hullPct) * 4);
    ctx.strokeStyle = 'rgba(244,236,216,0.35)';
    ctx.beginPath(); ctx.moveTo(400, 436); ctx.lineTo(880, 436); ctx.stroke();
    line(ctx, 'SORTIE TOTAL', 400, 472, 19, GOLD, 900);
    line(ctx, `${total}`, 880, 472, 24, GOLD, 900, 'right');
    line(ctx, `Bank ${game.bank} · season pay ${game.seasonPay} · feats ${game.featsEarned.length}/24`,
      640, 512, 15, DIM, 800, 'center');
  }
  line(ctx, 'ENTER hangar · next sortie waits on the wind', 640, 552, 15, INK, 800, 'center');
}
