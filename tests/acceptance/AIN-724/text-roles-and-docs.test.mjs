// AIN-724 acceptance (Test Agent): no legacy role used as a TEXT colour in src/components may
// resolve to a near-background role, and docs/palette.md must say what the code does.
//
// AC2 (BA AC3): general guard over src/components, not only LogoutButton.
// BA AC2 / Architect 13396: `errorSoft` resolves to a text-capable role, the deviation is recorded
//   in docs/palette.md, and the mapping table row agrees with `legacyRoleMap` (it said
//   `dangerSubtle` while the code said `danger`).
// AC1 contrast in every state is measured in the browser by src/stories/acceptance/AIN-724.stories.tsx.
//
// Run: node --test --test-concurrency=1 tests/acceptance/AIN-724/
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const repo = new URL('../../../', import.meta.url);
const rolesPath = new URL('src/paletteRoles.ts', repo);
const docsPath = new URL('docs/palette.md', repo);

/** Load src/paletteRoles.ts through Vite (no build step), or fail with a clear message. */
const loadRoles = async () => {
  assert.ok(
    existsSync(rolesPath),
    'src/paletteRoles.ts is missing: the Pine Reserve roles and legacyRoleMap (AIN-677) are not on this branch',
  );
  const server = await createServer({
    root: new URL('.', repo).pathname,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  });
  try {
    return await server.ssrLoadModule('/src/paletteRoles.ts');
  } finally {
    await server.close();
  }
};

/** Near-background roles: never readable as text on the surfaces they tint. */
const BACKGROUND_ROLE = /Subtle$|^surface\d*$|^bg$/;

const walk = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = new URL(f, dir);
    return statSync(p).isDirectory() ? walk(new URL(`${f}/`, dir)) : /\.tsx?$/.test(f) ? [p] : [];
  });

test('AC2: no legacy role used as a text colour in src/components resolves to a *Subtle, surface or bg role', async () => {
  const { legacyRoleMap } = await loadRoles();
  const bad = [];
  for (const file of walk(new URL('src/components/', repo))) {
    const code = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    // `color:` (not background-color/border-color) whose value names colors.<legacy>, either
    // directly or through withAlpha(...).
    for (const m of code.matchAll(/(?<![-\w])color:\s*\$\{\s*(?:withAlpha\(\s*)?colors\.(\w+)/g)) {
      const legacy = m[1];
      // `colors.surface` as a glyph colour on a filled control is the one allowed use (13396).
      if (legacy === 'surface') continue;
      const role = legacyRoleMap[legacy];
      if (role && BACKGROUND_ROLE.test(role))
        bad.push(`${file.pathname.split('/src/components/')[1]}: colors.${legacy} -> ${role}`);
    }
  }
  assert.deepEqual(bad, [], 'legacy roles used as text that resolve to a background tint');
});

test('AC1/BA AC2: errorSoft (the Log out text colour) resolves to a text-capable role', async () => {
  const { legacyRoleMap } = await loadRoles();
  assert.ok('errorSoft' in legacyRoleMap, 'legacyRoleMap has no errorSoft entry');
  assert.doesNotMatch(
    legacyRoleMap.errorSoft,
    BACKGROUND_ROLE,
    `errorSoft resolves to ${legacyRoleMap.errorSoft}, a near-background tint`,
  );
});

/** Rows of the "Mapping from today's 48 roles" table: legacy -> documented new role. */
const docsTable = () => {
  assert.ok(existsSync(docsPath), 'docs/palette.md is missing');
  const md = readFileSync(docsPath, 'utf8');
  const start = md.search(/^##\s+\d*\.?\s*Mapping from today/m);
  assert.ok(start >= 0, 'docs/palette.md has no "Mapping from today\'s roles" section');
  const section = md.slice(start).split(/^##\s/m)[1];
  const rows = {};
  for (const m of section.matchAll(/^\|\s*([A-Za-z]\w*)\s*\|\s*([A-Za-z]\w*)\s*\|\s*$/gm))
    if (m[1] !== 'Today') rows[m[1]] = m[2];
  return { md, rows };
};

test('BA AC2: docs/palette.md records the errorSoft deviation beside primarySoft', () => {
  const { md } = docsTable();
  const para = md.split(/\n\s*\n/).find((p) => /Deviations?/i.test(p) && /primarySoft/.test(p));
  assert.ok(para, 'docs/palette.md has no deviations paragraph naming primarySoft');
  assert.match(para, /`?errorSoft`?/, 'the deviations paragraph does not record errorSoft');
});

test('Architect 13396: the docs mapping table row for errorSoft matches the code', async () => {
  const { legacyRoleMap } = await loadRoles();
  const { rows } = docsTable();
  assert.ok('errorSoft' in rows, 'docs mapping table has no errorSoft row');
  assert.equal(
    rows.errorSoft,
    legacyRoleMap.errorSoft,
    `docs/palette.md maps errorSoft to ${rows.errorSoft}; src/paletteRoles.ts maps it to ${legacyRoleMap.errorSoft}`,
  );
});

test('Architect 13396: every docs mapping row matches the code, or is a recorded deviation/removal', async () => {
  const { legacyRoleMap } = await loadRoles();
  const { md, rows } = docsTable();
  const deviations = md
    .split(/\n\s*\n/)
    .filter((p) => /Deviations?/i.test(p))
    .join('\n');
  const drift = [];
  for (const [legacy, role] of Object.entries(rows)) {
    if (role === legacyRoleMap[legacy]) continue;
    // A "removed" role, or a role the deviations paragraph explains, may differ from the table.
    // errorSoft is checked strictly by the previous test.
    const explained = legacy !== 'errorSoft' && new RegExp(`\`${legacy}\``).test(deviations);
    if (!explained) drift.push(`${legacy}: docs ${role}, code ${legacyRoleMap[legacy]}`);
  }
  assert.deepEqual(drift, [], 'docs/palette.md mapping table disagrees with legacyRoleMap');
  assert.deepEqual(
    Object.keys(legacyRoleMap).filter((k) => !(k in rows)),
    [],
    'legacy roles missing from the docs mapping table',
  );
});
