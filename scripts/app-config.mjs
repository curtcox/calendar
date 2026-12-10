// app-config.json is read by the kit's static checks; the browser imports the same
// values from src/app-config.js. `--check` fails when the two differ.
import fs from 'node:fs/promises';
const json = JSON.parse(await fs.readFile(new URL('../app-config.json', import.meta.url), 'utf8'));
const source = '// Generated from app-config.json by scripts/app-config.mjs; edit the JSON.\nexport const app = ' + JSON.stringify(json, null, 2) + ';\n';
const target = new URL('../src/app-config.js', import.meta.url);
if (process.argv.includes('--check')) { if (await fs.readFile(target, 'utf8') !== source) { console.error('src/app-config.js is stale. Run node scripts/app-config.mjs.'); process.exitCode = 1; } }
else await fs.writeFile(target, source);
