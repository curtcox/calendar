// Copies the public site into _site. The offline file list is the deployment
// allowlist, so tests, scripts and tooling never become public assets.
import fs from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(new URL('..', import.meta.url).pathname), output = path.join(root, '_site');
const { files, output: manifest = 'offline-assets.js' } = JSON.parse(await fs.readFile(path.join(root, 'offline.config.json'), 'utf8'));
await fs.rm(output, { recursive: true, force: true }); await fs.mkdir(output);
for (const file of [...files, manifest]) await fs.cp(path.join(root, file), path.join(output, file), { recursive: true });
await fs.writeFile(path.join(output, '.nojekyll'), '');
console.log(`Staged ${files.length + 1} entries in _site.`);
