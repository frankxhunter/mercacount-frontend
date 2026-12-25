import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Se requiere una versión numérica X.Y.Z');

const build = spawnSync(process.execPath, [
  'node_modules/@angular/cli/bin/ng.js', 'build',
  '--define', 'APP_VERSION=' + JSON.stringify(version), ...process.argv.slice(2),
], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);
writeFileSync('dist/mercacount/browser/version.json', JSON.stringify({ version }) + '\n');
