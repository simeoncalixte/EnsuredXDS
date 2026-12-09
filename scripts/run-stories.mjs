#!/usr/bin/env node
// Run EnsuredXDS Storybook play functions in headless Chromium and report results.
// Ported from the EnsuredUI runner (.agents/skills/storybook/scripts/run-stories.mjs) and extended
// for AIN-452 Part B: after each play it also fails on content clipped inside overflow containers
// (see scripts/clip-check.mjs), not only on page-level horizontal scroll.
//
// Usage: npm run build-storybook && node scripts/run-stories.mjs [options]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CLIP_TOLERANCE, collectClipSnapshot, evaluateClip } from './clip-check.mjs';

const usage = `Options:
  --title <t>          title equals t or starts with t/ (repeatable)
  --id <s>             story ID contains s (repeatable)
  --expect <n>         fail unless exactly n stories match
  --widths <list>      comma-separated viewport widths (default 1280,375). A story that declares
                       parameters.xds.viewportWidth runs at that width only.
  --height <px>        viewport height (default 900)
  --no-clip-check      skip the AIN-452 clipped-content check (page overflow is still checked)
  --screenshots <dir>  save a full-page PNG per story and width
  --out <dir>          results directory (default output/storybook-<date>)
  --root <dir>         static Storybook directory (default storybook-static)
  --url <base>         use a running Storybook instead of serving --root
  --timeout <ms>       per-story timeout (default 45000)

Playwright is not a dependency. Set PLAYWRIGHT_MODULE to a playwright index.js/index.mjs if
\`import('playwright')\` doesn't resolve from this directory.`;

function parseArgs(argv) {
  const opts = { title: [], id: [], clipCheck: true };
  const multi = new Set(['title', 'id']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      console.log(usage);
      process.exit(0);
    }
    if (arg === '--no-clip-check') {
      opts.clipCheck = false;
      continue;
    }
    if (!arg.startsWith('--')) throw new Error(`Unexpected argument: ${arg}\n${usage}`);
    const key = arg.slice(2);
    const value = argv[++i];
    if (value === undefined) throw new Error(`Missing value for ${arg}`);
    if (multi.has(key)) opts[key].push(value);
    else opts[key] = value;
  }
  return opts;
}

async function loadChromium() {
  const candidates = [];
  if (process.env.PLAYWRIGHT_MODULE)
    candidates.push(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href);
  candidates.push('playwright');
  for (const specifier of candidates) {
    try {
      const mod = await import(specifier);
      return mod.chromium ?? mod.default?.chromium;
    } catch {
      // try the next candidate
    }
  }
  throw new Error(
    'Playwright not found. Set PLAYWRIGHT_MODULE to a playwright index.js, or run ' +
      '`npm install --no-save playwright && npx playwright install chromium`.',
  );
}

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

async function serveStatic(root) {
  const server = createServer(async (req, res) => {
    try {
      let path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (path !== root && !path.startsWith(root + sep)) throw new Error('Invalid path');
      if (path === root) path = join(root, 'index.html');
      const data = await readFile(path);
      res.setHeader('Content-Type', MIME[extname(path)] || 'application/octet-stream');
      res.end(data);
    } catch {
      res.statusCode = 404;
      res.end();
    }
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener');
  return { server, base: `http://127.0.0.1:${address.port}` };
}

const FINAL_EVENTS = [
  'storyFinished',
  'playFunctionThrewException',
  'storyErrored',
  'storyThrewException',
];
const WATCHED_EVENTS = ['storyPrepared', ...FINAL_EVENTS];

async function runStory(browser, story, width, ctx) {
  const page = await browser.newPage({ viewport: { width, height: ctx.height } });
  const errors = [];
  const blocked = [];
  await page.addInitScript(
    ({ events }) => {
      window.__storyEvents = [];
      let channel;
      Object.defineProperty(window, '__STORYBOOK_ADDONS_CHANNEL__', {
        configurable: true,
        get: () => channel,
        set: (value) => {
          channel = value;
          for (const event of events)
            value.on(event, (payload) => {
              let copy;
              try {
                copy = JSON.parse(JSON.stringify(payload));
              } catch {
                copy = { unserializable: true };
              }
              window.__storyEvents.push({ event, payload: copy });
            });
        },
      });
    },
    { events: WATCHED_EVENTS },
  );
  page.on('pageerror', (e) => errors.push(e.message));
  // Stories must never reach a network service.
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (['data:', 'blob:'].includes(url.protocol) || ctx.allowed.has(url.origin))
      return route.continue();
    blocked.push(url.href);
    return route.abort();
  });

  await page.goto(`${ctx.base}/iframe.html?id=${encodeURIComponent(story.id)}&viewMode=story`);
  let events;
  try {
    await page.waitForFunction(
      (names) => window.__storyEvents?.some((e) => names.includes(e.event)),
      FINAL_EVENTS,
      { timeout: ctx.timeout },
    );
    events = await page.evaluate(() => window.__storyEvents);
  } catch {
    const text = await page
      .locator('body')
      .innerText()
      .catch(() => '');
    events = [{ event: 'timeout', payload: text.slice(0, 2000) }];
  }

  const parameters = events.find((e) => e.event === 'storyPrepared')?.payload?.parameters ?? {};
  const finals = events.filter((e) => FINAL_EVENTS.includes(e.event) || e.event === 'timeout');
  const succeeded = finals.some(
    (e) => e.event === 'storyFinished' && e.payload?.status === 'success',
  );
  const failedEvents = finals.filter(
    (e) => e.event !== 'storyFinished' || e.payload?.status !== 'success',
  );

  const overflow = await page
    .evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    .catch(() => false);
  if (overflow) errors.push(`Horizontal page overflow at ${width}px`);

  let clip;
  if (ctx.clipCheck) {
    const sticky = Array.isArray(parameters.xds?.sticky) ? parameters.xds.sticky : [];
    const snapshot = await page
      .evaluate(collectClipSnapshot, { tolerance: CLIP_TOLERANCE, sticky })
      .catch((e) => ({ error: String(e), width, containers: [] }));
    clip = evaluateClip(snapshot, parameters);
    if (snapshot.error) clip.failures.push(`clip check could not run: ${snapshot.error}`);
    errors.push(...clip.failures);
  }

  let screenshot;
  if (ctx.screenshots) {
    screenshot = join(ctx.screenshots, `${story.id}-${width}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
  }
  await page.close();

  const passed = succeeded && failedEvents.length === 0 && errors.length === 0;
  return {
    id: story.id,
    title: story.title,
    name: story.name,
    width,
    declaredWidth: parameters.xds?.viewportWidth,
    passed,
    events: passed ? undefined : failedEvents,
    errors,
    warnings: clip?.warnings ?? [],
    allowClip: clip?.allowClip,
    blocked,
    screenshot,
  };
}

const opts = parseArgs(process.argv.slice(2));
const widths = String(opts.widths ?? '1280,375')
  .split(',')
  .map((w) => Number(w.trim()))
  .filter((w) => Number.isInteger(w) && w > 0);
if (widths.length === 0) throw new Error('--widths needs at least one positive integer');
const height = Number(opts.height ?? 900);
const timeout = Number(opts.timeout ?? 45000);
const date = new Date().toISOString().slice(0, 10);
const outDir = resolve(opts.out ?? `output/storybook-${date}`);
const screenshots = opts.screenshots ? resolve(opts.screenshots) : undefined;

let server;
let base = opts.url?.replace(/\/$/, '');
if (!base) {
  const root = resolve(opts.root ?? 'storybook-static');
  ({ server, base } = await serveStatic(root));
}
const allowed = new Set([new URL(base).origin]);

const indexResponse = await fetch(`${base}/index.json`);
if (!indexResponse.ok)
  throw new Error(`Could not read ${base}/index.json. Run \`npm run build-storybook\` first.`);
const index = await indexResponse.json();
const stories = Object.values(index.entries).filter((entry) => {
  if (entry.type !== 'story') return false;
  const titleOk =
    opts.title.length === 0 ||
    opts.title.some((t) => entry.title === t || entry.title.startsWith(t + '/'));
  const idOk = opts.id.length === 0 || opts.id.some((s) => entry.id.includes(s));
  return titleOk && idOk;
});

if (stories.length === 0) throw new Error('No stories matched the given filters.');
if (opts.expect !== undefined && stories.length !== Number(opts.expect))
  throw new Error(`Expected ${opts.expect} stories, matched ${stories.length}.`);

if (screenshots) await mkdir(screenshots, { recursive: true });
const chromium = await loadChromium();
const browser = await chromium.launch({ headless: true });
const ctx = { base, height, timeout, allowed, screenshots, clipCheck: opts.clipCheck };
const results = [];
function report(result) {
  results.push(result);
  const detail = result.passed
    ? ''
    : ' ' + JSON.stringify({ events: result.events, errors: result.errors }).slice(0, 2500);
  const notes = [
    result.allowClip ? `allowClip: ${result.allowClip}` : '',
    ...result.warnings.map((w) => `WARN ${w}`),
  ].filter(Boolean);
  console.log(`${result.passed ? 'PASS' : 'FAIL'} ${result.id} @${result.width}${detail}`);
  for (const note of notes) console.log(`  ${note}`);
}
try {
  for (const story of stories) {
    const first = await runStory(browser, story, widths[0], ctx);
    const declared = first.declaredWidth;
    if (declared !== undefined) {
      // A width-specific story fails by design at any other width (src/stories/viewport.ts).
      report(declared === widths[0] ? first : await runStory(browser, story, declared, ctx));
      continue;
    }
    report(first);
    for (const width of widths.slice(1)) report(await runStory(browser, story, width, ctx));
  }
} finally {
  await browser.close();
  server?.close();
}

await mkdir(outDir, { recursive: true });
const failed = results.filter((r) => !r.passed);
const summary = {
  ranAt: new Date().toISOString(),
  widths,
  height,
  clipCheck: opts.clipCheck,
  filters: { title: opts.title, id: opts.id },
  stories: stories.length,
  runs: results.length,
  passed: results.length - failed.length,
  failed: failed.length,
  allowClip: results
    .filter((r) => r.allowClip)
    .map((r) => ({ id: r.id, width: r.width, reason: r.allowClip })),
  warnings: results.flatMap((r) =>
    r.warnings.map((w) => ({ id: r.id, width: r.width, warning: w })),
  ),
  results,
};
const resultsPath = join(outDir, 'results.json');
await writeFile(resultsPath, JSON.stringify(summary, null, 2));
console.log(
  `\n${summary.passed}/${results.length} runs passed (${stories.length} stories; widths ${widths.join(', ')}; ` +
    `${summary.allowClip.length} allowClip opt-outs; ${summary.warnings.length} warnings). Results: ${resultsPath}`,
);
if (summary.failed > 0) process.exitCode = 1;
