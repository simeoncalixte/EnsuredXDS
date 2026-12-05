import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const withUnsupportedField = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/UnsupportedField.tsx'));
  } finally {
    await server.close();
  }
};

const render = (UnsupportedField, rows) =>
  renderToStaticMarkup(
    React.createElement(UnsupportedField, {
      label: 'Records',
      path: 'a.b',
      componentRef: 'xds.unknown',
      reason: 'unknown-ref',
      value: rows,
    }),
  );

test('numeric column cells use the shared exact-decimal formatter', async () => {
  await withUnsupportedField(({ UnsupportedField }) => {
    const html = render(UnsupportedField, [{ tiv: 18500000 }, { tiv: '6200000.50' }]);
    assert.match(html, />18,500,000</);
    assert.match(html, />6,200,000\.50</);
    // no currency code or symbol is guessed or added
    assert.doesNotMatch(html, /USD|CAD|EUR|GBP|\$|€|£/);
  });
});

test('identifiers and leading-zero codes are left as stored', async () => {
  await withUnsupportedField(({ UnsupportedField }) => {
    const html = render(UnsupportedField, [{ code: '02134' }, { code: 'L-001' }]);
    assert.match(html, />02134</);
    assert.match(html, />L-001</);
    assert.doesNotMatch(html, /02,134/);
  });
});
