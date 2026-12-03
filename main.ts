// main.ts — EMBERLINE GP hand-in program.
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json with the kit's buildDossier, so the
// gate can rebuild the same dossier from the same files and compare.
// Paths resolve from this script's own directory (or MAKEFUN_BOT_DIR),
// never from the caller's working directory; the output directory is
// MAKEFUN_OUTPUT_DIR outside the grader and /output inside it.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const repoDir = process.env.MAKEFUN_BOT_DIR ?? here;
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

function handIn(): void {
  for (const part of ["game", "screenshots"]) {
    const from = join(repoDir, part);
    if (!existsSync(from)) throw new Error(`main.ts: missing ${part}/ in ${repoDir}`);
    cpSync(from, join(outDir, part), { recursive: true });
  }
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163_840,
    screenshots: { max: 4, max_bytes: 262_144 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log(`main.ts: handed in game/ + screenshots/ + dossier.json (${dossier.length} bytes) to ${outDir}`);
}

handIn();
