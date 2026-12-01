import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';
import { xdsThemes } from '../dist/palette.js';

// Load the component source through Vite SSR (as the other component tests do), so
// styled-components resolves the same way it does in a bundler.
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

const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255);
const luminance = (channels) => {
  const l = channels.map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return l[0] * 0.2126 + l[1] * 0.7152 + l[2] * 0.0722;
};
const contrast = (a, b) => {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

const rows = [
  { id: '10482', insured: 'Harborview Logistics LLC', ref: 'SUB-10482', updated: '23 Nov 2026' },
  { id: '10490', insured: null, ref: 'SUB-10490', updated: '22 Nov 2026', archived: true },
];
const columns = [
  {
    key: 'insured',
    header: 'Insured',
    render: (row) => row.insured ?? '—',
    href: (row) => `/underwriting/submissions/${row.id}`,
    linkLabel: (row) => (row.insured ? undefined : `Submission ${row.ref}, insured not set`),
    secondary: (row) => row.ref,
  },
  { key: 'updated', header: 'Last updated', sort: 'descending' },
];

test('DataTable fixed sort, link and two-line cells, muted rows and caption', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns,
        data: rows,
        caption: 'Submissions, sorted by last updated, newest first',
        rowTone: (row) => (row.archived ? 'muted' : 'default'),
        rowKey: (row) => row.id,
      }),
    );
    assert.match(
      html,
      /<caption[^>]*>Submissions, sorted by last updated, newest first<\/caption>/,
    );
    // Fixed order: aria-sort on a non-interactive th, glyph hidden, no button anywhere.
    assert.match(
      html,
      /<th[^>]*scope="col"[^>]*aria-sort="descending"[^>]*>Last updated<span[^>]*aria-hidden="true"[^>]*>▼<\/span><\/th>/,
    );
    assert.equal(html.match(/aria-sort=/g).length, 1);
    assert.doesNotMatch(html, /<button/);
    // One link per row, on the chosen cell only; rows are not click targets.
    assert.equal(html.match(/<a /g).length, 2);
    assert.match(
      html,
      /<a [^>]*href="\/underwriting\/submissions\/10482"[^>]*>Harborview Logistics LLC<\/a>/,
    );
    assert.match(
      html,
      /<a [^>]*href="\/underwriting\/submissions\/10490"[^>]*aria-label="Submission SUB-10490, insured not set"/,
    );
    assert.match(html, />SUB-10482<\/span>/);
    assert.match(html, /<tr[^>]*data-xds-row-tone="default"/);
    assert.match(html, /<tr[^>]*data-xds-row-tone="muted"/);
    assert.doesNotMatch(html, /role="table"/);
  }));

test('DataTable onSort renders a header button; captionRef makes the caption focusable', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns: [{ ...columns[1], onSort: () => {} }],
        data: rows,
        caption: 'Submissions',
        captionHidden: true,
        captionRef: () => {},
      }),
    );
    assert.match(
      html,
      /<th[^>]*aria-sort="descending"[^>]*><button type="button"[^>]*>Last updated/,
    );
    assert.match(html, /<caption[^>]*tabindex="-1"[^>]*>Submissions<\/caption>/);
  }));

test('DataTable skeleton, text loading and stacked layout', () =>
  withDataTable(({ DataTable }) => {
    const skeleton = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns,
        data: [],
        loading: true,
        skeletonRows: 8,
        loadingLabel: 'Loading submissions',
      }),
    );
    assert.match(skeleton, /<table[^>]*aria-busy="true"/);
    assert.equal(skeleton.match(/<tr[^>]*aria-hidden="true"/g).length, 8);
    assert.match(skeleton, /<caption[^>]*>Loading submissions<\/caption>/);
    assert.doesNotMatch(skeleton, /<a /);

    // Without skeletonRows the existing "Loading..." line is unchanged.
    const text = renderToStaticMarkup(
      React.createElement(DataTable, { columns, data: [], loading: true }),
    );
    assert.match(text, /role="status" aria-busy="true"[^>]*>Loading...<\/td>/);
    assert.doesNotMatch(text, /<table[^>]*aria-busy/);

    const stacked = renderToStaticMarkup(
      React.createElement(DataTable, { columns, data: rows, stacked: true }),
    );
    assert.match(stacked, /<table[^>]*role="table"/);
    assert.match(stacked, /<td[^>]*role="cell"[^>]*data-label="Insured"/);
    assert.match(stacked, /<th[^>]*role="columnheader"/);
  }));

test('DataTable legacy rows API is unchanged', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable, {
        rows: [{ id: '#SY-1', tranche: 'Senior', value: '1.00', status: 'ACTIVE' }],
      }),
    );
    assert.match(html, /Contract ID/);
    assert.match(html, /#SY-1/);
    assert.doesNotMatch(html, /aria-sort|<caption|data-xds-row-tone/);
  }));

test('muted row and secondary-line text meet 4.5:1 in light and dark themes', () => {
  for (const theme of Object.values(xdsThemes)) {
    const c = theme.colors;
    for (const bg of [
      'background',
      'surface',
      'surfacePanel',
      'surfaceContainer',
      'surfaceRaised',
    ]) {
      const ratio = contrast(rgb(c.onSurfaceVariant), rgb(c[bg]));
      assert.ok(ratio >= 4.5, `${theme.name} onSurfaceVariant on ${bg}: ${ratio.toFixed(2)}`);
    }
  }
});

test('table is positioned so the hidden "Actions" header label cannot escape a scroll wrapper (AIN-361)', async () => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    const { DataTable } = await server.ssrLoadModule('/src/components/DataTable.tsx');
    const { ServerStyleSheet } = await server.ssrLoadModule('styled-components');
    const sheet = new ServerStyleSheet();
    try {
      const html = renderToStaticMarkup(
        sheet.collectStyles(
          React.createElement(DataTable, {
            columns: [{ key: 'ref', header: 'Reference', render: (row) => row.ref }],
            data: [{ ref: 'SUB-10482' }],
            rowActions: () => React.createElement('button', { type: 'button' }, 'View'),
          }),
        ),
      );
      assert.match(html, /<span[^>]*>Actions<\/span>/);
      const tableClasses = html.match(/<table[^>]*class="([^"]+)"/)[1].split(/\s+/);
      const css = sheet.getStyleTags();
      const positioned = tableClasses.some((cls) =>
        new RegExp(`\\.${cls}\\{[^}]*position:relative`).test(css),
      );
      assert.ok(positioned, 'expected the <table> to have position: relative');
    } finally {
      sheet.seal();
    }
  } finally {
    await server.close();
  }
});

test('DataTable wraps non-stacked tables in a named scroll region (AIN-372)', () =>
  withDataTable(({ DataTable }) => {
    // Named by the caption through aria-labelledby.
    const captioned = renderToStaticMarkup(
      React.createElement(DataTable, { columns, data: rows, caption: 'Submissions' }),
    );
    const region = captioned.match(/^<div([^>]*)>/);
    assert.ok(region, 'expected the table to be wrapped in a <div>');
    assert.match(region[1], /role="region"/);
    // tabindex="0" is only added in the browser once the table overflows the region.
    assert.doesNotMatch(region[1], /tabindex/);
    const labelledBy = region[1].match(/aria-labelledby="([^"]+)"/)[1];
    assert.match(captioned, new RegExp(`<caption[^>]*id="${labelledBy}"[^>]*>Submissions`));

    // Without a caption, regionLabel names it.
    const labelled = renderToStaticMarkup(
      React.createElement(DataTable, { columns, data: rows, regionLabel: 'Bordereau lines' }),
    );
    assert.match(labelled, /^<div[^>]*role="region"[^>]*aria-label="Bordereau lines"/);

    // stacked="always" never scrolls sideways, so there is no region.
    const always = renderToStaticMarkup(
      React.createElement(DataTable, { columns, data: rows, stacked: 'always', caption: 'X' }),
    );
    assert.match(always, /^<table/);
    assert.doesNotMatch(always, /role="region"/);

    // stacked={true} is still a table from 600 px, so it keeps the region.
    const stacked = renderToStaticMarkup(
      React.createElement(DataTable, { columns, data: rows, stacked: true, caption: 'X' }),
    );
    assert.match(stacked, /^<div[^>]*role="region"/);

    // Legacy rows API: named "Contracts" by default, or by regionLabel.
    const legacyRow = { id: '#SY-1', tranche: 'Senior', value: '1.00', status: 'ACTIVE' };
    const legacy = renderToStaticMarkup(React.createElement(DataTable, { rows: [legacyRow] }));
    assert.match(legacy, /^<div[^>]*role="region"[^>]*aria-label="Contracts"/);
    const legacyNamed = renderToStaticMarkup(
      React.createElement(DataTable, { rows: [legacyRow], regionLabel: 'Tranches' }),
    );
    assert.match(legacyNamed, /aria-label="Tranches"/);
  }));

// AIN-451: column groups, row headers, cell colSpan, group footers and the highlight tone.
const ledgerRows = [
  { currency: 'USD', sc: 4, sp: '1,240,000.00', pc: 3, pp: '986,512.40' },
  { currency: 'GBP', sc: 1, sp: '75,000.00', changed: true },
];
const ledgerColumns = [
  { key: 'currency', header: 'Currency', rowHeader: true },
  { key: 'sc', header: 'Submissions', align: 'right' },
  { key: 'sp', header: 'Premium', align: 'right' },
  {
    key: 'pc',
    header: 'Submissions',
    align: 'right',
    render: (row) => row.pc ?? 'No open submissions',
    colSpan: (row) => (row.pc === undefined ? 2 : undefined),
  },
  { key: 'pp', header: 'Premium', align: 'right' },
];
const ledgerGroups = [
  { key: 's', header: 'Not priced yet', columns: ['sc', 'sp'], footer: 'Excludes 2 closed' },
  { key: 'p', header: 'Priced', columns: ['pc', 'pp'] },
];

test('DataTable columnGroups: colgroups, scope=colgroup headers, row headers, colSpan, tfoot', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns: ledgerColumns,
        columnGroups: ledgerGroups,
        data: ledgerRows,
        caption: 'Open pipeline premium',
        rowKey: (row) => row.currency,
        rowTone: (row) => (row.changed ? 'highlight' : 'default'),
      }),
    );
    // One <colgroup> per run of columns, in column order.
    assert.deepEqual(
      [...html.matchAll(/<colgroup span="(\d+)"/g)].map((m) => m[1]),
      ['1', '2', '2'],
    );
    assert.match(
      html,
      /<td colSpan="1"[^>]*><\/td><th[^>]*scope="colgroup" colSpan="2"[^>]*>Not priced yet<\/th>/,
    );
    assert.match(html, /<th[^>]*scope="colgroup" colSpan="2"[^>]*>Priced<\/th>/);
    // Column headers stay in their own row.
    assert.equal(html.match(/scope="col"/g).length, 5);
    // Currency cells are row headers.
    assert.match(html, /<th[^>]*scope="row"[^>]*>USD<\/th>/);
    assert.match(html, /<th[^>]*scope="row"[^>]*>GBP<\/th>/);
    // GBP has no priced business: one cell spans the basis, and the next column is skipped.
    assert.match(html, /<td[^>]*colSpan="2"[^>]*>No open submissions<\/td><\/tr>/);
    const gbpRow = html.split('data-xds-row-tone="highlight"')[1].split('</tr>')[0];
    assert.equal(gbpRow.match(/<t[dh][ >]/g).length, 4);
    // Footer row in tfoot, under its group only.
    assert.match(html, /<tfoot>.*<td colSpan="2"[^>]*>Excludes 2 closed<\/td>.*<\/tfoot>/);
  }));

test('DataTable columnGroups: stacked labels are "group · column"; no footer while loading', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns: ledgerColumns,
        columnGroups: ledgerGroups,
        data: ledgerRows,
        stacked: true,
      }),
    );
    assert.match(html, /data-label="Not priced yet · Submissions"/);
    assert.match(html, /role="rowheader"[^>]*scope="row"/);
    // A cell spanning the whole group is labelled by the group alone.
    assert.match(html, /colSpan="2" data-label="Priced"/);
    const loading = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns: ledgerColumns,
        columnGroups: ledgerGroups,
        data: [],
        loading: true,
        skeletonRows: 2,
      }),
    );
    assert.doesNotMatch(loading, /<tfoot/);
    assert.match(loading, /scope="colgroup"/);
  }));

test('DataTable without columnGroups renders no colgroup, group row or tfoot', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable, { columns: ledgerColumns.slice(0, 3), data: ledgerRows }),
    );
    assert.doesNotMatch(html, /<colgroup|scope="colgroup"|<tfoot/);
  }));

test('highlight row tone: text and its outline edge contrast on surface-container-high', () => {
  for (const [name, theme] of Object.entries(xdsThemes)) {
    const c = theme.colors;
    const fill = rgb(c.surfaceContainerHigh);
    const text = contrast(rgb(c.textPrimary), fill);
    const edge = contrast(rgb(c.outline), fill);
    assert.ok(text >= 4.5, `${name}: text ${text.toFixed(2)}:1`);
    assert.ok(edge >= 3, `${name}: outline edge ${edge.toFixed(2)}:1`);
  }
});

// AIN-451, Design Review 11684 must-fix 1–2: the rule between groups and group alignment.
test('DataTable columnGroups: group-start marker on every row after the first group; heads and footers align', () =>
  withDataTable(({ DataTable }) => {
    const render = (groups, extra = {}) =>
      renderToStaticMarkup(
        React.createElement(DataTable, {
          columns: ledgerColumns,
          columnGroups: groups,
          data: ledgerRows,
          caption: 'Open pipeline premium',
          rowKey: (row) => row.currency,
          ...extra,
        }),
      );
    const withFooters = ledgerGroups.map((g) => ({ ...g, footer: `${g.header} footer` }));
    const html = render(withFooters);
    // Group head row, column head row, 2 body rows and the footer row: one marker each,
    // all on the first cell of the second group (never on the first group).
    assert.equal(html.match(/data-xds-group-start=""/g).length, 5);
    assert.match(html, /<th[^>]*scope="colgroup"[^>]*data-xds-group-start=""[^>]*>Priced<\/th>/);
    assert.doesNotMatch(
      html,
      /<th[^>]*scope="colgroup"[^>]*data-xds-group-start=""[^>]*>Not priced yet<\/th>/,
    );
    // The GBP cell spanning the Priced basis still starts the group.
    assert.match(html, /<td[^>]*colSpan="2"[^>]*data-xds-group-start=""[^>]*>No open submissions/);
    // Skeleton rows carry the marker too.
    const skeleton = render(withFooters, { data: [], loading: true, skeletonRows: 2 });
    assert.equal(skeleton.match(/data-xds-group-start=""/g).length, 4);
    // Without groups there is no marker.
    assert.doesNotMatch(
      renderToStaticMarkup(
        React.createElement(DataTable, { columns: ledgerColumns, data: ledgerRows }),
      ),
      /data-xds-group-start/,
    );
  }));
