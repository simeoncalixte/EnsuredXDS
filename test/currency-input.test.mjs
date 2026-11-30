import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const withCurrency = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/CurrencyInput.tsx'));
  } finally {
    await server.close();
  }
};

test('currencyMinorUnits follows ISO 4217 (USD 2, JPY 0, KWD 3) and ignores unknown codes', async () => {
  await withCurrency(async ({ currencyMinorUnits }) => {
    assert.equal(currencyMinorUnits('USD'), 2);
    assert.equal(currencyMinorUnits('jpy'), 0);
    assert.equal(currencyMinorUnits('KWD'), 3);
    assert.equal(currencyMinorUnits(''), null);
    assert.equal(currencyMinorUnits('US'), null);
    assert.equal(currencyMinorUnits(undefined), null);
  });
});

test('parseCurrencyDecimal keeps digits exactly and refuses extra decimals instead of rounding', async () => {
  await withCurrency(async ({ parseCurrencyDecimal }) => {
    assert.deepEqual(parseCurrencyDecimal('1,250,000.50', 2), { ok: true, value: '1250000.50' });
    // 2^53 + 1 cannot be represented as a JS number; the string survives exactly.
    assert.deepEqual(parseCurrencyDecimal('9007199254740993.25', 2), {
      ok: true,
      value: '9007199254740993.25',
    });
    assert.deepEqual(parseCurrencyDecimal('0007', 2), { ok: true, value: '7' });
    assert.deepEqual(parseCurrencyDecimal('12.', 2), { ok: true, value: '12' });
    assert.deepEqual(parseCurrencyDecimal('.5', 2), { ok: true, value: '0.5' });
    assert.deepEqual(parseCurrencyDecimal('', 2), { ok: true, value: null });
    assert.deepEqual(parseCurrencyDecimal('.', 2), { ok: true, value: null });
    assert.deepEqual(parseCurrencyDecimal('10.005', 2), { ok: false, reason: 'too-many-decimals' });
    assert.deepEqual(parseCurrencyDecimal('500.', 0), { ok: false, reason: 'too-many-decimals' });
    assert.deepEqual(parseCurrencyDecimal('12a', 2), { ok: false, reason: 'not-a-number' });
    assert.deepEqual(parseCurrencyDecimal('-5', 2), { ok: false, reason: 'not-a-number' });
    assert.deepEqual(parseCurrencyDecimal('10.12345', null), { ok: true, value: '10.12345' });
  });
});

test('formatCurrencyDecimal groups without a float and exceedsCurrencyMinorUnits flags a currency change', async () => {
  await withCurrency(async ({ formatCurrencyDecimal, exceedsCurrencyMinorUnits }) => {
    assert.equal(formatCurrencyDecimal('9007199254740993.25'), '9,007,199,254,740,993.25');
    assert.equal(formatCurrencyDecimal('999'), '999');
    assert.equal(formatCurrencyDecimal('1000.50'), '1,000.50');
    assert.equal(formatCurrencyDecimal(null), '');
    assert.equal(exceedsCurrencyMinorUnits('1200.50', 'JPY'), true);
    assert.equal(exceedsCurrencyMinorUnits('1200.50', 'USD'), false);
    assert.equal(exceedsCurrencyMinorUnits('1200.505', ''), false);
  });
});

test('decimal mode renders the exact string and a polite status region; legacy mode is unchanged', async () => {
  await withCurrency(async ({ default: CurrencyInput }) => {
    const decimal = renderToStaticMarkup(
      React.createElement(CurrencyInput, {
        label: 'Building value',
        valueDecimal: '9007199254740993.25',
        currencyCode: 'USD',
        onDecimalChange: () => {},
        onCurrencyChange: () => {},
      }),
    );
    assert.match(decimal, /value="9,007,199,254,740,993\.25"/);
    assert.match(decimal, /role="status"/);
    assert.match(decimal, /aria-live="polite"/);
    assert.doesNotMatch(decimal, /aria-describedby/);

    const legacy = renderToStaticMarkup(
      React.createElement(CurrencyInput, {
        label: 'Building value',
        value: 1250000.5,
        currencyCode: 'USD',
        onChange: () => {},
        onCurrencyChange: () => {},
      }),
    );
    assert.match(legacy, /value="1,250,000\.5"/);
    assert.doesNotMatch(legacy, /role="status"/);
  });
});

test('describedBy is passed through only when given', async () => {
  await withCurrency(async ({ default: CurrencyInput }) => {
    const html = renderToStaticMarkup(
      React.createElement(CurrencyInput, {
        label: 'Premium',
        valueDecimal: null,
        currencyCode: 'GBP',
        invalid: true,
        describedBy: 'premium-error',
        onDecimalChange: () => {},
        onCurrencyChange: () => {},
      }),
    );
    assert.match(html, /aria-describedby="premium-error"/);
    assert.match(html, /aria-invalid="true"/);
    assert.match(html, /value=""/);
  });
});
