import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

test('change diff preserves exact decimals, provenance and fail-closed states', async () => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    const { ChangeDiff, changeDiffDelta, isChangeDiffMoney } = await server.ssrLoadModule(
      '/src/components/ChangeDiff.tsx',
    );
    const money = (amount, currency = 'USD') => ({ amount, currency });
    for (const [before, after, expected] of [
      ['9007199254740993.00000001', '9007199254740993.00000002', '+USD 0.00000001 · increase'],
      ['-2.5', '-1.50', '+USD 1.00 · increase'],
      ['0.000', '-0.001', '−USD 0.001 · decrease'],
      ['1.0', '1.00', '=USD 0.00 · unchanged'],
      ['0', '0', '=USD 0 · unchanged'],
      ['3', '1', '−USD 2 · decrease'],
    ])
      assert.equal(changeDiffDelta(money(before), money(after)), expected);
    assert.equal(changeDiffDelta(money('10', 'JPY'), money('12', 'JPY')), '+JPY 2 · increase');
    assert.equal(changeDiffDelta(money('1'), money('1', 'EUR')), null);
    for (const amount of [1, NaN, '1e5', 'Infinity', '', ' 1', '.5']) {
      assert.equal(isChangeDiffMoney(money(amount)), false);
      assert.equal(changeDiffDelta(money(amount), money('1')), null);
    }
    const item = {
      id: 'one',
      path: 'Location 1 › Building 1 › Value',
      label: 'Value',
      kind: 'value',
      before: money('9007199254740993.00000001'),
      after: money('9007199254740993.00000002'),
    };
    const render = (props = {}) =>
      renderToStaticMarkup(React.createElement(ChangeDiff, { changes: [item], ...props }));
    assert.match(render(), /USD 9007199254740993.00000001/);
    assert.match(render(), /USD 0.00000001/);
    assert.match(render({ changes: [{ ...item, before: null, after: 0 }] }), /Not provided/);
    assert.match(render({ changes: [{ ...item, before: false, after: true }] }), /false/);
    for (const props of [{ loading: true }, { error: 'Unavailable' }])
      assert.doesNotMatch(render(props), /9007199254740993/);
    const html = render({
      selectable: true,
      selectedIds: ['one'],
      onSelectionChange() {},
      changes: [
        {
          ...item,
          disabledReason: 'Rating lock',
          provenance: {
            actor: 'ai',
            acceptedBy: 'Synthetic reviewer',
            acceptedAt: '2026-12-05T09:00:00-05:00',
          },
          evidence: { label: 'Unsafe evidence', href: 'javascript:alert(1)' },
        },
      ],
    });
    assert.match(html, /disabled=""/);
    assert.doesNotMatch(html, /checked=""/);
    assert.match(html, /aria-describedby="[^"]+"/);
    assert.match(html, /AI-proposed/);
    assert.match(html, /Synthetic reviewer/);
    assert.match(html, /2026-12-05 14:00:00.000 UTC/);
    assert.doesNotMatch(html, /href="javascript:/);
    const detached = render({
      changes: [{ ...item, kind: 'removed', detached: true, after: undefined }],
    });
    assert.match(detached, /REMOVED FROM FORM/);
    assert.match(detached, /Detached, not deleted/);
    assert.match(detached, /Value kept \(detached\)/);
    assert.doesNotMatch(detached, /increase/);
    assert.match(
      render({
        formatValue: (path, value) =>
          typeof value === 'object' ? `${path}: exact` : String(value),
      }),
      /Value: exact/,
    );
  } finally {
    await server.close();
  }
});
