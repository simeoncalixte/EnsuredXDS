import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const withModules = async (fn) => {
  const server = await createServer({
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    return await fn(
      await server.ssrLoadModule('/src/components/Button.tsx'),
      await server.ssrLoadModule('/src/components/Typography.tsx'),
    );
  } finally {
    await server.close();
  }
};

const h = React.createElement;

test('LinkButton with href renders a native anchor with no role override', async () => {
  await withModules(async ({ LinkButton }) => {
    const html = renderToStaticMarkup(
      h(LinkButton, { href: '/insurer/submissions' }, 'Submissions'),
    );
    assert.match(html, /^<a /);
    assert.match(html, /href="\/insurer\/submissions"/);
    assert.doesNotMatch(html, /role=/);
    assert.doesNotMatch(html, /aria-disabled/);
  });
});

test('disabled LinkButton keeps role=link, sets aria-disabled and drops href, to and tabIndex', async () => {
  await withModules(async ({ LinkButton }) => {
    const Router = ({ to, ...rest }) => h('a', { ...rest, href: String(to) });
    const html = renderToStaticMarkup(
      h(
        LinkButton,
        { href: '/bind', as: Router, to: '/bind', tabIndex: 0, disabled: true },
        'Bind',
      ),
    );
    assert.match(html, /^<a /);
    assert.match(html, /role="link"/);
    assert.match(html, /aria-disabled="true"/);
    assert.doesNotMatch(html, /href=/);
    assert.doesNotMatch(html, /tabindex/i);
    assert.doesNotMatch(html, /role="button"/);
  });
});

test('LinkButton as a router component passes to through and keeps the class name', async () => {
  await withModules(async ({ LinkButton }) => {
    let received;
    const Router = (props) => {
      received = props;
      return h('a', { className: props.className, href: `router:${props.to}` }, props.children);
    };
    const html = renderToStaticMarkup(h(LinkButton, { as: Router, to: '/claims' }, 'Claims'));
    assert.equal(received.to, '/claims');
    assert.ok(received.className, 'styled class name reaches the router link');
    assert.match(html, /href="router:\/claims"/);
  });
});

test('LinkButton without as never forwards to onto the DOM anchor', async () => {
  await withModules(async ({ LinkButton }) => {
    const html = renderToStaticMarkup(h(LinkButton, { href: '/a', to: '/b' }, 'A'));
    assert.doesNotMatch(html, /\sto=/);
  });
});

test('SectionTitle renders h2 by default and h3 with as="h3"', async () => {
  await withModules(async (_button, { SectionTitle }) => {
    assert.match(renderToStaticMarkup(h(SectionTitle, null, 'In-force contracts')), /^<h2 /);
    assert.match(renderToStaticMarkup(h(SectionTitle, { as: 'h3' }, 'US Wind XoL')), /^<h3 /);
  });
});
