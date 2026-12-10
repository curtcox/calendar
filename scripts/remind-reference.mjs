// Records what the real remind(1) shows for tests/fixtures/remind/*.rem in the
// March 2027 calendar grid (2027-03-01 to 2027-04-11): `remind -s2 -b2`.
// `--check` fails if the recorded *.expected.json differ. Needs remind 06.03.09.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const dir = path.resolve(new URL('../tests/fixtures/remind/', import.meta.url).pathname);
export const VERSION = '06.03.09', START = '2027-03-01', END = '2027-04-12';
const version = execFileSync('remind', ['--version'], { encoding: 'utf8' }).trim().split(/\s+/).pop();
if (version !== VERSION) { console.error(`remind ${VERSION} is required, found ${version}`); process.exit(1); }
const check = process.argv.includes('--check'), problems = [];
for (const file of (await fs.readdir(dir)).filter(name => name.endsWith('.rem')).sort()) {
  const output = execFileSync('remind', ['-s2', '-b2', path.join(dir, file), START.replaceAll('-', '/')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { PATH: process.env.PATH, TZ: 'UTC', LANG: 'C' } });
  const entries = output.split('\n').filter(Boolean).map(line => {
    const [date, special, tags, duration, time, ...body] = line.split(' ');
    return { date: date.replaceAll('/', '-'), special, tags, duration, time, body: body.join(' ').trim() };
  }).filter(entry => entry.date >= START && entry.date < END)
    .sort((a, b) => a.date.localeCompare(b.date) || a.body.localeCompare(b.body) || a.time.localeCompare(b.time));
  const text = JSON.stringify({ remind: VERSION, window: [START, END], entries }, null, 1) + '\n';
  const target = path.join(dir, file.replace(/\.rem$/, '.expected.json'));
  if (check) { if ((await fs.readFile(target, 'utf8').catch(() => '')) !== text) problems.push(`${path.basename(target)} differs from remind ${VERSION}`); }
  else await fs.writeFile(target, text);
}
if (problems.length) { console.error(problems.join('\n')); process.exitCode = 1; } else console.log(check ? `Remind reference results match remind ${VERSION}.` : `Recorded remind ${VERSION} results.`);
