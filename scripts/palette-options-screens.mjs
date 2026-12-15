// AIN-700: renders three real EnsuredUI Storybook pages per palette option, both themes, 1280px.
// Story-only injection: overrides --xds-* CSS variables from MAPPING; src/palette.ts is untouched.
// Usage: serve a built EnsuredUI Storybook (SB_URL), then `node scripts/palette-options-screens.mjs`.
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ?? 'playwright');
import { readFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const X = process.cwd();
const { paletteOptions } = await import(
  pathToFileURL(X + '/src/stories/foundations/paletteOptions.data.ts').href
);
// Read MAPPING from the generator source: importing it would rerun (and rewrite) the generated docs.
const MAPPING = new Function(
  `return ${readFileSync(X + '/scripts/palette-options.mjs', 'utf8').match(/export const MAPPING = (\{[\s\S]*?\n\});/)[1]}`,
)();
const src = readFileSync(X + '/src/palette.ts', 'utf8');
const varOf = {};
for (const m of src.matchAll(/'(--xds-[a-z0-9-]+)':\s*color\.(\w+)/g)) varOf[m[2]] = m[1];
const screens = {
  documents: 'pages-insurer-dashboard-submission-documents--classified-documents',
  workspace: 'pages-insurer-dashboard-submission-workspace-edit--saved-manual-submission',
  board: 'pages-underwriting-incoming-submissions--move-sends-expected-version',
};
mkdirSync(process.env.OUT ?? 'shots', { recursive: true });
const b = await chromium.launch();
const jobs = [{ id: 'before' }, ...paletteOptions.map((o) => ({ id: o.id, o }))];
for (const job of jobs)
  for (const theme of ['light', 'dark'])
    for (const [sn, sid] of Object.entries(screens)) {
      const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
      const p = await ctx.newPage();
      await p.addInitScript((t) => localStorage.setItem('ensured-xds-theme', t), theme);
      await p
        .goto(
          `${process.env.SB_URL ?? 'http://localhost:6107'}/iframe.html?id=${sid}&viewMode=story`,
          { waitUntil: 'load' },
        )
        .catch(() => {});
      await p.waitForTimeout(2500);
      if (job.o) {
        const c = job.o.themes[theme].colors;
        await p.evaluate(
          ({ c, map, varOf }) => {
            const r = document.documentElement;
            for (const [k, role] of Object.entries(map))
              if (role && varOf[k] && c[role]) r.style.setProperty(varOf[k], c[role], 'important');
          },
          { c, map: MAPPING, varOf },
        );
        await p.waitForTimeout(400);
      }
      await p.screenshot({ path: `${process.env.OUT ?? 'shots'}/${job.id}__${theme}__${sn}.png` });
      await ctx.close();
    }
await b.close();
console.log('done', Object.keys(varOf).length, Object.keys(MAPPING || {}).length);
