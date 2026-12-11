import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const withSubNavigation = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(
      (await server.ssrLoadModule('/src/components/SubNavigation.tsx')).SubNavigation,
    );
  } finally {
    await server.close();
  }
};

const render = (SubNavigation, tabs) =>
  renderToStaticMarkup(React.createElement(SubNavigation, { tabs, activeId: 'a' }));

test('tab status is part of the accessible name and shown as text (AIN-634)', async () => {
  await withSubNavigation(async (SubNavigation) => {
    const html = render(SubNavigation, [
      { id: 'a', label: 'Locations', status: { errors: 2 } },
      { id: 'b', label: 'Coverages', status: { changed: true } },
      { id: 'c', label: 'Loss history', status: { errors: 1, changed: true } },
      { id: 'd', label: 'Documents', status: { errors: 120 } },
    ]);
    assert.match(html, /aria-label="Locations, 2 errors"/);
    assert.match(html, /aria-label="Coverages, changed"/);
    assert.match(html, /aria-label="Loss history, 1 error, changed"/);
    assert.match(html, /aria-label="Documents, 120 errors"/);
    assert.match(html, />99\+</);
    assert.match(html, /aria-current="step"/);
  });
});

test('no status, or zero errors and not changed, renders exactly like today', async () => {
  await withSubNavigation(async (SubNavigation) => {
    const plain = render(SubNavigation, [{ id: 'a', label: 'General' }]);
    const empty = render(SubNavigation, [
      { id: 'a', label: 'General', status: { errors: 0, changed: false } },
    ]);
    assert.equal(empty, plain);
    assert.doesNotMatch(plain, /aria-label="General/);
  });
});
