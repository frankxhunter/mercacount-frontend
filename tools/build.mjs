import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' }).stdout?.trim();
const revision = process.env.VERCEL_GIT_COMMIT_SHA || git('rev-parse', 'HEAD');
const dirty = !process.env.VERCEL_GIT_COMMIT_SHA && git('status', '--porcelain', '--untracked-files=no');
const version = /^[a-f0-9]{40}$/i.test(revision) && !dirty ? revision.slice(0, 7) : 'local';

const build = spawnSync(process.execPath, [
  'node_modules/@angular/cli/bin/ng.js', 'build',
  '--define', 'APP_VERSION=' + JSON.stringify(version), ...process.argv.slice(2),
], { stdio: 'inherit' });
if (build.status !== 0) process.exit(build.status ?? 1);
writeFileSync('dist/mercacount/browser/version.json', JSON.stringify({ version }) + '\n');
