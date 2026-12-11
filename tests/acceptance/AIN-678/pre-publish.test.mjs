// AIN-678 acceptance (Test Agent): pre-publish checks for the XDS prerelease carrying the
// Pine Reserve palette (AIN-677, with AIN-724 and AIN-725).
//
// Run at the release `ref` (the merged version-bump commit on the sprint branch), BEFORE publishing:
//   git fetch --depth=200 origin sprint/38-s03 && git checkout <ref> && npm ci
//   node --test --test-concurrency=1 tests/acceptance/AIN-678/pre-publish.test.mjs
// Then (Architect 13398): npm test (includes test/palette.test.mjs), npm run typecheck:stories,
// npm run build-storybook, and the Packages workflow green at `ref`.
//
// The version is read from package.json at `ref` because PM sets it at approval: the Architect
// design says 0.9.0-rc.5 (or 0.9.0-rc.4 combined with AIN-643), while #94 currently bumps to
// 0.10.0-rc.0. Whatever PM picks must be an unpublished prerelease newer than every published one.
//
// Sources: ticket "Checks before approval" + combine rule; BA 13126 additions 1-3;
// Architect 13398 (release notes flag the visual change, list deprecated aliases and resolved
// roles, point to docs/palette.md; docs table consistent with paletteRoles.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import {
  compareRc,
  readJson,
  readText,
  registry,
  releaseNotesSection,
  repo,
  repoPath,
} from './release-helpers.mjs';

const VERSION = readJson('package.json').version;
// 0.9.0-rc.3 is the last release published without the palette (registry, 2026-12-11).
const LAST_PRE_PALETTE = '0.9.0-rc.3';
const assertPaletteVersion = () =>
  assert.ok(
    /^\d+\.\d+\.\d+-rc\.\d+$/.test(VERSION) && compareRc(VERSION, LAST_PRE_PALETTE) > 0,
    `package.json version ${VERSION} is not a palette prerelease (must be an rc newer than ${LAST_PRE_PALETTE}); run at the bumped release ref`,
  );
const AIN_643_COMBINED = '0.9.0-rc.4';

/** Parses `legacyRoleMap` from src/paletteRoles.ts (alias -> new role). */
const legacyRoleMap = () => {
  const source = readText('src/paletteRoles.ts');
  const block = /export const legacyRoleMap\s*=\s*\{([\s\S]*?)\n\}/.exec(source);
  assert.ok(block, 'src/paletteRoles.ts does not export legacyRoleMap');
  const map = Object.fromEntries(
    [...block[1].matchAll(/^\s*(\w+):\s*'(\w+)'/gm)].map((m) => [m[1], m[2]]),
  );
  assert.ok(Object.keys(map).length > 0, 'legacyRoleMap is empty');
  return map;
};
const deprecatedAliases = () =>
  Object.entries(legacyRoleMap()).filter(([alias, role]) => alias !== role);

test('Check 1: package.json and package-lock.json agree on an rc prerelease version', () => {
  assertPaletteVersion();
  const lock = readJson('package-lock.json');
  assert.equal(lock.version, VERSION, 'package-lock.json top-level version must match');
  assert.equal(lock.packages[''].version, VERSION, 'package-lock.json packages[""] must match');
});

test('Check 3: the version is not already published and is newer than every published version', () => {
  const { versions } = registry();
  assert.ok(!versions.includes(VERSION), `${VERSION} is already on the registry; never republish`);
  for (const v of versions.filter((x) => /^\d+\.\d+\.\d+(-rc\.\d+)?$/.test(x))) {
    assert.ok(compareRc(VERSION, v) > 0, `${VERSION} must be newer than published ${v}`);
  }
});

test('Scope: ref carries the Pine Reserve roles and the deprecated alias map (AIN-677)', () => {
  const roles = readText('src/paletteRoles.ts');
  assert.match(roles, /export const pineReserve\b/, 'pineReserve roles are not exported');
  assert.match(
    readText('src/palette.ts'),
    /export \{[^}]*pineReserve[^}]*\} from '\.\/paletteRoles\.js'/,
  );
  assert.ok(deprecatedAliases().length > 0, 'no deprecated aliases in legacyRoleMap');
});

test('Check 2 / BA 1: the contrast gate test/palette.test.mjs exists, is not skipped, and keeps the AIN-724 text-role guard', () => {
  const gate = readText('test/palette.test.mjs');
  assert.doesNotMatch(
    gate,
    /\btest\.(skip|todo|only)\b|\{\s*(skip|todo|only)\s*:/,
    'contrast gate is skipped',
  );
  assert.match(
    gate,
    /legacy roles used as text colou?r resolve to readable roles/i,
    'AIN-724 text-role guard missing',
  );
  assert.match(gate, /4\.5:1/, 'contrast gate has no 4.5:1 text assertion');
  assert.match(
    readJson('package.json').scripts.test,
    /test\/\*\.test\.mjs/,
    '`npm test` must run test/*.test.mjs',
  );
});

test('Check 2 / BA 1: a pull-request CI workflow runs the contrast gate (npm test), so "CI green at ref" includes it', () => {
  const dir = new URL('.github/workflows/', repo);
  const workflows = readdirSync(dir).filter((f) => /\.ya?ml$/.test(f));
  const runsGate = workflows.filter((f) => {
    const text = readFileSync(new URL(f, dir), 'utf8');
    const onPr = /\bpull_request\b/.test(text);
    const runs =
      /run:\s*npm (run )?test\b|run:\s*npm run test:palette\b|node --test[^\n]*test\/(\*|palette)/.test(
        text,
      );
    return onPr && runs;
  });
  assert.ok(
    runsGate.length > 0,
    `no workflow in .github/workflows (${workflows.join(', ')}) runs npm test / test/palette.test.mjs on pull_request`,
  );
});

test('Architect 13398 / AIN-724: docs/palette.md mapping table agrees with legacyRoleMap', () => {
  // Same rule as tests/acceptance/AIN-724: a row matches the code, or the legacy role is marked
  // "removed" in the new set (the code keeps it resolving), or a Deviations paragraph names it.
  // errorSoft is always strict (AIN-724 Architect 13396).
  const docs = readText('docs/palette.md');
  const rows = Object.fromEntries(
    [...docs.matchAll(/^\|\s*`?(\w+)`?\s*\|\s*`?(\w+)`?\s*\|/gm)].map((m) => [m[1], m[2]]),
  );
  const deviations = docs
    .split(/\n\s*\n/)
    .filter((p) => /Deviations?/i.test(p))
    .join('\n');
  const explained = (alias) =>
    alias !== 'errorSoft' &&
    (rows[alias] === 'removed' || new RegExp(`\`${alias}\``).test(deviations));
  const wrong = deprecatedAliases()
    .filter(([alias, role]) => rows[alias] !== role && !(alias in rows && explained(alias)))
    .map(([alias, role]) => `${alias}: code ${role}, docs ${rows[alias] ?? '(missing)'}`);
  assert.deepEqual(
    wrong,
    [],
    `docs/palette.md disagrees with src/paletteRoles.ts: ${wrong.join('; ')}`,
  );
});

test('BA 2 / Architect: release notes flag the visual change, no API change, and point to docs/palette.md', () => {
  const section = releaseNotesSection(VERSION);
  assert.match(section, /\bAIN-677\b/, 'release notes must name AIN-677');
  assert.match(section, /Pine Reserve/, 'release notes must name the Pine Reserve palette');
  assert.match(section, /visual change/i, 'release notes must flag the visual change');
  assert.match(
    section,
    /no (public )?API change/i,
    'release notes must state there is no API change',
  );
  assert.match(
    section,
    /docs\/palette\.md/,
    'release notes must point consumers to docs/palette.md',
  );
  assert.match(
    section,
    /\bnext\b/,
    'release notes must say the prerelease is published under `next`',
  );
});

test('BA 2: release notes list every deprecated alias with its replacement and say no alias is removed', () => {
  const section = releaseNotesSection(VERSION);
  const lines = section.split('\n');
  const missing = deprecatedAliases()
    .filter(
      ([alias, role]) =>
        !lines.some(
          (l) => new RegExp(`\\b${alias}\\b`).test(l) && new RegExp(`\\b${role}\\b`).test(l),
        ),
    )
    .map(([alias, role]) => `${alias} -> ${role}`);
  assert.deepEqual(missing, [], `release notes do not list: ${missing.join(', ')}`);
  assert.match(
    section,
    /no alias(es)? (is |are |was |were |has been |have been )?removed/i,
    'release notes must state no alias is removed',
  );
});

test('BA 3 / combine rule: a combined 0.9.0-rc.4 also carries the AIN-643 scope; otherwise rc.4 is already out', () => {
  const { versions } = registry();
  const section = releaseNotesSection(VERSION);
  if (VERSION === AIN_643_COMBINED) {
    for (const key of ['AIN-643', 'AIN-634', 'AIN-569', 'AIN-603', 'AIN-604']) {
      assert.match(section, new RegExp(`\\b${key}\\b`), `combined release notes must list ${key}`);
    }
  } else {
    assert.ok(
      versions.includes(AIN_643_COMBINED),
      `${VERSION} is not the combined rc.4, so AIN-643's 0.9.0-rc.4 must be published first (combine rule: publish once)`,
    );
  }
});

test('Architect: the version-bump commit changes only version files and release notes', () => {
  const git = (args) => execFileSync('git', args, { cwd: repoPath, encoding: 'utf8' });
  let files;
  try {
    files = git(['diff', '--name-only', 'HEAD^1', 'HEAD']).split('\n').filter(Boolean);
  } catch {
    assert.fail('HEAD^1 is not available; fetch more history and run at the bump merge commit');
  }
  const versionAt = (rev) => JSON.parse(git(['show', `${rev}:package.json`])).version;
  const [before, after] = [versionAt('HEAD^1'), versionAt('HEAD')];
  assert.ok(after !== before, `HEAD is not a version-bump commit (package.json stays ${after})`);
  const allowed = new Set([
    'package.json',
    'package-lock.json',
    'RELEASE_NOTES.md',
    'CHANGELOG.md',
  ]);
  const extra = files.filter((f) => !allowed.has(f));
  assert.deepEqual(extra, [], `the bump commit must not change code: ${extra.join(', ')}`);
});
