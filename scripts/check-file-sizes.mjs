// Rejects tracked or new files over a per-type limit. The pinned kit under vendor/
// is verified by hash against its release instead and is not size-limited here.
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const KiB = 1024, MiB = 1024 * KiB;
const LIMITS = [
  [/\.(?:m?js|cjs)$/i, 100 * KiB], [/\.css$/i, 50 * KiB], [/\.html?$/i, 100 * KiB], [/\.(?:md|txt)$/i, 64 * KiB],
  [/\.(?:json|webmanifest)$/i, 100 * KiB], [/\.ya?ml$/i, 20 * KiB], [/\.svg$/i, 100 * KiB], [/\.(?:png|jpe?g|webp)$/i, 250 * KiB],
  [/\.(?:mw|rem|ics|cal)$/i, 64 * KiB], [/\.wasm$/i, 2 * MiB],
];
const limit = file => LIMITS.find(([pattern]) => pattern.test(file))?.[1] ?? 100 * KiB;
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' }).split('\0').filter(file => file && !file.startsWith('vendor/'));
const failures = [];
for (const file of files) {
  const stat = await fs.stat(file).catch(() => null);
  if (stat && stat.size > limit(file)) failures.push(`${file}: ${stat.size} bytes exceeds ${limit(file)}`);
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; } else console.log(`File sizes OK (${files.length} files).`);
