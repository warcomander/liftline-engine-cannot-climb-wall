// LIFTLINE entry program (Node 22, standard library only).
// The game is this repository's game/ folder: static files a desktop browser
// loads offline (game/index.html plus its ES modules, no library, no network).
// This program hands it in: it copies game/ and screenshots/ beside this file
// into the output directory and writes dossier.json there with the vendored
// make.fun library, so the judge reads the same bytes a player would load.
// Your 40-horsepower engine cannot climb the Kestrel Wall: surf ridge lift,
// dodge the lee rotor, land mail on Cliff Strip 14 before dark.
// 12 sorties, 48 rings, 18 villages, 26 thermals, 18 refits, 24 feats.
// Altitude is earned from ridge lift and thermals, never bought with throttle.
// The first screenshot by name is the cover: sortie 7/12 in rotor sink, the
// YOUR CALL panel pricing dump / hug / dive beside the ring and the strip,
// seven lit round gauges and a circular minimap over the fjord.
// Play locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps for this competition: at most 4 screenshots of 256 KiB,
// game/ at most 993 entries and 48 MiB, paths at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('LIFTLINE (12 sorties, 48 rings, 18 villages, Cliff Strip 14): dossier written to', out);
} catch (err) {
  if (err instanceof DossierError) console.error('dossier refused:', err.message);
  throw err;
}
