import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

// Load the component source through Vite SSR (as the other component tests do), so
// styled-components resolves the same way it does in a bundler.
const withRecordList = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/RecordList.tsx'));
  } finally {
    await server.close();
  }
};

const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const refs = (html, attr) =>
  [...html.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))].flatMap((m) => m[1].split(' '));
const noop = () => {};

const rows = [
  {
    rowId: 'a1',
    label: 'Location 1',
    sublabel: '14 Harbour Road',
    holdsData: true,
    status: { kind: 'complete' },
  },
  { rowId: 'b7', label: 'Location 3', holdsData: true, status: { kind: 'issues', count: 2 } },
];

const render = (RecordList, props = {}) =>
  renderToStaticMarkup(
    React.createElement(RecordList, {
      id: 'locations',
      title: 'Locations',
      itemNoun: 'location',
      rows,
      expandedRowIds: [],
      onToggleRow: noop,
      renderRow: (rowId) => React.createElement('input', { id: `${rowId}-name` }),
      onAdd: noop,
      onRemove: noop,
      onMove: noop,
      minItems: 1,
      maxItems: 50,
      toastPosition: 'inline',
      ...props,
    }),
  );

test('heading level steps with depth and the group is labelled by it', async () => {
  await withRecordList(async ({ default: RecordList }) => {
    for (const [depth, level] of [
      [1, 3],
      [2, 4],
      [3, 5],
    ]) {
      const html = render(RecordList, { depth, path: 'Location 2 › Buildings' });
      assert.match(html, new RegExp(`<h${level}[^>]*id="locations-heading"`));
      assert.match(html, /role="group"[^>]*aria-labelledby="locations-heading"/);
      if (depth > 1) assert.match(html, new RegExp(`Level ${depth} of 3`));
      else assert.doesNotMatch(html, /Level 1 of 3/);
    }
  });
});

test('every aria-describedby / aria-labelledby / aria-controls points to a real id', async () => {
  await withRecordList(async ({ default: RecordList }) => {
    for (const props of [
      {},
      { maxItems: 2, minItemsError: 'Add at least 1 location to save v4.' },
      { readOnly: true, readOnlyReason: 'Read-only: v3 was submitted.' },
      { depth: 3 },
      { errors: [{ pathLabel: 'Location 1', message: 'Fix', target: ['a1', 'a1-name'] }] },
    ]) {
      const html = render(RecordList, props);
      const present = ids(html);
      for (const attr of ['aria-describedby', 'aria-labelledby', 'aria-controls']) {
        for (const ref of refs(html, attr))
          assert.ok(present.has(ref), `${attr} → missing #${ref}`);
      }
    }
  });
});

test('status is text and counts are shown up front', async () => {
  await withRecordList(async ({ default: RecordList, recordListCountText }) => {
    const html = render(RecordList);
    assert.match(html, /Complete/);
    assert.match(html, /2 issues/);
    assert.match(html, /2 of up to 50 · at least 1/);
    assert.equal(recordListCountText(3, 1, 50), '3 of up to 50 · at least 1');
    assert.equal(recordListCountText(3), '3');
    assert.equal(recordListCountText(0, 0, 10), '0 of up to 10');
  });
});

test('at max, Add stays focusable with aria-disabled and its reason', async () => {
  await withRecordList(async ({ default: RecordList }) => {
    const html = render(RecordList, { maxItems: 2 });
    assert.match(
      html,
      /aria-disabled="true"[^>]*aria-describedby="locations-add-reason"|aria-describedby="locations-add-reason"[^>]*aria-disabled="true"/,
    );
    assert.match(html, /This list holds up to 2 locations \(set in the shape\)/);
  });
});

test('read-only has no handles, menus or Add, and rows still have their disclosure', async () => {
  await withRecordList(async ({ default: RecordList }) => {
    const html = render(RecordList, { readOnly: true, readOnlyReason: 'Read-only.' });
    assert.doesNotMatch(html, /Reorder Location/);
    assert.doesNotMatch(html, /aria-haspopup="menu"/);
    assert.doesNotMatch(html, /Add location/);
    assert.match(html, /aria-expanded="false"[^>]*aria-controls="locations-row-a1-body"/);
  });
});

test('labels come from the caller; formatRecordItemLabel fills stable templates', async () => {
  await withRecordList(async ({ default: RecordList, formatRecordItemLabel }) => {
    const html = render(RecordList);
    // Location 3 stays Location 3 at index 1: nothing is derived from position.
    assert.match(html, /Location 3/);
    assert.doesNotMatch(html, /Location 2/);
    assert.equal(formatRecordItemLabel('Location {seq}', { seq: 4 }), 'Location 4');
    assert.equal(formatRecordItemLabel('Loc {locationNumber}', { locationNumber: '07' }), 'Loc 07');
    assert.equal(formatRecordItemLabel('Loc {locationNumber}', {}), 'Loc {locationNumber}');
  });
});
