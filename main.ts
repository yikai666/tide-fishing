// main.ts — the make.fun entry point of this repository.
//
// The entry is a browser game: everything a desktop browser needs lives in the
// game/ folder beside this file as plain static files, and the 3 or 4 renders
// of it live in screenshots/. This program stages those two folders into an
// output root, asks the vendored make.fun library for the dossier summary of
// the staged trees, and writes it as `<root>/dossier.json` — the one document
// the judge reads.
//
// The grader's sandbox sets MAKEFUN_OUTPUT_DIR to its own output directory
// (defaulted to /output here). Outside the container, run locally from the
// repository root:
//
//   $env:MAKEFUN_OUTPUT_DIR = 'out'; node main.ts
//
// then inspect out/dossier.json and clean up with `Remove-Item -Recurse out`.
// Success prints an inventory line and exits 0; a refusal prints why on stderr
// and exits 1.
//
// The library at ./vendor/makefun-game.ts is the bounty's own file and is not
// part of this file's writing: this file only stages the entry and calls it.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, type DossierCaps } from './vendor/makefun-game.ts';

/** The output directory the grader uses inside its sandbox, when nothing overrides it. */
const SANDBOX_OUTPUT = '/output';
/** The folders of the entry, staged into the output root with their names kept. */
const ENTRY_FOLDERS = ['game', 'screenshots'] as const;

/** The directory this file lives in — the repository root when run in place. */
const repoDir = dirname(fileURLToPath(import.meta.url));

/** The output root for this run; a blank override falls back to the sandbox default. */
const outRoot = (() => {
  const override = process.env.MAKEFUN_OUTPUT_DIR;
  return typeof override === 'string' && override.trim() !== '' ? override : SANDBOX_OUTPUT;
})();

/**
 * The scoring gate's caps, as the bounty kit's reference/gate.json defines them.
 * Only text_max_bytes shapes the dossier's bytes; each other cap only refuses an
 * entry the scorer would refuse anyway: more than 4 screenshots or one over
 * 256 KiB, or a game/ past 993 entries, 48 MiB of files, or a path of 1000
 * bytes (game/ counts beside /output's own 1000-entry cap, its screenshots/
 * and dossier.json).
 */
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 160 * 1024, // 163840 bytes of source text in the dossier
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

/** Create the output root and copy each entry folder that exists beside this file into it. */
function stageEntry(): void {
  mkdirSync(outRoot, { recursive: true });
  for (const folder of ENTRY_FOLDERS) {
    const source = join(repoDir, folder);
    if (!existsSync(source)) {
      console.warn(`main.ts: ${folder}/ is not present beside main.ts; it stays out of ${outRoot}/`);
      continue;
    }
    cpSync(source, join(outRoot, folder), { recursive: true });
  }
}

/** The number of plain files under a directory tree (directories themselves are not counted). */
function countFilesUnder(root: string): number {
  let total = 0;
  const queue = [root];
  while (queue.length > 0) {
    const next: string[] = [];
    for (const dir of queue) {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) next.push(join(dir, entry.name));
        else if (entry.isFile()) total++;
      }
    }
    queue.splice(0, queue.length, ...next);
  }
  return total;
}

/** A one-line account of what this run staged, read back from the output root. */
function stagedSummary(dossierBytes: number): string {
  const gameFiles = countFilesUnder(join(outRoot, 'game'));
  const shots = readdirSync(join(outRoot, 'screenshots'))
    .filter((name) => !name.startsWith('.'))
    .length;
  const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;
  return `${plural(gameFiles, 'file')} under game/, ${plural(shots, 'screenshot')} under screenshots/, ` +
    `dossier.json ${dossierBytes} bytes at ${join(outRoot, 'dossier.json')}`;
}

/**
 * A quick sanity check of the caps before the library runs. buildDossier clamps
 * or refuses most of these itself; the point is to surface a misread gate.json
 * on a local run in our own words, before the refusal message arrives.
 */
function capNotes(caps: DossierCaps): string[] {
  const notes: string[] = [];
  const whole = (label: string, v: number | undefined, min: number): string | null =>
    v === undefined ? null : (!Number.isSafeInteger(v) || v < min)
      ? `${label} must be a whole number of at least ${min} (got ${String(v)})`
      : null;
  for (const [label, v, min] of [
    ['caps.text_max_bytes', caps.text_max_bytes, 1],
    ['caps.game_max_files', caps.game_max_files, 0],
    ['caps.game_max_bytes', caps.game_max_bytes, 0],
    ['caps.game_path_max_bytes', caps.game_path_max_bytes, 0],
  ] as const) {
    const note = whole(label, v, min);
    if (note !== null) notes.push(note);
  }
  const shots = caps.screenshots;
  if (shots !== undefined) {
    const maxNote = whole('caps.screenshots.max', shots.max, 1);
    if (maxNote !== null) notes.push(maxNote);
    else if (shots.max > DOSSIER_MAX_IMAGES) notes.push(`caps.screenshots.max ${shots.max} exceeds the library's own ${DOSSIER_MAX_IMAGES}-image ceiling`);
    const bytesNote = whole('caps.screenshots.max_bytes', shots.max_bytes, 1);
    if (bytesNote !== null) notes.push(bytesNote);
    else if (shots.max_bytes > DOSSIER_MAX_BYTES) notes.push(`caps.screenshots.max_bytes ${shots.max_bytes} exceeds the library's own ${DOSSIER_MAX_BYTES}-byte ceiling`);
  }
  return notes;
}

/** What main.ts prints to stderr when buildDossier refuses the staged entry. */
function refusalReport(err: DossierError): string {
  const lines = ['main.ts: no dossier.json was written — buildDossier refused the staged entry.'];
  lines.push(`  ${err.message}`);
  if (err.limit !== null) lines.push(`  The cap at fault: ${err.limit} (see reference/gate.json).`);
  lines.push('  Re-run locally with MAKEFUN_OUTPUT_DIR set to inspect the entry as the grader would.');
  return lines.join('\n');
}

function main(): void {
  stageEntry();
  for (const note of capNotes(GATE_CAPS)) console.warn(`main.ts: cap note: ${note}`);
  try {
    const dossier = buildDossier(outRoot, GATE_CAPS);
    writeFileSync(join(outRoot, 'dossier.json'), dossier);
    console.log(`main.ts: handed in — ${stagedSummary(dossier.length)}.`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(refusalReport(err));
    process.exitCode = 1;
  }
}

main();