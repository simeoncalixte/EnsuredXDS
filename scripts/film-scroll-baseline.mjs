// AIN-512 baseline: scripted throttled mobile scroll of a ScrollFilm story.
// usage: node scripts/film-scroll-baseline.mjs <storyId> [out.json] [shotPrefix]
// Needs storybook-static (npm run build-storybook). Measures long frames, layout/style
// recalc counts (CDP Performance) and DOM mutation batches (proxy for React renders).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const [story = 'xds-scroll-film--seamless-page-stage', out = 'film-baseline.json', shots] =
  process.argv.slice(2);
const root = path.resolve('storybook-static');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};
const server = http
  .createServer((req, res) => {
    const f = path.resolve(root, '.' + decodeURIComponent(req.url.split('?')[0]));
    if (f !== root && !f.startsWith(root + path.sep)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(f, (e, b) => {
      if (e) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' });
      res.end(b);
    });
  })
  .listen(0, '127.0.0.1');
const port = server.address().port;
const browser = await chromium.launch();
const results = {};
for (const [name, vp] of [
  ['phone-390x844', devices['iPhone 13']],
  ['tablet-820x1180', devices['iPad (gen 7)']],
]) {
  const ctx = await browser.newContext({ ...vp, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto(`http://127.0.0.1:${port}/iframe.html?id=${story}&viewMode=story`);
  await page.waitForTimeout(2500);
  await cdp.send('Performance.enable');
  const metric = async () =>
    Object.fromEntries(
      (await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]),
    );
  await page.evaluate(() => {
    window.__f = [];
    window.__m = 0;
    let last = performance.now();
    const tick = (t) => {
      window.__f.push(t - last);
      last = t;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    new MutationObserver((l) => {
      window.__m += l.length;
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
  });
  if (shots) await page.screenshot({ path: `${shots}-${name}-before-scroll.png` });
  const a = await metric();
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const steps = 120;
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round((total * i) / steps));
    await page.waitForTimeout(16);
  }
  await page.waitForTimeout(300);
  const b = await metric();
  const m = await page.evaluate(() => ({ f: window.__f.slice(2), mut: window.__m }));
  if (shots) await page.screenshot({ path: `${shots}-${name}-end.png` });
  const long = m.f.filter((x) => x > 16.7 * 1.5);
  results[name] = {
    scrollDistancePx: total,
    scrollSteps: steps,
    cpuThrottle: 4,
    frames: m.f.length,
    framesOver25ms: long.length,
    worstFrameMs: Math.round(Math.max(...m.f)),
    layouts: b.LayoutCount - a.LayoutCount,
    styleRecalcs: b.RecalcStyleCount - a.RecalcStyleCount,
    layoutPerScrollStep: +((b.LayoutCount - a.LayoutCount) / steps).toFixed(2),
    scriptMs: Math.round((b.ScriptDuration - a.ScriptDuration) * 1000),
    domMutationRecords: m.mut,
    mutationsPerScrollStep: +(m.mut / steps).toFixed(2),
  };
  await ctx.close();
}
await browser.close();
server.close();
fs.writeFileSync(out, JSON.stringify({ story, ...results }, null, 2));
console.log(JSON.stringify({ story, ...results }, null, 2));
