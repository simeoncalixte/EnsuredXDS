// AIN-643 acceptance (Test Agent): post-publish checks for @simeoncalixte/ensured-xds@0.9.0-rc.4.
//
// Run AFTER the Release Publisher publishes (any checkout; reads only the registry):
//   node --test --test-concurrency=1 tests/acceptance/AIN-643/post-publish.test.mjs
// Consumer smoke is the EnsuredUI pin PR: tests/acceptance/AIN-643 on EnsuredUI tests/AIN-643.
//
// Sources: Architect 13397 verification plan (tarball resolves; `next` = rc.4; tarball has
// SubNavigation `status` and DataTable `rowSelection`); ticket: prerelease, `latest` unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { compareRc, registry, unpackPublished } from './release-helpers.mjs';

const VERSION = '0.9.0-rc.4';

test('0.9.0-rc.4 is on the registry', () => {
  const { versions } = registry();
  assert.ok(
    versions.includes(VERSION),
    `${VERSION} is not published (published: ${versions.slice(-4).join(', ')})`,
  );
});

test('dist-tag `next` points at rc.4 (or a later rc), and `latest` stays on a stable release', () => {
  const { tags } = registry();
  assert.ok(tags.next, 'no `next` dist-tag');
  assert.ok(
    compareRc(tags.next, VERSION) >= 0,
    `next is ${tags.next}; expected ${VERSION} or later`,
  );
  assert.doesNotMatch(tags.latest, /-/, `latest must not be a prerelease (is ${tags.latest})`);
});

test('the published tarball carries SubNavigation status and DataTable rowSelection', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ain-643-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let pkgDir;
  try {
    pkgDir = unpackPublished(VERSION, dir);
  } catch (error) {
    assert.fail(
      `could not download ${VERSION}: ${String(error.stderr || error.message).slice(0, 300)}`,
    );
  }
  const read = (p) => {
    const file = join(pkgDir, p);
    assert.ok(existsSync(file), `${p} missing from the published tarball`);
    return readFileSync(file, 'utf8');
  };
  assert.equal(JSON.parse(read('package.json')).version, VERSION);
  assert.match(read('dist/components/SubNavigation.d.ts'), /status\?:\s*TabStatus/);
  assert.match(read('dist/components/SubNavigation.js'), /status/);
  assert.match(read('dist/components/DataTable.d.ts'), /rowSelection\?:\s*DataTableRowSelection/);
  assert.match(read('dist/components/DataTable.js'), /rowSelection/);
});
