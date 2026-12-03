// main.ts — Ember Coast GP entrypoint (Node 22, standard library only).
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json with buildDossier from vendor/makefun-game.ts, exactly as
// the competition requires. Deterministic: same inputs, same bytes.

import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, readGameTree } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Clear only the CONTENTS of the output directory, never the directory
// itself: the grader mounts /output as a root-owned directory and runs this
// program as user 65534, so removing /output fails with EACCES. /output
// starts empty in a fresh grade run, so this is a no-op there.
mkdirSync(outDir, { recursive: true });
for (const entry of readdirSync(outDir)) {
  rmSync(join(outDir, entry), { recursive: true, force: true });
}
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});

writeFileSync(join(outDir, 'dossier.json'), dossier);
const tree = readGameTree(join(outDir, 'game'), { game_max_files: 993, game_max_bytes: 48 * 1024 * 1024 });
console.log(`ember-coast-gp: dossier.json written (${dossier.length} bytes) to ${outDir}`);
console.log(`ember-coast-gp: game/ holds ${tree.count} entries, ${tree.totalBytes} bytes`);
