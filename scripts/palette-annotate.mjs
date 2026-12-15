#!/usr/bin/env node
// AIN-675 AC5: annotated Before screenshots. Renders each story in light and dark and draws an
// overlay on every axe color-contrast failure (red, "ratio fg[role] on bg[role]") and every
// adjacent-surface hit (amber, "adj ratio"), with the palette.ts role names (needs `npm run build`).
// Usage: node scripts/palette-annotate.mjs --storybook <dir> --axe <axe.min.js> --out <dir>
//          --stories "Area=story-id[@width],Area2=story-id2"
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { join, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const arg = (n, d) => {
  const i = process.argv.indexOf(n);
  return i > -1 ? process.argv[i + 1] : d;
};
const sbDir = resolve(arg('--storybook'));
const axeSrc = readFileSync(resolve(arg('--axe') ?? 'node_modules/axe-core/axe.min.js'), 'utf8');
const out = resolve(arg('--out'));
mkdirSync(out, { recursive: true });
const jobs = arg('--stories')
  .split(',')
  .map((s) => {
    const [area, rest] = s.split('=');
    const [id, w = '1280'] = rest.split('@');
    return { area, id, w: Number(w) };
  });
const { xdsThemes } = await import(pathToFileURL(resolve('dist/palette.js')).href);
const roleMap = {};
for (const t of ['light', 'dark']) {
  roleMap[t] = {};
  for (const [k, v] of Object.entries(xdsThemes[t].colors))
    if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v))
      (roleMap[t][v.toUpperCase()] ??= []).push(k);
}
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
  if (!p.startsWith(sbDir) || !existsSync(p) || statSync(p).isDirectory())
    return res.writeHead(404).end();
  res
    .writeHead(200, { 'content-type': types[extname(p)] ?? 'application/octet-stream' })
    .end(readFileSync(p));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const log = [];
for (const { area, id, w } of jobs) {
  for (const theme of ['light', 'dark']) {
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
    await page.goto(`${base}/iframe.html?id=${id}&viewMode=story`, {
      waitUntil: 'networkidle',
      timeout: 45000,
    });
    await page.waitForSelector('#storybook-root > *', { timeout: 20000 });
    await page.waitForTimeout(1200);
    const dt = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    if (dt !== theme) throw new Error(`${id}: theme ${theme} not applied (data-theme=${dt})`);
    await page.addScriptTag({ content: axeSrc });
    const marks = await page.evaluate(async (roles) => {
      const rn = (h) => (roles[String(h).toUpperCase()] ?? ['unmapped']).slice(0, 2).join('/');
      const res = await window.axe.run(document.body, {
        runOnly: ['color-contrast'],
        resultTypes: ['violations'],
      });
      const m = [];
      for (const v of res.violations)
        for (const n of v.nodes) {
          const d = n.any[0]?.data ?? {};
          const el = document.querySelector(n.target[0]);
          if (el)
            m.push({
              kind: 'axe',
              r: el.getBoundingClientRect(),
              t: `${d.contrastRatio}:1 ${d.fgColor}[${rn(d.fgColor)}] on ${d.bgColor}[${rn(d.bgColor)}]`,
            });
        }
      return m.slice(0, 12);
    }, roleMap[theme]);
    const adj = await page.evaluate((roles) => {
      const rn = (h) => (roles[h] ?? ['unmapped']).slice(0, 2).join('/');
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
      const eff = (el) => {
        for (let e = el; e; e = e.parentElement) {
          const c = parse(getComputedStyle(e).backgroundColor);
          if (c && c.a > 0.95) return c;
        }
        return { r: 255, g: 255, b: 255, a: 1 };
      };
      const o = [];
      for (const el of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(el);
        const c = parse(cs.backgroundColor);
        if (!c || c.a < 0.95 || cs.display === 'none') continue;
        const r = el.getBoundingClientRect();
        if (r.width < 24 || r.height < 24 || !el.parentElement) continue;
        const q = ratio(c, eff(el.parentElement));
        if (q > 1.001 && q < 1.25)
          o.push({
            kind: 'adj',
            r,
            t: `adj ${q.toFixed(2)}:1 ${hex(c)}[${rn(hex(c))}] on ${hex(eff(el.parentElement))}[${rn(hex(eff(el.parentElement)))}]`,
            q,
          });
      }
      return o.sort((a, b) => a.q - b.q).slice(0, 8);
    }, roleMap[theme]);
    const all = [...marks, ...adj];
    await page.evaluate((all) => {
      const root = document.createElement('div');
      root.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:2147483647';
      document.body.appendChild(root);
      all.forEach((m, i) => {
        const c = m.kind === 'axe' ? '#ff00aa' : '#ffb000';
        const b = document.createElement('div');
        b.style.cssText = `position:absolute;left:${m.r.left + scrollX}px;top:${m.r.top + scrollY}px;width:${m.r.width}px;height:${m.r.height}px;outline:2px solid ${c}`;
        const l = document.createElement('div');
        l.textContent = `${i + 1} ${m.t}`;
        l.style.cssText = `position:absolute;left:0;top:${i % 2 ? '100%' : '-16px'};background:${c};color:#000;font:600 10px/14px monospace;padding:0 3px;white-space:nowrap`;
        b.appendChild(l);
        root.appendChild(b);
      });
    }, all);
    const file = join(out, `${area}__${theme}__${w}.png`);
    await page.screenshot({ path: file, fullPage: false });
    log.push(
      `${area} ${theme} ${w}: ${marks.length} axe, ${adj.length} adjacent marked -> ${file}`,
    );
    await ctx.close();
  }
}
await browser.close();
server.close();
console.log(log.join('\n'));
