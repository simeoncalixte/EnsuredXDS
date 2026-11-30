import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

// Load the component source through Vite SSR (as the other component tests do), so
// styled-components resolves the same way it does in a bundler.
const withModule = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/EditableTable.tsx'));
  } finally {
    await server.close();
  }
};

const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const refs = (html, attr) =>
  [...html.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))].flatMap((m) => m[1].split(' '));

const columns = [
  { key: 'building', label: 'Building', type: 'text', required: true },
  { key: 'yearBuilt', label: 'Year built', type: 'integer' },
  { key: 'value', label: 'Building value', type: 'currency', additive: true },
  { key: 'perPeril', label: 'Sum insured', type: 'currency' },
];
const rows = [
  {
    rowId: 'a',
    rowNumber: 1,
    label: 'A',
    currency: 'USD',
    holdsData: true,
    cells: { building: 'A', yearBuilt: '1998', value: '18400000.00', perPeril: '1.00' },
  },
  {
    rowId: 'b',
    rowNumber: 2,
    label: 'B',
    currency: 'USD',
    holdsData: true,
    cells: { building: 'B', yearBuilt: '2031', value: '0.10', perPeril: '1.00' },
  },
  {
    rowId: 'c',
    rowNumber: 3,
    label: 'C',
    currency: 'JPY',
    holdsData: true,
    cells: { building: 'C', value: '1240000000', perPeril: '5' },
  },
];

test('sumDecimalStrings is exact (no float drift) and keeps the largest scale', async () => {
  await withModule(({ sumDecimalStrings }) => {
    assert.equal(sumDecimalStrings(['0.1', '0.2']), '0.3');
    assert.equal(sumDecimalStrings(['9007199254740993.25', '0.75']), '9007199254740994.00');
    assert.equal(sumDecimalStrings(['3220500.50', '6150000.00', '410000.00']), '9780500.50');
    assert.equal(sumDecimalStrings(['-1.5', '1']), '-0.5');
    assert.equal(sumDecimalStrings(['abc', null, '2']), '2');
  });
});

test('formatDecimalString pads to minor units and never rounds', async () => {
  await withModule(({ formatDecimalString, editableTableMinorUnits, decimalRefusalText }) => {
    assert.equal(formatDecimalString('3220500.5', 2), '3,220,500.50');
    assert.equal(formatDecimalString('1240000000', 0), '1,240,000,000');
    assert.equal(formatDecimalString('1.005', 2), '1.005');
    assert.equal(editableTableMinorUnits('JPY'), 0);
    assert.equal(editableTableMinorUnits('USD'), 2);
    assert.equal(editableTableMinorUnits('BHD'), 3);
    assert.equal(editableTableMinorUnits('USD', { USD: 4 }), 4);
    assert.equal(
      decimalRefusalText('USD', '3220500.505', 2),
      'USD has 2 decimal places. Enter 3,220,500.50 or 3,220,500.51. We never round for you.',
    );
    assert.equal(
      decimalRefusalText('JPY', '480000.', 0),
      'JPY has 0 decimal places. Enter 480,000 or 480,001. We never round for you.',
    );
  });
});

test('totals: additive columns only, one subtotal per ISO currency (PM 11324)', async () => {
  await withModule(({ editableTableTotals }) => {
    const totals = editableTableTotals(columns, rows);
    assert.deepEqual(totals, [
      { currency: 'USD', rowCount: 2, sums: { value: '18400000.10' } },
      { currency: 'JPY', rowCount: 1, sums: { value: '1240000000' } },
    ]);
    // A non-additive column never appears, and nothing is summed across currencies.
    assert.ok(totals.every((t) => !('perPeril' in t.sums)));
  });
});

test('currencySource resolves the ISO code from the row, a field or the cell', async () => {
  await withModule(({ resolveCurrencyCell, editableTableTotals }) => {
    const row = {
      rowId: 'x',
      currency: 'USD',
      holdsData: true,
      cells: { ccy: 'EUR', amt: '5.00', own: { amount: '7', currency: 'GBP' } },
    };
    assert.deepEqual(resolveCurrencyCell(row, 'amt'), { amount: '5.00', currency: 'USD' });
    assert.deepEqual(resolveCurrencyCell(row, 'amt', { field: 'ccy' }), {
      amount: '5.00',
      currency: 'EUR',
    });
    assert.deepEqual(resolveCurrencyCell(row, 'own', 'cell'), { amount: '7', currency: 'GBP' });
    assert.equal(resolveCurrencyCell({ ...row, currency: undefined }, 'amt'), null);
    const cellCols = [{ key: 'own', label: 'Premium', type: 'currency', additive: true }];
    const mixed = [
      { rowId: '1', holdsData: true, cells: { own: { amount: '1.10', currency: 'GBP' } } },
      { rowId: '2', holdsData: true, cells: { own: { amount: '2.20', currency: 'USD' } } },
      { rowId: '3', holdsData: true, cells: { own: { amount: '3.30', currency: 'GBP' } } },
    ];
    assert.deepEqual(
      editableTableTotals(cellCols, mixed, 'cell').map((t) => [t.currency, t.sums.own, t.rowCount]),
      [
        ['GBP', '4.40', 2],
        ['USD', '2.20', 1],
      ],
    );
  });
});

test('grid markup: one tab stop, named cells, describedby points to real ids', async () => {
  await withModule(({ EditableTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(EditableTable, {
        id: 'sov',
        title: 'Buildings schedule',
        description: 'One row per building.',
        columns,
        rows,
        cellErrors: [{ rowId: 'b', key: 'yearBuilt', message: '2031 is in the future.' }],
        onCellCommit: () => null,
        onAddRow: () => {},
        onRemoveRow: () => {},
        emptyText: 'No buildings yet.',
      }),
    );
    assert.match(html, /role="grid"/);
    assert.equal((html.match(/tabindex="0"/g) ?? []).length, 1);
    assert.match(html, /aria-label="Building, row 1, A: A"/);
    assert.match(html, /aria-invalid="true"/);
    assert.match(html, /Row 2 · Year built: 2031 is in the future\./);
    const known = ids(html);
    for (const ref of [...refs(html, 'aria-describedby'), ...refs(html, 'aria-labelledby')]) {
      assert.ok(known.has(ref), `aria reference ${ref} has no element`);
    }
    // Should-fix 2: no field-type jargon in the column heads.
    assert.doesNotMatch(html, />(text|integer|currency|boolean)( ·|<)/);
    assert.match(html, /Total · USD · 2 rows/);
    assert.doesNotMatch(html, /Total · JPY[^<]*USD/);
  });
});

test('read-only renders a plain table: no grid, no tab stops in cells, no actions', async () => {
  await withModule(({ EditableTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(EditableTable, {
        id: 'sov',
        title: 'Buildings schedule',
        columns,
        rows,
        readOnly: true,
        readOnlyReason: 'Read-only: v3 was submitted.',
        onCellCommit: () => null,
        onRemoveRow: () => {},
        emptyText: 'None',
      }),
    );
    assert.doesNotMatch(html, /role="grid"/);
    assert.doesNotMatch(html, /role="gridcell"/);
    assert.doesNotMatch(html, /Actions for/);
    assert.match(html, /Read-only: v3 was submitted\./);
    assert.match(
      html,
      /role="region"[^>]*aria-label="Buildings schedule, scrollable table"|aria-label="Buildings schedule, scrollable table"[^>]*role="region"/,
    );
  });
});
