// AIN-509 acceptance (Test Agent): XDS Checkbox contrast and checked state.
// Source of truth: AIN-509 "Change" and "Acceptance", the approved spec design/AIN-509/README.md
// (Design 12307, Design Review 12329) and the Architecture & Design plan (13394): measured
// contrast as a test (unchecked border vs surface/surfaceContainer, ✓ vs info, ≥ 3:1, both themes),
// checked = info + ✓ (never danger/error), focus ring unchanged (2 px, 2 px offset), stories for
// unchecked/checked/disabled/focused in both themes. The rendered checks read the real component
// in Chromium; the contrast table reads the palette tokens the component resolves to.
// Release/pin bump and Before/After captures are process evidence (AIN-643, AIN-569 AC8).
//
// Run: PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs \
//      node --test --test-concurrency=1 "tests/acceptance/AIN-509/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEMES, assertColor, boxStyle, close, contrast, isColor, load, open } from './harness.mjs';

test.after(close);

const STORIES = readFileSync(
  new URL('../../../src/stories/form-elements/Checkbox.stories.tsx', import.meta.url),
  'utf8',
);
const tokens = async (theme) => (await load()).xdsThemes[theme].colors;
const MIN = 3;

// ---------- Measured contrast table (AC "measured contrast ≥ 3:1 in both themes") ----------
for (const theme of THEMES) {
  for (const surface of ['surface', 'surfaceContainer']) {
    test(`contrast [${theme}] unchecked border (outline) vs ${surface} ≥ 3:1`, async () => {
      const c = await tokens(theme);
      const r = contrast(c.outline, c[surface]);
      assert.ok(
        r >= MIN,
        `${theme} outline ${c.outline} on ${surface} ${c[surface]}: ${r.toFixed(2)}:1`,
      );
    });
    test(`contrast [${theme}] checked fill (info) vs ${surface} ≥ 3:1`, async () => {
      const c = await tokens(theme);
      const r = contrast(c.info, c[surface]);
      assert.ok(r >= MIN, `${theme} info ${c.info} on ${surface} ${c[surface]}: ${r.toFixed(2)}:1`);
    });
  }
  test(`contrast [${theme}] ✓ glyph (surface) on the info fill ≥ 3:1`, async () => {
    const c = await tokens(theme);
    const r = contrast(c.surface, c.info);
    assert.ok(r >= MIN, `${theme} glyph ${c.surface} on info ${c.info}: ${r.toFixed(2)}:1`);
  });
}

// ---------- Rendered states ----------
for (const theme of THEMES) {
  test(`[${theme}] unchecked: 2 px solid border in the outline token, unfilled`, async () => {
    const c = await tokens(theme);
    const { context, page } = await open({ theme, cases: { u: { label: 'Global deal' } } });
    try {
      const s = await boxStyle(page, 'u');
      assert.equal(s.borderTopWidth, '2px');
      assert.equal(s.borderTopStyle, 'solid');
      assertColor(s.borderTopColor, c.outline, 1, 'unchecked border');
      assert.equal(s.backgroundColor, 'rgba(0, 0, 0, 0)', 'unchecked has no fill');
      const glyph = await boxStyle(page, 'u', '::before');
      assert.doesNotMatch(glyph.content, /✓/, 'no ✓ when unchecked');
    } finally {
      await context.close();
    }
  });

  test(`[${theme}] checked: info fill and border with a ✓ glyph; never danger or error`, async () => {
    const c = await tokens(theme);
    const { context, page } = await open({
      theme,
      cases: { k: { label: 'Sprinklered', defaultChecked: true } },
    });
    try {
      const s = await boxStyle(page, 'k');
      assertColor(s.backgroundColor, c.info, 1, 'checked fill');
      assertColor(s.borderTopColor, c.info, 1, 'checked border');
      for (const bad of ['danger', 'error', 'primary'])
        assert.ok(
          !isColor(s.backgroundColor, c[bad]) || c[bad] === c.info,
          `checked fill is not ${bad}`,
        );
      const glyph = await boxStyle(page, 'k', '::before');
      assert.match(glyph.content, /✓/, 'checked draws a ✓');
      assertColor(glyph.color, c.surface, 1, '✓ colour');
    } finally {
      await context.close();
    }
  });

  test(`[${theme}] focus ring unchanged: 2 px solid primary, 2 px offset`, async () => {
    const c = await tokens(theme);
    const { context, page } = await open({ theme, cases: { f: { label: 'Global deal' } } });
    try {
      await page.keyboard.press('Tab');
      const s = await boxStyle(page, 'f');
      assert.equal(s.outlineStyle, 'solid');
      assert.equal(s.outlineWidth, '2px');
      assert.equal(s.outlineOffset, '2px');
      assertColor(s.outlineColor, c.primary, 1, 'focus ring');
    } finally {
      await context.close();
    }
  });
}

// ---------- Stories: unchecked, checked, disabled and focused, in both themes ----------
const storyBlocks = () =>
  [...STORIES.matchAll(/export const (\w+)\s*:\s*Story\s*=\s*\{([\s\S]*?)\n\};/g)].map((m) => ({
    name: m[1],
    body: m[2],
  }));
const statesComponent = STORIES.match(/const States[\s\S]*?\n\);/)?.[0] ?? '';

for (const theme of THEMES) {
  test(`stories [${theme}] a forced-${theme} story shows unchecked, checked and disabled`, () => {
    const forced = storyBlocks().filter((b) => b.body.includes(`name="${theme}"`));
    const shows = (re) =>
      forced.some((b) => re.test(b.body) || (/<States/.test(b.body) && re.test(statesComponent)));
    assert.ok(forced.length > 0, `no story forces the ${theme} theme`);
    assert.ok(
      shows(/<Checkbox(?![^>]*defaultChecked)(?![^>]*disabled)[^>]*\/>/),
      `${theme}: unchecked`,
    );
    assert.ok(shows(/<Checkbox[^>]*defaultChecked/), `${theme}: checked`);
    assert.ok(shows(/<Checkbox[^>]*disabled/), `${theme}: disabled`);
  });

  test(`stories [${theme}] a forced-${theme} story focuses the box and its play asserts the ring`, () => {
    const focused = storyBlocks().filter(
      (b) =>
        b.body.includes(`name="${theme}"`) &&
        /play:/.test(b.body) &&
        /(userEvent\.tab\(|\.focus\()/.test(b.body) &&
        /outline/.test(b.body),
    );
    assert.ok(
      focused.length > 0,
      `no ${theme}-theme story focuses the Checkbox and asserts the focus ring (found: ${storyBlocks()
        .filter((b) => /userEvent\.tab\(/.test(b.body))
        .map((b) => b.name)
        .join(', ')})`,
    );
  });
}
