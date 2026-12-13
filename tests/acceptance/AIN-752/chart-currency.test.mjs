// AIN-752 acceptance (Test Agent): EnsuredXDS money charts require a currency (no 'USD'
// default), tooltip/table money text comes from exact decimal strings, and numeric CurrencyInput
// mode is deprecated with a development-only warning.
//
// Sources: ticket AC1–AC4 + "Check" line (PM 2026-12-12); BA additions 1–4 (Jira 13552);
// Architect design and test plan (Jira 13874). Server-rendered checks of the accessible text
// (description, caption, hidden tables) and the formatter module live here; tooltip hover and the
// runtime warning are play functions in src/stories/acceptance/AIN-752.stories.tsx; the `tsc`
// check is the type-test file src/stories/type-tests/chart-currency.type-test.tsx, compiled here.
//
// Run: node --test --test-concurrency=1 "tests/acceptance/AIN-752/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const repo = new URL('../../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, repo), 'utf8');

let server;
const load = async (path) => {
  server ??= await createServer({
    root: fileURLToPath(repo),
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  return server.ssrLoadModule(path);
};
test.after(async () => {
  await server?.close();
});

/** Visible text of rendered markup (tags removed, entities for & and ' decoded). */
const text = (html) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, ' ');

const NOT_RECORDED = 'Currency not recorded';

// ---------------------------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------------------------

const point = (month, exact) => ({
  month,
  incomingCount: 12,
  boundCount: 5,
  proposedPremium: 2500000,
  boundPremium: 1800000,
  earnedPremium: 900000,
  incomingLoss: 1500000,
  boundLoss: 1100000,
  paid: 1250000.5,
  caseReserves: 300000,
  ibnr: 120000,
  incomingRatio: 0.6,
  boundRatio: 0.611,
  claimsRatio: 0.6,
  ...(exact ? { exact } : {}),
});

const EXACT = {
  proposedPremium: '2500000.00',
  boundPremium: '1800000.00',
  earnedPremium: '900000.00',
  incomingLoss: '1500000.00',
  boundLoss: '1100000.00',
  paid: '1250000.50',
  caseReserves: '300000.00',
  ibnr: '120000.00',
};

const trajectory = (currency, exact = EXACT) => ({
  points: [point('Sep 2026', exact), point('Oct 2026', exact), point('Nov 2026', exact)],
  currency,
  reinsuranceBasis: 'gross',
  valuationDate: '2026-11-30',
  actuarialMethod: 'bornhuetter-ferguson',
  targetLossRatio: 0.65,
  state: 'ready',
  illustrative: false,
});

const renderTrajectory = async (data) => {
  const { LossRatioTrajectory } = await load('/src/components/LossRatioTrajectory.tsx');
  return renderToStaticMarkup(
    React.createElement(LossRatioTrajectory, { data, selectionLabel: 'All portfolios' }),
  );
};

const renderSeries = async (props) => {
  const mod = await load('/src/components/TimeSeriesChart.tsx');
  return renderToStaticMarkup(React.createElement(mod.default, props));
};

const series = (values) =>
  values.map(([calculatedAt, value, valueDecimal]) => ({
    calculatedAt,
    value,
    ...(valueDecimal ? { valueDecimal } : {}),
  }));

// ---------------------------------------------------------------------------------------------
// AC1: a chart never assumes USD; a missing currency reads "Currency not recorded"
// ---------------------------------------------------------------------------------------------

test('AC1: LossRatioTrajectory with currency null renders and says "Currency not recorded", never USD', async () => {
  const html = await renderTrajectory(trajectory(null));
  const visible = text(html);
  assert.ok(
    visible.split(NOT_RECORDED).length - 1 >= 2,
    'description and table caption both say "Currency not recorded"',
  );
  assert.doesNotMatch(visible, /USD|US\$|\$/, 'no USD code or $ symbol anywhere');
  assert.match(visible, /1,250,000\.50/, 'the amount is still shown, with no symbol');
});

test('AC1: LossRatioTrajectory with currency undefined behaves like null (no USD default)', async () => {
  const data = trajectory(undefined);
  delete data.currency;
  const visible = text(await renderTrajectory(data));
  assert.ok(visible.includes(NOT_RECORDED));
  assert.doesNotMatch(visible, /USD|\$/);
});

test("AC1: LossRatioTrajectory.tsx has no 'USD' default left", () => {
  const source = read('src/components/LossRatioTrajectory.tsx');
  const hits = source.split('\n').filter((line) => /['"]USD['"]/.test(line));
  assert.deepEqual(hits, [], "no 'USD' literal in LossRatioTrajectory.tsx");
});

test('AC1: TimeSeriesChart money series with currency null says "Currency not recorded"', async () => {
  const html = await renderSeries({
    points: series([
      ['2026-09-30', 1250000.5, '1250000.50'],
      ['2026-10-31', 1300000, '1300000.00'],
    ]),
    valueKind: 'money',
    currency: null,
  });
  const visible = text(html);
  assert.ok(visible.includes(NOT_RECORDED), 'text alternative says "Currency not recorded"');
  assert.ok(visible.includes('1,250,000.50'), 'amount shown exactly, no symbol');
  assert.doesNotMatch(visible, /USD|\$/);
});

// ---------------------------------------------------------------------------------------------
// AC2: displayed money comes from the exact decimal string
// ---------------------------------------------------------------------------------------------

test('AC2: LossRatioTrajectory EUR + exact strings: table shows "EUR 1,250,000.50", no $ or USD', async () => {
  const visible = text(await renderTrajectory(trajectory('EUR')));
  assert.ok(visible.includes('EUR 1,250,000.50'), 'paid claims shown from the exact string');
  assert.ok(visible.includes('EUR 2,500,000.00'), 'proposed premium shown from the exact string');
  assert.doesNotMatch(visible, /USD|\$/);
});

test('AC2: an exact value above 2^53 is shown digit for digit (no Number())', async () => {
  const visible = text(
    await renderTrajectory(trajectory('EUR', { ...EXACT, paid: '9007199254740993.10' })),
  );
  assert.ok(visible.includes('EUR 9,007,199,254,740,993.10'));
});

test('AC2: TimeSeriesChart money series shows "EUR 1,250,000.50" from valueDecimal', async () => {
  const visible = text(
    await renderSeries({
      points: series([
        ['2026-09-30', 1250000.5, '1250000.50'],
        ['2026-10-31', 1300000, '1300000.00'],
      ]),
      valueKind: 'money',
      currency: 'EUR',
    }),
  );
  assert.ok(visible.includes('EUR 1,250,000.50'));
  assert.ok(visible.includes('EUR 1,300,000.00'));
  assert.doesNotMatch(visible, /USD|\$/);
});

test('AC2: TimeSeriesChart JPY value above 2^53 is exact: "JPY 9,007,199,254,740,993"', async () => {
  const visible = text(
    await renderSeries({
      points: series([
        ['2026-09-30', 9007199254740992, '9007199254740993'],
        ['2026-10-31', 1000, '1000'],
      ]),
      valueKind: 'money',
      currency: 'JPY',
    }),
  );
  assert.ok(visible.includes('JPY 9,007,199,254,740,993'));
  assert.ok(!visible.includes('9,007,199,254,740,992'), 'not the float-rounded value');
});

// ---------------------------------------------------------------------------------------------
// BA additions 1 and 2: non-money series and ratios carry no currency
// ---------------------------------------------------------------------------------------------

test('BA1: TimeSeriesChart number series needs no currency, shows none and is labelled "Value"', async () => {
  const visible = text(
    await renderSeries({
      points: series([
        ['2026-09-30', 12],
        ['2026-10-31', 15],
      ]),
    }),
  );
  assert.ok(visible.includes('Value'), 'default label is "Value"');
  assert.ok(!visible.includes('Exposure'), '"Exposure" (implies money) is gone');
  assert.ok(!visible.includes(NOT_RECORDED));
  assert.doesNotMatch(visible, /\b(USD|EUR|JPY)\b|\$/);
});

test('BA2: loss ratios stay percentages and never carry a currency', async () => {
  const html = await renderTrajectory(trajectory('EUR'));
  const visible = text(html);
  assert.ok(visible.includes('60.0%'));
  // Check each table cell on its own: with the pinned "EUR 1,500,000.00" format, a ratio cell is
  // followed by a money cell, so a regex over the flattened text would match across the boundary.
  const cells = [...html.matchAll(/<t[dh][^>]*>(.*?)<\/t[dh]>/g)].map((m) => text(m[1]).trim());
  const ratioCells = cells.filter((c) => /%/.test(c));
  assert.ok(ratioCells.length >= 9, 'ratio cells found');
  for (const c of ratioCells)
    assert.doesNotMatch(c, /EUR|€|\$/, `ratio cell "${c}" has no currency`);
});

// ---------------------------------------------------------------------------------------------
// Design D1 (Architect 13874): one formatter shared by tooltips and tables
// ---------------------------------------------------------------------------------------------

test('Design: chartMoney formats exact strings as "<CODE> <grouped>" and never as a symbol', async () => {
  const mod = await load('/src/components/chartMoney.ts');
  assert.equal(mod.CURRENCY_NOT_RECORDED, NOT_RECORDED);
  assert.equal(mod.formatChartMoney('1250000.50', 'USD'), 'USD 1,250,000.50');
  assert.equal(mod.formatChartMoney('9007199254740993.10', 'EUR'), 'EUR 9,007,199,254,740,993.10');
  assert.equal(mod.formatChartMoney('1250000.50', null), '1,250,000.50');
  assert.equal(mod.formatChartMoney('1250000.50', undefined), '1,250,000.50');
  assert.equal(mod.recordedCurrency(null), null);
  assert.equal(mod.recordedCurrency(undefined), null);
  assert.equal(mod.recordedCurrency(''), null);
  assert.equal(mod.recordedCurrency('EUR'), 'EUR');
});

// ---------------------------------------------------------------------------------------------
// AC3: numeric CurrencyInput mode is deprecated, not removed
// ---------------------------------------------------------------------------------------------

test('AC3: numeric CurrencyInput mode still exists and is @deprecated in the types', () => {
  const source = read('src/components/CurrencyInput.tsx');
  assert.match(source, /@deprecated[\s\S]{0,400}\bvalue\?:/, 'value is @deprecated');
  assert.match(source, /@deprecated[\s\S]{0,400}\bonChange\?:/, 'onChange is @deprecated');
});

test('AC3: CurrencyInput has a development-only, once-per-instance numeric-mode deprecation warning', () => {
  const source = read('src/components/CurrencyInput.tsx');
  const warn = source.match(/console\.warn\(\s*(['"`])([^'"`]*numeric mode[^'"`]*)\1/i);
  assert.ok(warn, 'a console.warn about numeric mode exists');
  assert.match(warn[2], /deprecated/i);
  assert.match(warn[2], /valueDecimal/, 'it points to decimal mode');
});

// ---------------------------------------------------------------------------------------------
// "Check": tsc fails for a chart usage without currency (type test)
// ---------------------------------------------------------------------------------------------

test('Check: the chart-currency type test compiles (each @ts-expect-error is a real error)', () => {
  const tsc = fileURLToPath(new URL('node_modules/typescript/bin/tsc', repo));
  const project = fileURLToPath(new URL('tests/acceptance/AIN-752/tsconfig.json', repo));
  const result = spawnSync(process.execPath, [tsc, '-p', project], { encoding: 'utf8' });
  assert.equal(result.status, 0, `tsc failed:\n${result.stdout}${result.stderr}`);
});
