// Shared harness for the Checkbox acceptance tests (AIN-509, AIN-569), Test Agent.
// Server-renders the real src/components/Checkbox.tsx (Vite SSR + styled-components
// ServerStyleSheet), loads the markup and the shipped CSS into headless Chromium with the XDS
// theme variables from src/palette.ts, and reads computed styles, real-pointer hover, keyboard
// focus and layout boxes. Nothing here re-implements the component.
import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const repo = new URL('../../../', import.meta.url);
let server;
let mods;
let browser;

export const load = async () => {
  if (mods) return mods;
  server = await createServer({
    root: new URL('.', repo).pathname,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  const [checkbox, palette, sc] = await Promise.all([
    server.ssrLoadModule('/src/components/Checkbox.tsx'),
    server.ssrLoadModule('/src/palette.ts'),
    server.ssrLoadModule('styled-components'),
  ]);
  mods = {
    Checkbox: checkbox.default ?? checkbox.Checkbox,
    xdsThemes: palette.xdsThemes,
    cssVariables: palette.cssVariables,
    ServerStyleSheet: sc.ServerStyleSheet ?? sc.default?.ServerStyleSheet,
  };
  return mods;
};

const loadChromium = async () => {
  const candidates = [];
  if (process.env.PLAYWRIGHT_MODULE)
    candidates.push(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href);
  candidates.push('playwright', '/opt/node-tools/node_modules/playwright/index.mjs');
  for (const specifier of candidates) {
    try {
      const m = await import(specifier);
      return m.chromium ?? m.default?.chromium;
    } catch {
      /* try the next one */
    }
  }
  throw new Error('Playwright not found: set PLAYWRIGHT_MODULE to playwright/index.mjs');
};

export const close = async () => {
  await browser?.close();
  await server?.close();
};

/**
 * Render `elements` (Checkbox props objects) in `theme` and open them in Chromium.
 * Each element is wrapped in <div data-case="<key>">. Returns { page, context }.
 */
export const open = async ({ theme, cases, width = 1280, coarse = false }) => {
  const { Checkbox, xdsThemes, cssVariables, ServerStyleSheet } = await load();
  const sheet = new ServerStyleSheet();
  const h = React.createElement;
  let html;
  let styles;
  try {
    html = renderToStaticMarkup(
      sheet.collectStyles(
        h(
          'main',
          { style: { display: 'grid', gap: 16, padding: 24 } },
          ...Object.entries(cases).map(([key, props]) =>
            h('div', { key, 'data-case': key }, h(Checkbox, props)),
          ),
        ),
      ),
    );
    styles = sheet.getStyleTags();
  } finally {
    sheet.seal();
  }
  const vars = Object.entries(cssVariables(xdsThemes[theme]))
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}: ${v};`)
    .join(' ');
  const doc = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>:root { ${vars} } body { margin: 0; background: var(--xds-surface); font-family: sans-serif; }</style>
${styles}</head><body>${html}</body></html>`;
  browser ??= await (await loadChromium()).launch();
  const context = await browser.newContext({
    viewport: { width, height: 900 },
    deviceScaleFactor: 1,
    ...(coarse ? { hasTouch: true, isMobile: true } : {}),
  });
  const page = await context.newPage();
  await page.setContent(doc);
  const coarseMatches = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
  assert.equal(coarseMatches, coarse, `harness: (pointer: coarse) should be ${coarse}`);
  return { page, context };
};

/** Computed style of the checkbox input (or its ::before) for one case. */
export const boxStyle = (page, key, pseudo = null) =>
  page.$eval(
    `[data-case="${key}"] input[type="checkbox"]`,
    (el, p) => {
      const s = getComputedStyle(el, p);
      return {
        backgroundColor: s.backgroundColor,
        borderTopColor: s.borderTopColor,
        borderTopWidth: s.borderTopWidth,
        borderTopStyle: s.borderTopStyle,
        boxShadow: s.boxShadow,
        outlineStyle: s.outlineStyle,
        outlineWidth: s.outlineWidth,
        outlineColor: s.outlineColor,
        outlineOffset: s.outlineOffset,
        opacity: s.opacity,
        content: s.content,
        color: s.color,
        filter: s.filter,
      };
    },
    pseudo,
  );

/** Bounding boxes of the checkbox input and the clickable row (its <label> wrapper). */
export const boxes = (page, key) =>
  page.$eval(`[data-case="${key}"] input[type="checkbox"]`, (el) => {
    const r = (e) => {
      const b = e.getBoundingClientRect();
      return { width: b.width, height: b.height };
    };
    const row = el.closest('label');
    return {
      box: r(el),
      row: row ? r(row) : null,
      rowOpacity: row ? getComputedStyle(row).opacity : null,
    };
  });

// ---------- colour maths ----------
const hexToRgb = (hex) => {
  const n = hex.replace('#', '');
  const f = n.length === 3 ? [...n].map((c) => c + c).join('') : n;
  return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
};

/** Parse a computed colour: rgb()/rgba() or color(srgb r g b / a). Returns [r,g,b,a] in 0-255 / 0-1. */
export const parseColor = (s) => {
  let m = s.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(Number);
    return [p[0], p[1], p[2], p[3] ?? 1];
  }
  m = s.match(/^color\(srgb\s+([^)]+)\)$/);
  if (m) {
    const [rgb, a] = m[1].split('/');
    const p = rgb
      .trim()
      .split(/\s+/)
      .map((v) => Number(v) * 255);
    return [p[0], p[1], p[2], a === undefined ? 1 : Number(a)];
  }
  throw new Error(`unparsed colour: ${s}`);
};

/** Assert a computed colour equals token `hex` at `alpha` (±1 per channel, ±0.01 alpha). */
export const assertColor = (actual, hex, alpha, message) => {
  const [r, g, b, a] = parseColor(actual);
  const [er, eg, eb] = hexToRgb(hex);
  const ok =
    Math.abs(r - er) <= 1 &&
    Math.abs(g - eg) <= 1 &&
    Math.abs(b - eb) <= 1 &&
    Math.abs(a - alpha) <= 0.01;
  assert.ok(ok, `${message}: got ${actual}, expected ${hex} at alpha ${alpha}`);
};

/** True when a computed colour is the token `hex` (any alpha > 0). */
export const isColor = (actual, hex) => {
  const [r, g, b, a] = parseColor(actual);
  const [er, eg, eb] = hexToRgb(hex);
  return a > 0 && Math.abs(r - er) <= 1 && Math.abs(g - eg) <= 1 && Math.abs(b - eb) <= 1;
};

const lum = (hex) => {
  const c = hexToRgb(hex).map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};

/** WCAG 2 contrast ratio between two hex colours. */
export const contrast = (a, b) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

export const THEMES = ['dark', 'light'];
