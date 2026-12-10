#!/usr/bin/env node
// AIN-675: one committed command. `npm run palette:scan` builds XDS, clones EnsuredUI at the pinned
// SHA (docs/palette-scan/PINNED_SHA), builds its Storybook against this checkout's XDS output is NOT
// done (EnsuredUI uses its own pinned @ensured/xds), then scans every pages-* story, light and dark.
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const sha = readFileSync('docs/palette-scan/PINNED_SHA', 'utf8').trim();
const work = mkdtempSync(join(tmpdir(), 'palette-scan-'));
const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
const ui = process.env.ENSUREDUI_URL ?? 'https://github.com/simeoncalixte/EnsuredUI.git';
run('git', ['clone', '--no-checkout', ui, join(work, 'ui')]);
run('git', ['checkout', sha], join(work, 'ui'));
run('npm', ['ci', '--no-audit', '--no-fund'], join(work, 'ui'));
run('npx', ['storybook', 'build', '-o', join(work, 'sb'), '--quiet'], join(work, 'ui'));
run('npm', ['run', 'build']);
run('node', [
  'scripts/palette-scan.mjs',
  '--storybook',
  join(work, 'sb'),
  '--index',
  '--axe',
  join(work, 'ui', 'node_modules', 'axe-core', 'axe.min.js'),
  '--out',
  'docs/palette-scan',
]);
