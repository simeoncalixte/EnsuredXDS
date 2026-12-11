// AIN-604 acceptance (Test Agent): the rowSelection reason id must be a single valid IDREF for any
// rowId and must not collide within a table or across two tables with the same rowIds.
// Browser accessible-description checks are in src/stories/acceptance/AIN-604.stories.tsx.
//
// Run: node --test --test-concurrency=1 tests/acceptance/AIN-604/*.test.mjs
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

const ROW_IDS = ['a b', 'a_b', 'a%20b', 'a-b', 'x#1', 'q"uote', "q'uote", 'é ü', ' lead\ttab\n'];

const table = (DataTable, ids, prefix = '') =>
  React.createElement(DataTable, {
    columns: [
      { key: 'id', header: 'Line', rowHeader: true, render: (r) => `${prefix}line ${r.n}` },
    ],
    data: ids.map((id, n) => ({ id, n })),
    rowKey: (r) => String(r.n),
    caption: `${prefix}lines`,
    rowSelection: {
      selectedIds: [],
      onChange: () => {},
      rowId: (r) => r.id,
      rowLabel: (r) => `${prefix}line ${r.n}`,
      legend: `${prefix}lines`,
      isSelectable: (r) => ({ selectable: false, reason: `${prefix}reason ${r.n}` }),
    },
  });

const unescape = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<');
const attrs = (html, name) =>
  Array.from(html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g')), (m) => unescape(m[1]));

/** Map each aria-describedby on a checkbox to the text of the element with that id. */
const describedReasons = (html) => {
  const out = [];
  for (const m of html.matchAll(/<input[^>]*aria-describedby="([^"]*)"[^>]*>/g)) {
    const ref = unescape(m[1]);
    out.push(ref);
  }
  return out;
};

test('AIN-604 AC1: every reason id is a single IDREF token, for any rowId', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(table(DataTable, ROW_IDS));
    const refs = describedReasons(html);
    assert.equal(refs.length, ROW_IDS.length, 'each not-selectable row has a described checkbox');
    for (const ref of refs) {
      assert.ok(ref.length > 0);
      assert.doesNotMatch(ref, /\s/, `"${ref}" must not contain whitespace (one IDREF token)`);
    }
    const ids = attrs(html, 'id');
    for (const ref of refs) assert.ok(ids.includes(ref), `aria-describedby "${ref}" resolves`);
  }));

test('AIN-604 AC1/AC2: each checkbox points at its own reason; distinct rowIds never share an id', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(table(DataTable, ROW_IDS));
    const refs = describedReasons(html);
    assert.equal(new Set(refs).size, ROW_IDS.length, 'no two rowIds map to the same DOM id');
    refs.forEach((ref, n) => {
      const esc = ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const target = html.match(new RegExp(`id="${esc}"[^>]*>([^<]*)<`));
      assert.ok(target, `element with id "${ref}" exists`);
      assert.equal(
        target[1],
        `reason ${n}`,
        `row ${n} (${JSON.stringify(ROW_IDS[n])}) reads its own reason`,
      );
    });
  }));

test('AIN-604 AC1: two tables with the same rowIds on one page produce no duplicate ids', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        table(DataTable, ROW_IDS, 'v3 '),
        table(DataTable, ROW_IDS, 'v4 '),
      ),
    );
    const ids = attrs(html, 'id');
    const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
    assert.deepEqual(dupes, [], 'no id attribute repeats across the two tables');
    assert.equal(describedReasons(html).length, ROW_IDS.length * 2);
  }));
