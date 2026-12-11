// AIN-678 acceptance (Test Agent): post-publish checks for the Pine Reserve palette prerelease.
//
// Run AFTER publishing, from the release `ref` checkout (the version is read from package.json):
//   node --test --test-concurrency=1 tests/acceptance/AIN-678/post-publish.test.mjs
// Consumer smoke (every EnsuredUI story in light and dark) belongs to AIN-679's pin PR.
//
// Sources: Architect 13398 verification plan (`next` = the new version; tarball palette.js /
// paletteRoles.js export the Pine Reserve roles); ticket: prerelease, `latest` unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compareRc, readJson, registry, unpackPublished } from './release-helpers.mjs';

const VERSION = readJson('package.json').version;
// 0.9.0-rc.3 is the last release published without the palette (registry, 2026-12-11).
const LAST_PRE_PALETTE = '0.9.0-rc.3';
const assertPaletteVersion = () =>
  assert.ok(
    /^\d+\.\d+\.\d+-rc\.\d+$/.test(VERSION) && compareRc(VERSION, LAST_PRE_PALETTE) > 0,
    `package.json version ${VERSION} is not a palette prerelease (must be an rc newer than ${LAST_PRE_PALETTE}); run at the bumped release ref`,
  );

test('the palette release version is on the registry', () => {
  assertPaletteVersion();
  const { versions } = registry();
  assert.ok(
    versions.includes(VERSION),
    `${VERSION} is not published (latest published: ${versions.at(-1)})`,
  );
});

test('dist-tag `next` is this version (or later) and `latest` stays stable', () => {
  assertPaletteVersion();
  const { tags } = registry();
  assert.ok(
    compareRc(tags.next, VERSION) >= 0,
    `next is ${tags.next}; expected ${VERSION} or later`,
  );
  assert.doesNotMatch(tags.latest, /-/, `latest must not be a prerelease (is ${tags.latest})`);
});

test('the published tarball exports the Pine Reserve roles and every legacy alias resolves', async (t) => {
  assertPaletteVersion();
  const dir = mkdtempSync(join(tmpdir(), 'ain-678-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let pkgDir;
  try {
    pkgDir = unpackPublished(VERSION, dir);
  } catch (error) {
    assert.fail(
      `could not download ${VERSION}: ${String(error.stderr || error.message).slice(0, 300)}`,
    );
  }
  for (const p of ['dist/paletteRoles.js', 'dist/palette.js', 'dist/colors.css']) {
    assert.ok(existsSync(join(pkgDir, p)), `${p} missing from the published tarball`);
  }
  const { pineReserve, legacyRoleMap } = await import(
    pathToFileURL(join(pkgDir, 'dist/palette.js')).href
  );
  assert.ok(
    pineReserve?.light && pineReserve?.dark,
    'palette.js does not export pineReserve light/dark',
  );
  for (const role of [
    'bg',
    'surface1',
    'surface2',
    'surface3',
    'brand',
    'danger',
    'textPrimary',
    'border',
    'onFill',
  ]) {
    for (const theme of ['light', 'dark']) {
      assert.match(pineReserve[theme][role] ?? '', /^#[0-9a-f]{6}$/i, `${theme}.${role} missing`);
    }
  }
  const unresolved = Object.entries(legacyRoleMap ?? {}).filter(
    ([, role]) => !(role in pineReserve.light),
  );
  assert.ok(
    Object.keys(legacyRoleMap ?? {}).length > 0,
    'palette.js does not export legacyRoleMap',
  );
  assert.deepEqual(unresolved, [], 'every legacy alias must resolve to a Pine Reserve role');
});
