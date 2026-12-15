// AIN-618 acceptance (Test Agent): RequestedCoverageEditor carries limits and deductibles as exact
// decimal strings and never defaults a currency. Server-rendered checks plus the static and helper
// checks from the Architecture & Design comment (13382). Interaction (typing, paste, re-render) is
// covered by src/stories/acceptance/AIN-618.stories.tsx.
//
// Run: node --test --test-concurrency=1 "tests/acceptance/AIN-618/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const repo = new URL('../../../', import.meta.url);

const withEditor = async (fn) => {
  const server = await createServer({
    root: new URL('.', repo).pathname,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/RequestedCoverageEditor.tsx'));
  } finally {
    await server.close();
  }
};

const render = (Editor, rows, extra = {}) =>
  renderToStaticMarkup(
    React.createElement(Editor, { value: rows, onChange: () => {}, allowReorder: false, ...extra }),
  );

/** value="" of the input whose aria-label is `label`. */
const inputValue = (html, label) => {
  const tag = html.match(new RegExp(`<input[^>]*aria-label="${label}"[^>]*>`))?.[0];
  assert.ok(tag, `no input labelled "${label}"`);
  return tag.match(/\svalue="([^"]*)"/)?.[1] ?? '';
};
/** The selected option value of the select whose aria-label is `label`. */
const selectValue = (html, label) => {
  const block = html.match(
    new RegExp(`<select[^>]*aria-label="${label}"[^>]*>([\\s\\S]*?)</select>`),
  );
  assert.ok(block, `no select labelled "${label}"`);
  return block[1].match(/<option[^>]*value="([^"]*)"[^>]*selected=""/)?.[1] ?? '';
};
const digits = (s) => s.replace(/,/g, '');

const row = (over = {}) => ({
  coverageId: 'cov-property',
  name: 'Property damage',
  selected: true,
  limit: null,
  deductible: null,
  limitCurrencyCode: 'USD',
  deductibleCurrencyCode: 'USD',
  terms: '',
  ...over,
});

test('AC1 (design 13382): the editor wires CurrencyInput in decimal mode, not the numeric value/onChange', () => {
  const src = readFileSync(new URL('src/components/RequestedCoverageEditor.tsx', repo), 'utf8');
  const blocks = [...src.matchAll(/<CurrencyInput\b([\s\S]*?)\/>/g)].map((m) => m[1]);
  assert.ok(blocks.length > 0, 'RequestedCoverageEditor renders no CurrencyInput');
  for (const props of blocks) {
    assert.match(props, /\bvalueDecimal=/, 'CurrencyInput is not given valueDecimal');
    assert.match(props, /\bonDecimalChange=/, 'CurrencyInput is not given onDecimalChange');
    assert.doesNotMatch(
      props,
      /(?<![\w.])value=\{/,
      'CurrencyInput still gets the numeric value prop',
    );
    assert.doesNotMatch(
      props,
      /(?<![\w.])onChange=\{/,
      'CurrencyInput still gets the numeric onChange prop',
    );
  }
});

test('AC1/AC2: stored decimal strings render with every digit (no float)', async () => {
  await withEditor(async ({ RequestedCoverageEditor }) => {
    const html = render(RequestedCoverageEditor, [
      row({ limit: '9007199254740993.01', deductible: '250000000.50' }),
    ]);
    assert.equal(digits(inputValue(html, 'Property damage limit amount')), '9007199254740993.01');
    assert.equal(digits(inputValue(html, 'Property damage deductible amount')), '250000000.50');
  });
});

test('AC3: a stored numeric limit renders as String(n)', async () => {
  await withEditor(async ({ RequestedCoverageEditor }) => {
    const html = render(RequestedCoverageEditor, [row({ limit: 2500000.75, deductible: 10000 })]);
    assert.equal(digits(inputValue(html, 'Property damage limit amount')), String(2500000.75));
    assert.equal(digits(inputValue(html, 'Property damage deductible amount')), String(10000));
  });
});

test('AC4: a row with no currency code renders no currency selected', async () => {
  await withEditor(async ({ RequestedCoverageEditor }) => {
    const html = render(RequestedCoverageEditor, [
      {
        coverageId: 'cov-gl',
        name: 'General liability',
        selected: true,
        limit: '1000000',
        terms: '',
      },
    ]);
    assert.equal(selectValue(html, 'General liability limit currency'), '');
    assert.equal(selectValue(html, 'General liability deductible currency'), '');
  });
});

test('AC5 (design 13382): requestedCoverageAmountError gives consumers one wording for invalid amounts', async () => {
  await withEditor(async (mod) => {
    const fn = mod.requestedCoverageAmountError;
    assert.equal(
      typeof fn,
      'function',
      'RequestedCoverageEditor does not export requestedCoverageAmountError',
    );
    for (const [value, code] of [
      ['250000000.50', 'USD'],
      ['9007199254740993.01', 'USD'],
      ['0', 'USD'],
      ['1000', 'JPY'],
      ['1.5', ''],
      [null, 'USD'],
    ])
      assert.equal(fn(value, code), undefined, `${JSON.stringify(value)} ${code} should be valid`);
    for (const [value, code] of [
      ['abc', 'USD'],
      ['-5', 'USD'],
      ['1e6', 'USD'],
      ['1.234', 'USD'],
      ['1.5', 'JPY'],
    ]) {
      const message = fn(value, code);
      assert.equal(typeof message, 'string', `${JSON.stringify(value)} ${code} should be refused`);
      assert.ok(message.trim().length > 0, `${JSON.stringify(value)} ${code}: empty message`);
    }
  });
});

test('AC5: a field error reaches the amount control as aria-invalid + aria-describedby', async () => {
  await withEditor(async ({ RequestedCoverageEditor }) => {
    const html = render(RequestedCoverageEditor, [row({ limit: '5000000' })], {
      fieldErrors: [{ limit: 'Enter the limit as a positive amount.' }],
    });
    const tag = html.match(/<input[^>]*aria-label="Property damage limit amount"[^>]*>/)[0];
    assert.match(tag, /aria-invalid="true"/);
    const ids = tag.match(/aria-describedby="([^"]+)"/)?.[1].split(/\s+/) ?? [];
    assert.ok(
      ids.some((id) =>
        new RegExp(
          `id="${id}"[^>]*>[^<]*(?:<[^>]+>)*[^<]*Enter the limit as a positive amount\\.`,
        ).test(html),
      ),
      'aria-describedby does not point at the error message',
    );
  });
});
