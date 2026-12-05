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

test('DataTable pairSelection: native radio groups per column, names, non-selectable reason (AIN-393)', () =>
  withDataTable(({ DataTable }) => {
    const data = [
      { id: 'v3', version: 'v3' },
      { id: 'v2', version: 'v2', abandoned: true },
      { id: 'v1', version: 'v1' },
    ];
    const html = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns: [{ key: 'version', header: 'Version' }],
        data,
        caption: 'Versions',
        pairSelection: {
          fromId: 'v1',
          toId: 'v3',
          onChange: () => {},
          rowLabel: (row) => row.version,
          isSelectable: (row) =>
            row.abandoned ? { selectable: false, reason: 'abandoned draft' } : true,
          legend: 'Choose two versions to compare',
        },
      }),
    );
    const radios = [...html.matchAll(/<input[^>]*type="radio"[^>]*>/g)].map((m) => m[0]);
    assert.equal(radios.length, 4, 'two selectable rows × two columns');
    const names = radios.map((r) => r.match(/name="([^"]+)"/)[1]);
    assert.equal(new Set(names).size, 2, 'one shared name per column');
    assert.ok(radios.some((r) => /aria-label="Compare from v1"/.test(r) && /checked/.test(r)));
    assert.ok(radios.some((r) => /aria-label="Compare to v3"/.test(r) && /checked/.test(r)));
    assert.doesNotMatch(html, /Compare from v2/);
    assert.match(html, /v2: abandoned draft/);
    // aria-describedby points at a real id inside the caption.
    const describedBy = radios[0].match(/aria-describedby="([^"]+)"/)[1];
    assert.match(html, new RegExp(`id="${describedBy}"[^>]*>Choose two versions to compare<`));
    assert.match(html, /<th[^>]*scope="col"[^>]*>From<\/th><th[^>]*scope="col"[^>]*>To<\/th>/);
    assert.equal((html.match(/data-xds-pair="selected"/g) ?? []).length, 2);
  }));

test('DataTable rowDividerBefore: one spanning, non-interactive row before the matching row (AIN-393)', () =>
  withDataTable(({ DataTable }) => {
    const data = [{ id: 'b' }, { id: 'a' }];
    const columns = [
      { key: 'id', header: 'Id' },
      { key: 'x', header: 'X', render: () => 'x' },
    ];
    const html = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns,
        data,
        rowKey: (row) => row.id,
        rowActions: () => 'act',
        pairSelection: { onChange: () => {}, rowLabel: (row) => row.id },
        rowDividerBefore: (row) => (row.id === 'a' ? 'Form changed' : null),
      }),
    );
    const dividers = html.match(/<tr data-xds-row-divider="">.*?<\/tr>/g) ?? [];
    assert.equal(dividers.length, 1);
    // 2 pair columns + 2 data columns + actions = 5.
    assert.match(dividers[0], /<td[^>]*colSpan="5"[^>]*><span[^>]*>Form changed<\/span><\/td>/i);
    assert.doesNotMatch(dividers[0], /<input|<button|tabindex/);
    assert.ok(html.indexOf('Form changed') < html.indexOf('Compare from a'));
    assert.ok(html.indexOf('Form changed') > html.indexOf('Compare from b'));

    // Without the props, output has no pair columns or dividers.
    const plain = renderToStaticMarkup(React.createElement(DataTable, { columns, data }));
    assert.doesNotMatch(plain, /type="radio"|data-xds-row-divider/);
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

// Merge regression (AIN-393 × AIN-451): the two pair columns sit outside every column group, so
// the grouped header row, the colgroups and the footer each start with a 2-column spacer, and
// group-break rows span every column.
test('DataTable pairSelection with columnGroups: pair spacers keep every row the same width', () =>
  withDataTable(({ DataTable }) => {
    const html = renderToStaticMarkup(
      React.createElement(DataTable, {
        columns: ledgerColumns,
        columnGroups: ledgerGroups,
        data: ledgerRows,
        rowKey: (row) => row.currency,
        rowDividerBefore: (_row, index) => (index === 1 ? 'Sterling book' : undefined),
        pairSelection: {
          fromId: 'GBP',
          toId: 'USD',
          onChange: () => {},
          rowLabel: (row) => row.currency,
        },
      }),
    );
    const colgroups = [...html.matchAll(/<colgroup span="(\d+)"/g)].map((m) => Number(m[1]));
    assert.deepEqual(colgroups, [2, 1, 2, 2], 'pair colgroup, ungrouped currency, two bases');

    const groupRow = html.match(/<tr[^>]*data-xds-group-row=""[^>]*>(.*?)<\/tr>/)[1];
    assert.match(groupRow, /^<td[^>]*colSpan="2"[^>]*data-xds-pair-spacer=""/i);
    const spans = (row) =>
      [...row.matchAll(/<t[hd]\b[^>]*?>/g)].reduce((sum, [cell]) => {
        const span = cell.match(/colSpan="(\d+)"/i);
        return sum + (span ? Number(span[1]) : 1);
      }, 0);
    assert.equal(spans(groupRow), 7, 'group row covers 2 pair + 5 data columns');

    const footRow = html.match(/<tfoot[^>]*>.*?<tr[^>]*>(.*?)<\/tr>/)[1];
    assert.match(footRow, /^<td[^>]*colSpan="2"[^>]*data-xds-pair-spacer=""/i);
    assert.equal(spans(footRow), 7, 'footer covers every column');

    const divider = html.match(/<tr[^>]*data-xds-row-divider=""[^>]*>(.*?)<\/tr>/)[1];
    assert.match(divider, /colSpan="7"/i);
    assert.match(divider, /Sterling book/);

    const bodyRows = [...html.matchAll(/<tr[^>]*data-xds-row-tone[^>]*>(.*?)<\/tr>/g)].map(
      (m) => m[1],
    );
    assert.equal(bodyRows.length, 2);
    for (const row of bodyRows)
      assert.equal(spans(row), 7, 'pair cells + data cells (with colSpan)');
    // The group rule lands on the first column of the second basis (6th cell), not on a pair cell.
    const firstCells = [...bodyRows[0].matchAll(/<t[hd]\b[^>]*?>/g)].map(([cell]) => cell);
    assert.deepEqual(
      firstCells
        .map((cell, index) => (cell.includes('data-xds-group-start') ? index : -1))
        .filter((i) => i >= 0),
      [5],
    );
    assert.match(firstCells[0], /data-xds-pair-cell="from"/);
    assert.match(firstCells[1], /data-xds-pair-cell="to"/);
  }));
