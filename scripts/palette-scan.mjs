#!/usr/bin/env node
// AIN-675 AC4: renders EnsuredUI page stories in light and dark and runs axe `color-contrast`
// plus an adjacent-surface check (a filled box whose background is < 1.25:1 against its parent).
// Usage (one command; see `npm run palette:scan`):
//   node scripts/palette-scan.mjs --storybook <static build dir> [--index (every pages-* story in
//        the build's index.json) | --stories <ids.txt|comma list>] [--axe <axe.min.js>]
//        [--out docs/palette-scan] [--shots <dir>] [--workers N]
// Pinned inputs: EnsuredUI SHA in docs/palette-scan/PINNED_SHA; axe-core and playwright resolve
// from node_modules, or PLAYWRIGHT_MODULE / --axe when not installed. Fixtures: stories only.
// Hex values are mapped back to src/palette.ts roles (needs `npm run build`); "unmapped" if none.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

const arg = (n, d) => {
  const i = process.argv.indexOf(n);
  return i > -1 ? process.argv[i + 1] : d;
};
const sbDir = resolve(arg('--storybook'));
const axePath = resolve(
  arg('--axe') ??
    (() => {
      try {
        return require.resolve('axe-core/axe.min.js');
      } catch {
        return 'axe.min.js';
      }
    })(),
);
const workers = Number(arg('--workers', '4'));
const out = resolve(arg('--out', 'docs/palette-scan'));
const shots = arg('--shots');
const spec = arg('--stories');
const ids = process.argv.includes('--index')
  ? Object.values(JSON.parse(readFileSync(join(sbDir, 'index.json'), 'utf8')).entries)
      .filter((e) => e.type === 'story' && /^(pages|app)-/.test(e.id))
      .map((e) => e.id)
  : (existsSync(spec) ? readFileSync(spec, 'utf8') : spec)
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
// hex -> palette.ts role names, per theme
const roleMap = { light: new Map(), dark: new Map() };
try {
  const { xdsThemes } = await import(pathToFileURL(resolve('dist/palette.js')).href);
  for (const t of ['light', 'dark'])
    for (const [k, v] of Object.entries(xdsThemes[t].colors ?? xdsThemes[t]))
      if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) {
        const h = v.toUpperCase();
        roleMap[t].set(h, [...(roleMap[t].get(h) ?? []), k]);
      }
} catch {
  /* dist not built: roles reported as unmapped */
}
const roles = (t, hex) =>
  (hex && roleMap[t].get(String(hex).toUpperCase())?.join('/')) || 'unmapped';
const bigShots = new Set((arg('--wide', '') || '').split(',').filter(Boolean));
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE
    ? pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href
    : 'playwright'
);

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const server = createServer((req, res) => {
  const p = join(sbDir, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(sbDir) || !existsSync(p) || statSync(p).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  res
    .writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' })
    .end(readFileSync(p));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const axeSrc = readFileSync(axePath, 'utf8');

const inPage = async () => {
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = 1] = m[1]
      .split(/[ ,/]+/)
      .filter(Boolean)
      .map(Number);
    return { r, g, b, a };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const x = lum(a),
      y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const hex = (c) =>
    '#' +
    [c.r, c.g, c.b]
      .map((v) => Math.round(v).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  const effBg = (el) => {
    for (let e = el; e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0.95) return c;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const adj = [];
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    const c = parse(cs.backgroundColor);
    if (!c || c.a < 0.95 || cs.visibility === 'hidden' || cs.display === 'none') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 24 || r.height < 24) continue;
    const parent = el.parentElement ? effBg(el.parentElement) : null;
    if (!parent) continue;
    const q = ratio(c, parent);
    if (q > 1.001 && q < 1.25)
      adj.push({
        ratio: +q.toFixed(3),
        box: hex(c),
        parent: hex(parent),
        el:
          el.tagName.toLowerCase() +
          (el.className && typeof el.className === 'string'
            ? '.' + el.className.split(' ')[0]
            : ''),
      });
  }
  // keep distinct box/parent colour pairs only
  const seen = new Map();
  for (const a of adj) seen.set(a.box + '|' + a.parent, seen.get(a.box + '|' + a.parent) ?? a);
  return {
    adjacent: adj.length,
    adjacentPairs: [...seen.values()].sort((x, y) => x.ratio - y.ratio).slice(0, 5),
  };
};

// Deterministic settle (AIN-689): fonts loaded, then the DOM node count and the story root's
// bounding box unchanged across several consecutive animation frames (bounded at 15 s).
const settle = async (page) => {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const sig = () => {
          const r = document.querySelector('#storybook-root')?.getBoundingClientRect();
          return `${document.querySelectorAll('*').length}|${r ? [r.x, r.y, r.width, r.height].join(',') : ''}`;
        };
        const start = performance.now();
        let last = sig();
        let stable = 0;
        const tick = () => {
          const now = sig();
          stable = now === last ? stable + 1 : 0;
          last = now;
          if (stable >= 30 || performance.now() - start > 15000) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
};

const browser = await chromium.launch();
const results = [];
const queue = ids.flatMap((id) => ['light', 'dark'].map((theme) => ({ id, theme })));
const worker = async () => {
  for (let job; (job = queue.shift());) {
    const { id, theme } = job;
    {
      const widths = bigShots.has(id) ? [1280, 768, 375] : [1280];
      for (const w of widths) {
        const ctx = await browser.newContext({
          viewport: { width: w, height: 900 },
          deviceScaleFactor: 1,
          reducedMotion: 'reduce',
        });
        await ctx.addInitScript((t) => {
          try {
            localStorage.setItem('ensured-xds-theme', t);
          } catch {
            /* none */
          }
        }, theme);
        const page = await ctx.newPage();
        const row = { id, theme, width: w };
        try {
          await page.goto(`${base}/iframe.html?id=${id}&viewMode=story`, {
            waitUntil: 'networkidle',
            timeout: 45000,
          });
          await page.waitForSelector('#storybook-root > *', { timeout: 20000 });
          await page
            .waitForFunction(
              () =>
                document.documentElement.hasAttribute('data-theme') ||
                document.documentElement.hasAttribute('data-xds-theme'),
              null,
              { timeout: 10000 },
            )
            .catch(() => {});
          await settle(page);
          row.dataTheme = await page.evaluate(
            () =>
              document.documentElement.getAttribute('data-theme') ??
              document.documentElement.getAttribute('data-xds-theme'),
          );
          if (row.dataTheme !== theme)
            throw new Error(`theme not applied: wanted ${theme}, data-theme=${row.dataTheme}`);
          await page.addScriptTag({ content: axeSrc });
          const axe = await page.evaluate(async () => {
            const r = await window.axe.run(document.body, {
              runOnly: ['color-contrast'],
              resultTypes: ['violations'],
            });
            const nodes = r.violations.flatMap((v) => v.nodes);
            const data = nodes.map((n) => n.any[0]?.data ?? {}).filter((d) => d.contrastRatio);
            data.sort((a, b) => a.contrastRatio - b.contrastRatio);
            return {
              failures: nodes.length,
              worst: data[0] ?? null,
              sample: nodes[0]?.target?.[0] ?? null,
            };
          });
          Object.assign(row, axe, await page.evaluate(inPage));
          if (row.worst) {
            row.worstRoles = {
              fg: roles(theme, row.worst.fgColor),
              bg: roles(theme, row.worst.bgColor),
            };
          }
          for (const a of row.adjacentPairs ?? [])
            a.roles = { box: roles(theme, a.box), parent: roles(theme, a.parent) };
          if (shots && (w !== 1280 || bigShots.has(id) || arg('--allshots'))) {
            mkdirSync(shots, { recursive: true });
            await page.screenshot({
              path: join(shots, `${id}__${theme}__${w}.png`),
              fullPage: false,
            });
          }
        } catch (e) {
          row.error = String(e.message ?? e).split('\n')[0];
        }
        results.push(row);
        await ctx.close();
        process.stderr.write(
          `${id} ${theme} ${w}: ${row.error ?? `${row.failures} axe, ${row.adjacent} adj`}\n`,
        );
      }
    }
  }
};
await Promise.all(Array.from({ length: workers }, worker));
results.sort(
  (a, b) => a.id.localeCompare(b.id) || a.theme.localeCompare(b.theme) || a.width - b.width,
);
await browser.close();
server.close();

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
const L = [
  '# Palette scan: rendered contrast per page story',
  '',
  'Generated by `scripts/palette-scan.mjs` (axe `color-contrast` + adjacent-surface check, targets: 1.25:1 adjacent surfaces). Worst pair is the lowest axe ratio on the page with its foreground / background colours and the CSS target of the first failing node.',
  '',
  '| Story | Theme | Width | axe failures | Worst contrast (fg on bg, expected) | Adjacent-surface hits | Closest adjacent pair (box on parent) |',
  '|---|---|---|---|---|---|---|',
];
for (const r of results) {
  const w = r.worst
    ? `${r.worst.contrastRatio} (${r.worst.fgColor} [${r.worstRoles.fg}] on ${r.worst.bgColor} [${r.worstRoles.bg}], need ${r.worst.expectedContrastRatio})`
    : '—';
  const a = r.adjacentPairs?.[0]
    ? `${r.adjacentPairs[0].ratio}: ${r.adjacentPairs[0].box} [${r.adjacentPairs[0].roles.box}] on ${r.adjacentPairs[0].parent} [${r.adjacentPairs[0].roles.parent}]`
    : '—';
  L.push(
    r.error
      ? `| ${r.id} | ${r.theme} | ${r.width} | ERROR: ${r.error} | | | |`
      : `| ${r.id} | ${r.theme} | ${r.width} | ${r.failures} | ${w} | ${r.adjacent} | ${a} |`,
  );
}
writeFileSync(join(out, 'results.md'), L.join('\n') + '\n');
