// AIN-643 acceptance (Test Agent): pre-publish checks for the S03 XDS prerelease 0.9.0-rc.4.
//
// Run at the release `ref` (the merged version-bump commit on sprint/38-s03), BEFORE publishing:
//   git fetch --depth=200 origin sprint/38-s03 && git checkout <ref>
//   node --test --test-concurrency=1 tests/acceptance/AIN-643/pre-publish.test.mjs
// Then CI/regression (Architect 13397): npm test, npm run typecheck:stories, npm run build-storybook
// and the Packages workflow green at `ref`.
//
// Sources: ticket RELEASE block + Order; BA 13124 done-criteria 1-3; Architect design 13397
// (version 0.9.0-rc.4 from sprint/38-s03, bump PR touches only version files and release notes,
// release notes name SubNavigation status and DataTable rowSelection, no breaking/token changes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  compareRc,
  headContains,
  readJson,
  readText,
  registry,
  releaseNotesSection,
  repoPath,
} from './release-helpers.mjs';

const VERSION = '0.9.0-rc.4';

// Scope that must ship in this prerelease (ticket summary + Architect 13397, merge SHAs on sprint/38-s03).
const REQUIRED_MERGES = {
  'AIN-634 SubNavigation per-tab status (#93)': '62b2d364c4c809aacd8ae297fa5a79a54e471d54',
  'AIN-603/AIN-604 DataTable rowSelection fixes (#88 head)':
    '11f2029eb5f0cc86a263b0e748c9ab7d3a2c0bce',
  'AIN-603/AIN-604 merge into sprint/38-s03 (#88)': 'cae5dcdefc576afad215bfa76488efc67330a6db',
  'AIN-509/AIN-569 Checkbox (#80)': '22d105ad04555dfe2de67079db4250eaa63dc0e7',
};

test('AC RELEASE block / BA 2: package.json and package-lock.json are at 0.9.0-rc.4', () => {
  const pkg = readJson('package.json');
  assert.equal(pkg.name, '@simeoncalixte/ensured-xds');
  assert.equal(pkg.version, VERSION, `package.json version is ${pkg.version}, expected ${VERSION}`);
  const lock = readJson('package-lock.json');
  assert.equal(lock.version, VERSION, 'package-lock.json top-level version must match');
  assert.equal(
    lock.packages[''].version,
    VERSION,
    'package-lock.json packages[""].version must match',
  );
});

test('BA 2: 0.9.0-rc.4 is not already published, and it is newer than every published version', () => {
  const { versions } = registry();
  assert.ok(!versions.includes(VERSION), `${VERSION} is already on the registry; never republish`);
  for (const v of versions.filter((x) => /^\d+\.\d+\.\d+(-rc\.\d+)?$/.test(x))) {
    assert.ok(compareRc(VERSION, v) > 0, `${VERSION} must be newer than published ${v}`);
  }
});

test('BA 1: 0.9.0-rc.2 (AIN-631) is published before this release', () => {
  const { versions } = registry();
  assert.ok(versions.includes('0.9.0-rc.2'), 'AIN-631 (0.9.0-rc.2) must be published first');
});

test('Order step 2: ref contains AIN-634, AIN-569, AIN-603 and AIN-604 merged on sprint/38-s03', () => {
  const missing = Object.entries(REQUIRED_MERGES)
    .filter(([, sha]) => !headContains(sha))
    .map(([label, sha]) => `${label} ${sha.slice(0, 7)}`);
  assert.deepEqual(missing, [], `ref is missing required merges: ${missing.join('; ')}`);
});

test('Order step 2 (regression): the shipped source has SubNavigation status and DataTable rowSelection', () => {
  const sub = readText('src/components/SubNavigation.tsx');
  assert.match(
    sub,
    /export type TabStatus\s*=\s*\{\s*errors\?:\s*number;\s*changed\?:\s*boolean\s*\}/,
  );
  assert.match(sub, /export type Tab\s*=\s*\{[^}]*status\?:\s*TabStatus/);
  const table = readText('src/components/DataTable.tsx');
  assert.match(table, /export type DataTableRowSelection\b/);
  assert.match(table, /rowSelection\?:\s*DataTableRowSelection/);
});

test('BA 3 / Architect: RELEASE_NOTES.md has a 0.9.0-rc.4 section naming the shipped tickets and changes', () => {
  const section = releaseNotesSection(VERSION);
  for (const key of ['AIN-634', 'AIN-569', 'AIN-603', 'AIN-604']) {
    assert.match(section, new RegExp(`\\b${key}\\b`), `release notes must list ${key}`);
  }
  assert.match(section, /SubNavigation/, 'release notes must name SubNavigation (per-tab status)');
  assert.match(section, /\bstatus\b/i, 'release notes must describe the optional per-tab status');
  assert.match(section, /rowSelection/, 'release notes must name DataTable rowSelection');
  assert.match(
    section,
    /eligible/i,
    'release notes must say rowSelection emits eligible ids only (AIN-603)',
  );
  assert.match(
    section,
    /IDREF|aria-describedby/i,
    'release notes must mention the IDREF-safe reason id (AIN-604)',
  );
  assert.match(
    section,
    /\bnext\b/,
    'release notes must say the prerelease is published under `next`',
  );
});

test('BA 3: release notes call out breaking changes; this release declares none and no token change', () => {
  const section = releaseNotesSection(VERSION);
  assert.match(section, /no breaking change/i, 'release notes must state "no breaking changes"');
  assert.match(
    section,
    /no (design )?token change/i,
    'release notes must state "no token changes"',
  );
});

test('BA 3: release notes list only the intended scope (no unreviewed tickets)', () => {
  const section = releaseNotesSection(VERSION);
  // Intended scope + items Architect 13397 allows to ride along if merged before the bump PR.
  const allowed = new Set([
    'AIN-643',
    'AIN-634',
    'AIN-569',
    'AIN-509',
    'AIN-603',
    'AIN-604',
    'AIN-568',
    'AIN-618',
    'AIN-549',
    'AIN-675',
    'AIN-676',
    'AIN-631',
  ]);
  // A combined palette release (AIN-678 rule) may also name the palette tickets.
  if (/\bAIN-678\b/.test(section))
    for (const k of ['AIN-678', 'AIN-677', 'AIN-724', 'AIN-725']) allowed.add(k);
  const named = [...new Set(section.match(/\bAIN-\d+\b/g) ?? [])];
  const unexpected = named.filter((k) => !allowed.has(k));
  assert.deepEqual(
    unexpected,
    [],
    `release notes name tickets outside the AIN-643 scope: ${unexpected.join(', ')}`,
  );
});

test('Architect: the version-bump commit changes only version files and release notes', () => {
  // `ref` is the bump PR merge; its first parent is the sprint head before the bump.
  let files;
  try {
    files = execFileSync('git', ['diff', '--name-only', 'HEAD^1', 'HEAD'], {
      cwd: repoPath,
      encoding: 'utf8',
    })
      .split('\n')
      .filter(Boolean);
  } catch {
    assert.fail('HEAD^1 is not available; fetch more history and run at the bump merge commit');
  }
  const versionAt = (rev) =>
    JSON.parse(
      execFileSync('git', ['show', `${rev}:package.json`], { cwd: repoPath, encoding: 'utf8' }),
    ).version;
  const [before, after] = [versionAt('HEAD^1'), versionAt('HEAD')];
  assert.ok(
    after === VERSION && before !== VERSION,
    `HEAD is not the ${VERSION} version-bump commit (package.json ${before} -> ${after})`,
  );
  const allowed = new Set([
    'package.json',
    'package-lock.json',
    'RELEASE_NOTES.md',
    'CHANGELOG.md',
  ]);
  const extra = files.filter((f) => !allowed.has(f));
  assert.deepEqual(extra, [], `the bump commit must not change code: ${extra.join(', ')}`);
});
