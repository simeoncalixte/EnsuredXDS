// AIN-603 acceptance (Test Agent): DataTable rowSelection must render eligible ids only when
// `selectedIds` holds a stale id for a row that is no longer selectable (AC1, AC3, AC4).
// Interaction (AC2) is covered by src/stories/acceptance/AIN-603.stories.tsx.
//
// Run: node --test --test-concurrency=1 tests/acceptance/AIN-603/
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const withDataTable = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/DataTable.tsx'));
  } finally {
    await server.close();
  }
};

const REASON = 'Quote expired 30 Nov 2026; request a re-quote';
const lines = [
  { id: 'L1', line: 'Property', status: 'Quoted' },
  { id: 'L2', line: 'Marine cargo', status: 'Quoted' },
  { id: 'L3', line: 'Terrorism', status: 'Quoted' },
  // Picked while quoted, then expired: its id is still in the consumer's selectedIds.
  { id: 'L4', line: 'Political violence', status: 'Expired' },
];
const columns = [
  { key: 'line', header: 'Line', rowHeader: true, render: (r) => r.line },
  { key: 'status', header: 'Status', render: (r) => r.status },
];

const render = (DataTable, selectedIds, onChange = () => {}) =>
  renderToStaticMarkup(
    React.createElement(DataTable, {
      columns,
      data: lines,
      rowKey: (r) => r.id,
      caption: 'Lines on quote v2',
      rowSelection: {
        selectedIds,
        onChange,
        rowId: (r) => r.id,
        rowLabel: (r) => r.line,
        legend: 'Lines to bind on quote v2',
        selectAllLabel: 'Select all 3 eligible lines',
        isSelectable: (r) =>
          r.status === 'Expired' ? { selectable: false, reason: REASON } : true,
      },
    }),
  );

/** The opening tag of the body row whose row header is `line`. */
const rowTag = (html, line) => {
  const at = html.indexOf(`>${line}<`);
  assert.ok(at > 0, `row "${line}" is rendered`);
  const open = html.lastIndexOf('<tr', at);
  assert.ok(open >= 0, `row "${line}" sits in a <tr>`);
  return html.slice(open, html.indexOf('>', open) + 1);
};

/** Each <input type="checkbox"> tag inside the row whose header is `line`. */
const rowCheckbox = (html, line) => {
  const at = html.indexOf(`>${line}<`);
  const open = html.lastIndexOf('<tr', at);
  const close = html.indexOf('</tr>', at);
  const row = html.slice(open, close);
  const boxes = row.match(/<input[^>]*type="checkbox"[^>]*>/g) ?? [];
  assert.equal(boxes.length, 1, `row "${line}" has one checkbox`);
  return boxes[0];
};

test('AIN-603 AC1/AC4: a stale expired id in selectedIds does not mark its row selected', () =>
  withDataTable(({ DataTable }) => {
    let emitted = 0;
    const html = render(DataTable, ['L4', 'L1'], () => emitted++);
    assert.doesNotMatch(rowTag(html, 'Political violence'), /data-xds-selected/);
    assert.match(rowTag(html, 'Property'), /data-xds-selected/);
    assert.doesNotMatch(rowTag(html, 'Marine cargo'), /data-xds-selected/);
    assert.equal((html.match(/data-xds-selected/g) ?? []).length, 1);

    const expired = rowCheckbox(html, 'Political violence');
    assert.match(expired, /disabled/);
    assert.doesNotMatch(expired, /checked/);
    assert.match(expired, /aria-describedby="[^"]+"/);
    assert.ok(html.includes(REASON), 'the reason is rendered as visible text');
    assert.match(rowCheckbox(html, 'Property'), /checked/);
    assert.equal(emitted, 0, 'rendering never calls onChange');
  }));

test('AIN-603 AC3/AC4: "N of M selected" excludes the stale ineligible id', () =>
  withDataTable(({ DataTable }) => {
    assert.match(render(DataTable, ['L4', 'L1']), />1 of 3 selected</);
    assert.match(render(DataTable, ['L4']), />0 of 3 selected</);
    assert.match(render(DataTable, ['L4', 'GONE', 'L1', 'L2', 'L3']), />3 of 3 selected</);
  }));

test('AIN-603 AC1/AC4: an id for a row that is no longer on the table marks nothing', () =>
  withDataTable(({ DataTable }) => {
    const html = render(DataTable, ['GONE', 'L4']);
    assert.equal((html.match(/data-xds-selected/g) ?? []).length, 0);
    for (const line of ['Property', 'Marine cargo', 'Terrorism']) {
      assert.doesNotMatch(rowCheckbox(html, line), /checked/);
    }
  }));
