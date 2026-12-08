// AIN-537 acceptance tests (Test Agent). Review finding on EnsuredXDS #79 / AIN-524 AC2.
// AC1: UnsupportedField numeric cells use the shared exact-decimal formatter; no private grouping copy.
// AC2: exact digits, no float maths, no rounding; 18500000 -> 18,500,000; 6200000.50 -> 6,200,000.50;
//      "02134" and "L-001" left as stored.
// AC3: PM decision 12300 on AIN-524 (option b): the fallback never shows, guesses or infers a currency.
// AC4 (lint, format:check, stories typecheck, npm test, play stories at 1280/768/375) is a process
//      check run by the build agent and AI Code Review; it is not asserted here.
// Run: node --test --test-concurrency=1 tests/acceptance/AIN-537/
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const COMPONENT = 'src/components/UnsupportedField.tsx';

const withModules = async (fn) => {
  assert.ok(
    existsSync(path.join(root, COMPONENT)),
    `${COMPONENT} does not exist: the UnsupportedField component (AIN-265/AIN-524) is not on this branch`,
  );
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    const field = await server.ssrLoadModule(`/${COMPONENT}`);
    const table = await server.ssrLoadModule('/src/components/EditableTable.tsx');
    return await fn(field, table);
  } finally {
    await server.close();
  }
};

const renderRecords = (UnsupportedField, rows) =>
  renderToStaticMarkup(
    React.createElement(UnsupportedField, {
      label: 'Schedule of locations',
      path: 'insured.locations',
      componentRef: 'xds.unknown-schedule',
      reason: 'unknown-ref',
      value: rows,
    }),
  );

/** Text of every <td> in the rendered records table, tags stripped. */
const cells = (html) =>
  [...html.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) =>
    m[1].replace(/<[^>]+>/g, '').trim(),
  );

test('AC1: the shared formatDecimalString is exported by XDS', async () => {
  await withModules((_field, table) => {
    assert.equal(typeof table.formatDecimalString, 'function');
  });
});

test('AC1: UnsupportedField has no private grouping implementation', () => {
  assert.ok(existsSync(path.join(root, COMPONENT)), `${COMPONENT} does not exist`);
  const src = readFileSync(path.join(root, COMPONENT), 'utf8');
  // The thousands-grouping regex, Intl number formatting and toLocaleString are all private copies.
  assert.doesNotMatch(src, /\(\?=\(\\d\{3\}\)\+/, 'private thousands-grouping regex found');
  assert.doesNotMatch(src, /Intl\.NumberFormat/, 'private Intl.NumberFormat found');
  assert.doesNotMatch(src, /toLocaleString\s*\(/, 'private toLocaleString found');
  // It imports the shared formatter (from EditableTable, or from a shared util EditableTable also uses).
  const imp = src.match(/import\s*\{[^}]*\bformatDecimalString\b[^}]*\}\s*from\s*['"]([^'"]+)['"]/);
  assert.ok(imp, 'UnsupportedField does not import formatDecimalString');
  const target = path.basename(imp[1]).replace(/\.(js|ts|tsx)$/, '');
  if (target !== 'EditableTable') {
    const tableSrc = readFileSync(path.join(root, 'src/components/EditableTable.tsx'), 'utf8');
    assert.match(
      tableSrc,
      new RegExp(`from\\s*['"][^'"]*${target}(\\.js)?['"]`),
      `formatDecimalString comes from ${imp[1]}, which EditableTable does not share`,
    );
  }
});

test('AC1: numeric cells render exactly what the shared formatter returns', async () => {
  await withModules(({ UnsupportedField }, { formatDecimalString }) => {
    const values = ['18500000', '6200000.50', '1234.5', '-2500000.75', '0.000001', '999'];
    const html = renderRecords(
      UnsupportedField,
      values.map((v) => ({ tiv: v })),
    );
    assert.deepEqual(
      cells(html),
      values.map((v) => formatDecimalString(v)),
    );
  });
});

test('AC2: 18500000 -> 18,500,000 and 6200000.50 -> 6,200,000.50 (trailing zero kept)', async () => {
  await withModules(({ UnsupportedField }) => {
    const html = renderRecords(UnsupportedField, [{ tiv: 18500000 }, { tiv: '6200000.50' }]);
    assert.deepEqual(cells(html), ['18,500,000', '6,200,000.50']);
  });
});

test('AC2: no float maths or rounding on values beyond double precision', async () => {
  await withModules(({ UnsupportedField }) => {
    const html = renderRecords(UnsupportedField, [
      { limit: '12345678901234567890' },
      { limit: '0.1000000000000000055511' },
    ]);
    assert.deepEqual(cells(html), ['12,345,678,901,234,567,890', '0.1000000000000000055511']);
  });
});

test('AC2: leading-zero codes and identifiers are left exactly as stored', async () => {
  await withModules(({ UnsupportedField }) => {
    const html = renderRecords(UnsupportedField, [{ code: '02134' }, { code: 'L-001' }]);
    assert.deepEqual(cells(html), ['02134', 'L-001']);
    assert.doesNotMatch(html, /02,134/);
  });
});

test('AC3 (PM 12300 option b): no currency code or symbol is added to a raw numeric value', async () => {
  await withModules(({ UnsupportedField }) => {
    const html = renderRecords(UnsupportedField, [{ tiv: 18500000 }, { tiv: '6200000.50' }]);
    assert.doesNotMatch(html, /\b(USD|CAD|EUR|GBP|JPY|AUD|CHF)\b|[$€£¥]/);
    for (const c of cells(html)) assert.match(c, /^-?[\d,]+(\.\d+)?$/);
  });
});
