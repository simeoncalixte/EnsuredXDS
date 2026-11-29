import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

// Load the component source through Vite SSR (as the other component tests do), so
// styled-components resolves the same way it does in a bundler.
const withFieldGroup = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/FieldGroup.tsx'));
  } finally {
    await server.close();
  }
};

const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const describedByIds = (html) =>
  [...html.matchAll(/aria-describedby="([^"]+)"/g)].flatMap((m) => m[1].split(' '));

test('renders a fieldset whose first child is the legend', async () => {
  await withFieldGroup(async ({ default: FieldGroup }) => {
    const html = renderToStaticMarkup(
      React.createElement(FieldGroup, { legend: 'Construction' }, 'fields'),
    );
    assert.match(html, /^<fieldset[^>]*><legend[^>]*><span>Construction<\/span>/);
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /data-xds-depth="1"/);
    assert.doesNotMatch(html, /data-xds-readonly/);
    assert.doesNotMatch(html, /aria-describedby/);
  });
});

test('description is linked with aria-describedby to a real id', async () => {
  await withFieldGroup(async ({ default: FieldGroup }) => {
    const html = renderToStaticMarkup(
      React.createElement(
        FieldGroup,
        { legend: 'Construction', description: 'ISO class drives the rating factor.' },
        'fields',
      ),
    );
    const refs = describedByIds(html);
    assert.equal(refs.length, 1);
    for (const ref of refs) assert.ok(ids(html).has(ref), `missing id ${ref}`);
    assert.match(html, /ISO class drives the rating factor\./);
  });
});

test('an explicit id prefixes the description id', async () => {
  await withFieldGroup(async ({ default: FieldGroup }) => {
    const html = renderToStaticMarkup(
      React.createElement(FieldGroup, { id: 'roof', legend: 'Roof', description: 'd' }, 'x'),
    );
    assert.match(html, /<fieldset[^>]*id="roof"/);
    assert.match(html, /aria-describedby="roof-description"/);
    assert.match(html, /<p[^>]*id="roof-description"/);
  });
});

test('depth and read-only are exposed as data attributes', async () => {
  await withFieldGroup(async ({ default: FieldGroup }) => {
    const html = renderToStaticMarkup(
      React.createElement(FieldGroup, { legend: 'Roof', depth: 2, readOnly: true }, 'x'),
    );
    assert.match(html, /data-xds-depth="2"/);
    assert.match(html, /data-xds-readonly="true"/);
  });
});

test('warns in development when nested deeper than 2', async () => {
  await withFieldGroup(async ({ default: FieldGroup }) => {
    const warnings = [];
    const original = console.warn;
    console.warn = (message) => warnings.push(message);
    try {
      renderToStaticMarkup(React.createElement(FieldGroup, { legend: 'Too deep', depth: 3 }, 'x'));
    } finally {
      console.warn = original;
    }
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /at most 2 deep/);
  });
});

test('columns accepts a count or fr weights, and the grid aligns fields to the top', async () => {
  await withFieldGroup(async ({ fieldGroupTemplateColumns }) => {
    assert.equal(fieldGroupTemplateColumns(undefined), 'minmax(0, 1fr)');
    assert.equal(fieldGroupTemplateColumns(3), 'repeat(3, minmax(0, 1fr))');
    assert.equal(
      fieldGroupTemplateColumns([2, 1, 1]),
      'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)',
    );
    // Invalid weights render as 1 rather than breaking the grid.
    assert.equal(fieldGroupTemplateColumns([0, -1]), 'minmax(0, 1fr) minmax(0, 1fr)');
  });
});

test('warns in development when column weights are invalid', async () => {
  await withFieldGroup(async ({ default: FieldGroup }) => {
    const warnings = [];
    const original = console.warn;
    console.warn = (message) => warnings.push(message);
    try {
      renderToStaticMarkup(React.createElement(FieldGroup, { legend: 'W', columns: [2, 0] }, 'x'));
      renderToStaticMarkup(
        React.createElement(FieldGroup, { legend: 'OK', columns: [2, 1, 1] }, 'x'),
      );
    } finally {
      console.warn = original;
    }
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /1 to 4 positive numbers/);
  });
});
