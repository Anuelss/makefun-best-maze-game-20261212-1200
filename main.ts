// main.ts — hand-in program for The Sunken Cartographer (make.fun maze bounty).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier, so the
// dossier the judge reads is byte for byte the one the gate rebuilds.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

for (const part of ["game", "screenshots"]) {
  const from = join(repoDir, part);
  if (!existsSync(from)) throw new Error(`missing ${part}/ in repository`);
  mkdirSync(join(outDir, part), { recursive: true });
  cpSync(from, join(outDir, part), { recursive: true });
}

const dossier = buildDossier(repoDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log(`handed in game/, screenshots/ and dossier.json (${dossier.length} bytes) to ${outDir}`);
