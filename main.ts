// EMBERHOLLOW — the make.fun entry program.
//
// What it does, in order:
//   1. copies the playable game (game/) and the review screenshots
//      (screenshots/) from this repository into the output directory,
//      byte for byte;
//   2. writes dossier.json there with buildDossier from the vendored
//      kit library (vendor/makefun-game.ts, included unchanged).
//
// The grader runs this with Node.js 22.18 or later, no network, the
// repository read-only, and MAKEFUN_OUTPUT_DIR pointing at a writable
// output directory (default /output). It must finish well inside the
// 10-second budget: it only copies small static files and hashes them.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

// The caps the bounty kit sets for this competition's dossier: the
// source text payload, four screenshots at most, and a game tree far
// below the file-count and byte ceilings.
const DOSSIER_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageIntoOutput(name: string): void {
  const from = join(repoRoot, name);
  if (existsSync(from)) {
    cpSync(from, join(outputDir, name), { recursive: true });
  }
}

mkdirSync(outputDir, { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
stageIntoOutput('game');
stageIntoOutput('screenshots');

// The dossier describes the staged files, so it is written last.
writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, DOSSIER_CAPS));
