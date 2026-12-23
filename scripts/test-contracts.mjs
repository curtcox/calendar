// Runs the pinned Fragment Kit contract suites against this app (server must be running).
import { execFileSync } from 'node:child_process';
const env = { ...process.env, FRAGMENT_KIT_CONTRACT_CONFIG: 'testing/contract.config.mjs',
  FRAGMENT_KIT_BASE_URL: process.env.FRAGMENT_KIT_BASE_URL ?? 'http://127.0.0.1:4173/',
  BROWSERS: process.env.BROWSERS ?? process.env.BROWSER ?? 'chromium,firefox,webkit' };
const args = ['node_modules/@playwright/test/cli.js', 'test', '--config', 'vendor/fragment-kit-v0.12.1/testing/playwright.config.js', ...process.argv.slice(2)];
// The offline suite's atomic-install case needs its own process (it loads a setup hook).
for (const filter of [['offline.spec.js', '--grep', 'atomic install'], ['--grep-invert', 'atomic install']]) execFileSync(process.execPath, [...args, ...filter], { stdio: 'inherit', env });
