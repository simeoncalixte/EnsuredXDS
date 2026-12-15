import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const withModules = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(
      (await server.ssrLoadModule('/src/components/ConvertedValue.tsx')).default,
      (await server.ssrLoadModule('/src/components/Toggletip.tsx')).default,
    );
  } finally {
    await server.close();
  }
};

const text = (html) => html.replace(/<[^>]+>/g, '').replace(/[\s\u00a0\u202f]+/g, ' ');

const fresh = {
  amount: '1250000.00',
  currency: 'USD',
  rate: '1.25',
  rateDate: '2026-12-04',
  source: 'Synthetic FX feed',
  stale: false,
};
const base = { amount: '1000000.00', currency: 'EUR', state: 'verified', locale: 'en-US' };

test('toggletip is a named button with aria-expanded, aria-controls and an empty polite live region', async () => {
  await withModules(async (_c, Toggletip) => {
    const html = renderToStaticMarkup(
      React.createElement(Toggletip, { label: 'About the rate' }, 'Body text'),
    );
    assert.match(html, /<button[^>]*aria-label="About the rate"/);
    assert.match(html, /aria-expanded="false"/);
    const id = html.match(/aria-controls="([^"]+)"/)[1];
    assert.match(
      html,
      new RegExp(`id="${id.replace(/:/g, ':')}"[^>]*role="status"|role="status"[^>]*id="${id}"`),
    );
    assert.doesNotMatch(html, /Body text/);
    const open = renderToStaticMarkup(
      React.createElement(Toggletip, { label: 'About the rate', defaultOpen: true }, 'Body text'),
    );
    assert.match(open, /aria-expanded="true"/);
    assert.match(open, /Body text/);
  });
});

test('converted value always shows the own-currency figure and marks the conversion in text', async () => {
  await withModules(async (ConvertedValue) => {
    const html = renderToStaticMarkup(
      React.createElement(ConvertedValue, { ...base, conversion: fresh }),
    );
    assert.match(text(html), /EUR 1,000,000\.00/);
    assert.match(text(html), /USD 1,250,000\.00/);
    assert.match(
      text(html.replace(/aria-label="/, '> ')),
      /USD 1,250,000\.00 converted\. Show rate/,
    );
    assert.match(html, /data-conversion="converted"/);
    assert.doesNotMatch(html, /role="alert"/);
  });
});

test('no rate shows only the own currency and never a guessed rate', async () => {
  await withModules(async (ConvertedValue) => {
    const html = renderToStaticMarkup(
      React.createElement(ConvertedValue, {
        ...base,
        conversion: {
          ...fresh,
          amount: null,
          rate: null,
          rateDate: null,
          source: null,
          reason: 'no_rate',
        },
      }),
    );
    assert.match(text(html), /No conversion rate available/);
    assert.match(text(html), /EUR 1,000,000\.00/);
    assert.doesNotMatch(html, /USD\s[\d,]+\.\d/);
    assert.doesNotMatch(html, /<button/);
  });
});

test('disagreeing rates list every provider and never average', async () => {
  await withModules(async (ConvertedValue) => {
    const html = renderToStaticMarkup(
      React.createElement(ConvertedValue, {
        ...base,
        conversion: {
          ...fresh,
          amount: null,
          rate: null,
          source: null,
          reason: 'conflict',
          rates: [
            { rate: '1.25', source: 'Feed A', rateDate: '2026-12-04' },
            { rate: '1.31', source: 'Feed B', rateDate: '2026-12-04' },
          ],
        },
      }),
    );
    assert.match(text(html), /Rates disagree/);
    assert.match(text(html), /Feed A: 1\.25/);
    assert.match(text(html), /Feed B: 1\.31/);
    assert.doesNotMatch(html, /1\.28|1,280,000/);
  });
});

test('stale and FX-moved notes are neutral text, with exact differences', async () => {
  await withModules(async (ConvertedValue) => {
    const stale = renderToStaticMarkup(
      React.createElement(ConvertedValue, {
        ...base,
        conversion: { ...fresh, stale: true, rateDate: '2026-11-13' },
      }),
    );
    assert.match(text(stale), /Stale rate\./);
    assert.match(text(stale), /13 Nov 2026/);
    const moved = renderToStaticMarkup(
      React.createElement(ConvertedValue, {
        ...base,
        conversion: {
          ...fresh,
          reference: { rate: '1.10', rateDate: '2026-11-24', difference: '150000.00' },
        },
      }),
    );
    assert.match(text(moved), /FX moved \+USD 150,000\.00/);
    assert.match(text(moved), /priced at 1\.10 on 24 Nov 2026; now 1\.25/);
    assert.doesNotMatch(moved, /role="alert"|aria-invalid|data-tone="(danger|error)"/);
    const down = renderToStaticMarkup(
      React.createElement(ConvertedValue, {
        ...base,
        conversion: {
          ...fresh,
          reference: { rate: '1.30', rateDate: '2026-11-24', difference: '-50000.00' },
        },
      }),
    );
    assert.match(text(down), /FX moved −USD 50,000\.00/);
  });
});

test('null amount with no reason renders the no-rate state', async () => {
  await withModules(async (ConvertedValue) => {
    const html = renderToStaticMarkup(
      React.createElement(ConvertedValue, {
        ...base,
        conversion: { ...fresh, amount: null, rate: null, rateDate: null, source: null },
      }),
    );
    assert.match(html, /data-conversion="no-rate"/);
    assert.match(text(html), /No conversion rate available/);
    assert.doesNotMatch(html, /<button/);
  });
});

test('null rate or source shows "Not recorded" and never a dangling rate', async () => {
  await withModules(async (ConvertedValue) => {
    const html = renderToStaticMarkup(
      React.createElement(ConvertedValue, {
        ...base,
        defaultOpen: true,
        conversion: { ...fresh, rate: null, source: null },
      }),
    );
    assert.match(text(html), /RateNot recorded/);
    assert.match(text(html), /SourceNot recorded/);
    assert.doesNotMatch(text(html), /EUR 1 = USD/);
  });
});
