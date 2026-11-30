import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

// Load the component source through Vite SSR (as the other component tests do), so
// styled-components resolves the same way it does in a bundler.
const withFormSection = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(await server.ssrLoadModule('/src/components/FormSection.tsx'));
  } finally {
    await server.close();
  }
};

const ids = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const refs = (html, attr) =>
  [...html.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))].flatMap((m) => m[1].split(' '));
const noop = () => {};

const render = (FormSection, props, children = 'fields') =>
  renderToStaticMarkup(
    React.createElement(
      FormSection,
      {
        id: 'occupancy',
        title: 'Occupancy',
        headingLevel: 3,
        collapsed: false,
        onToggle: noop,
        ...props,
      },
      children,
    ),
  );

test('group is labelled by a real heading at the requested level holding the toggle', async () => {
  await withFormSection(async ({ default: FormSection }) => {
    for (const level of [2, 3, 4]) {
      const html = render(FormSection, { headingLevel: level });
      assert.match(html, /role="group"/);
      assert.match(html, /aria-labelledby="occupancy-heading"/);
      assert.match(
        html,
        new RegExp(`<h${level}[^>]*id="occupancy-heading"[^>]*><button[^>]*type="button"`),
      );
      assert.match(html, /aria-expanded="true"/);
      assert.match(html, /aria-controls="occupancy-body"/);
    }
  });
});

test('every aria reference points to a real id', async () => {
  await withFormSection(async ({ default: FormSection }) => {
    const html = render(FormSection, {
      description: 'Five years of losses for this location.',
      status: { issues: 2, summary: '5 rows' },
      collapsed: true,
    });
    const all = ids(html);
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls'])
      for (const ref of refs(html, attr)) assert.ok(all.has(ref), `${attr} → missing id ${ref}`);
    assert.match(html, /aria-describedby="occupancy-status"/);
    assert.match(html, /aria-describedby="occupancy-description"/);
  });
});

test('collapsed keeps the body mounted but hidden', async () => {
  await withFormSection(async ({ default: FormSection }) => {
    const html = render(
      FormSection,
      { collapsed: true },
      React.createElement('input', { id: 'x' }),
    );
    assert.match(html, /aria-expanded="false"/);
    assert.match(html, /<div[^>]*id="occupancy-body"[^>]*hidden=""/);
    assert.match(html, /<input id="x"\/>/);
    assert.match(html, /data-xds-collapsed="true"/);
  });
});

test('status is text: complete, issue count with plural, summary', async () => {
  await withFormSection(async ({ default: FormSection }) => {
    const complete = render(FormSection, { status: 'complete' });
    assert.match(complete, /<span aria-hidden="true">✓<\/span>Complete/);
    const one = render(FormSection, { status: { issues: 1 } });
    assert.match(one, /<span aria-hidden="true">●<\/span>1 issue</);
    const two = render(FormSection, { status: { issues: 2, summary: '5 rows' } });
    assert.match(two, /2 issues/);
    assert.match(two, /5 rows/);
  });
});

test('no status and no description render no dangling references', async () => {
  await withFormSection(async ({ default: FormSection, formSectionHasStatus }) => {
    const html = render(FormSection, { status: { issues: 0 } });
    assert.doesNotMatch(html, /aria-describedby/);
    assert.doesNotMatch(html, /occupancy-status/);
    assert.equal(formSectionHasStatus(undefined), false);
    assert.equal(formSectionHasStatus({ issues: 0 }), false);
    assert.equal(formSectionHasStatus({ summary: '' }), false);
    assert.equal(formSectionHasStatus({ summary: '3 rows' }), true);
    assert.equal(formSectionHasStatus('complete'), true);
  });
});
