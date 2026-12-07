// VOLLEY CROWN 2 — Entry point (Node 22, standard library only).
// Copies game/ and screenshots/ to MAKEFUN_OUTPUT_DIR (or /output) and builds dossier.json.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

export const ENTRY_TITLE = 'VOLLEY CROWN 2';
export const ENTRY_STADIUM = 'Solstice Bowl';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function summarizeTree(dir: string): { files: number; bytes: number } {
  let files = 0;
  let bytes = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    for (const entry of readdirSync(cur, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = join(cur, entry.name);
      const st = lstatSync(full);
      if (st.isDirectory()) stack.push(full);
      else if (st.isFile()) {
        files += 1;
        bytes += st.size;
      }
    }
  }
  return { files, bytes };
}

function copyDeterministic(): void {
  const gameSrc = join(rootDir, 'game');
  const shotsSrc = join(rootDir, 'screenshots');
  mkdirSync(outDir, { recursive: true });
  cpSync(gameSrc, join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(shotsSrc)) {
    cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });
  }
}

copyDeterministic();

try {
  const dossierText = buildDossier(outDir, caps);
  const dossierBytes = Buffer.byteLength(dossierText, 'utf8');
  if (dossierBytes > DOSSIER_MAX_BYTES) {
    throw new DossierError(`dossier.json exceeds hard limit (${dossierBytes} > ${DOSSIER_MAX_BYTES})`, 'text_max_bytes');
  }
  writeFileSync(join(outDir, 'dossier.json'), dossierText, 'utf8');
  const gameStats = summarizeTree(join(outDir, 'game'));
  if (gameStats.files > 993 || gameStats.bytes > 50331648) {
    console.error(`${ENTRY_TITLE}: warning — game/ near gate limits (${gameStats.files} files, ${gameStats.bytes} bytes)`);
  }
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const indexFile = join(outDir, 'game', 'index.html');
  const indexBytes = existsSync(indexFile) ? lstatSync(indexFile).size : 0;
  console.error(
    `${ENTRY_TITLE} (${ENTRY_STADIUM}): buildDossier refused [${err.message}] ` +
      `(caps: shots<=${DOSSIER_MAX_IMAGES}, path<=${GAME_PATH_MAX_BYTES}, index=${indexBytes}/${INDEX_HTML_MAX_BYTES})`,
  );
  process.exitCode = 1;
}
