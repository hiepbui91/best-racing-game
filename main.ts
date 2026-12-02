// Sunset Grand Prix — make.fun entrypoint (program/v1, Node 22, stdlib only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from
// vendor/makefun-game.ts, exactly as the competition's rules require.
// The program runs twice and both runs must write the same bytes: every
// step below is deterministic (sorted directory order, no timestamps, and
// the dossier is rebuilt from the copied files, never from the repo).
import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

async function copySorted(src: string, dest: string): Promise<void> {
  await mkdir(dest, { recursive: true });
  const entries = (await readdir(src, { withFileTypes: true })).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  );
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) {
      await copySorted(from, to);
    } else if (entry.isFile()) {
      await cp(from, to);
    }
    // Symlinks and anything else are skipped: the gate only takes plain
    // files and directories.
  }
}

async function main(): Promise<void> {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await copySorted(join(repoRoot, "game"), join(outDir, "game"));
  await copySorted(join(repoRoot, "screenshots"), join(outDir, "screenshots"));
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  await writeFile(join(outDir, "dossier.json"), dossier);
}

await main();
