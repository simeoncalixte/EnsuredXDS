// AIN-569 acceptance (Test Agent): Design Review build-match findings on the AIN-509 Checkbox
// (EnsuredXDS #80). Source of truth: AIN-569 AC1-AC6, Design Review 12396 (AIN-509) and the
// approved spec design/AIN-509/README.md (rows 28-38). AC7/AC8 are process evidence (check
// runs, Jira attachments, Design Review re-match), not tests; see README.md.
//
// Run: PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs \
//      node --test --test-concurrency=1 "tests/acceptance/AIN-569/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THEMES, assertColor, boxStyle, boxes, close, isColor, load, open } from './harness.mjs';

test.after(close);

const SOURCE = readFileSync(
  new URL('../../../src/components/Checkbox.tsx', import.meta.url),
  'utf8',
);
const STORIES = readFileSync(
  new URL('../../../src/stories/form-elements/Checkbox.stories.tsx', import.meta.url),
  'utf8',
);
const tokens = async (theme) => (await load()).xdsThemes[theme].colors;

// ---------- AC1: checked + aria-invalid keeps the info fill and the ✓; only the border is error ----------
for (const theme of THEMES) {
  test(`AC1 [${theme}] checked + aria-invalid keeps the info fill and the visible ✓, border is error`, async () => {
    const c = await tokens(theme);
    const { context, page } = await open({
      theme,
      cases: {
        ci: { label: 'Attestation confirmed', 'aria-invalid': 'true', defaultChecked: true },
        ui: { label: 'Attestation', 'aria-invalid': 'true' },
      },
    });
    try {
      const s = await boxStyle(page, 'ci');
      assertColor(s.backgroundColor, c.info, 1, 'checked+invalid fill');
      assertColor(s.borderTopColor, c.error, 1, 'checked+invalid border is the error token');
      const glyph = await boxStyle(page, 'ci', '::before');
      assert.match(glyph.content, /✓/, '::before draws the ✓');
      assertColor(glyph.color, c.surface, 1, '✓ colour');

      // Checked+invalid must not render identically to unchecked+invalid (the DR 12396 bug).
      const u = await boxStyle(page, 'ui');
      assert.notEqual(
        s.backgroundColor,
        u.backgroundColor,
        'checked+invalid ≠ unchecked+invalid fill',
      );
      assert.equal(u.backgroundColor, 'rgba(0, 0, 0, 0)', 'unchecked+invalid stays unfilled');
      assertColor(u.borderTopColor, c.error, 1, 'unchecked+invalid border');
    } finally {
      await context.close();
    }
  });
}

test('AC1 a CheckedInvalid story exists in both themes and its play asserts fill and glyph', () => {
  for (const name of ['CheckedInvalidDark', 'CheckedInvalidLight'])
    assert.match(
      STORIES,
      new RegExp(`export const ${name}\\b[\\s\\S]*?play:`),
      `${name} has a play`,
    );
  const play = STORIES.match(/const CheckedInvalidPlay[\s\S]*?\n\};/)?.[0] ?? '';
  assert.match(play, /backgroundColor/, 'play asserts the fill');
  assert.match(play, /::before[\s\S]*\\u2713/, 'play asserts the ✓ glyph');
});

// ---------- AC2: box stays 18 px; the 24 px / 44 px target is the label row ----------
const AC2_CASES = {
  labelled: { label: 'Sprinklered' },
  unlabelled: { 'aria-label': 'Sprinklered' },
};

for (const width of [1280, 768]) {
  test(`AC2 [fine pointer, ${width}] box 18×18; label row ≥ 24 px high`, async () => {
    const { context, page } = await open({ theme: 'dark', width, cases: AC2_CASES });
    try {
      const b = await boxes(page, 'labelled');
      assert.deepEqual(b.box, { width: 18, height: 18 }, 'box is 18×18');
      assert.ok(b.row, 'the box sits inside a <label> row');
      assert.ok(b.row.height >= 24, `label row height ${b.row.height} ≥ 24`);
      assert.ok(b.row.height < 44, `fine pointer at ${width}: row is not the 44 px coarse target`);
    } finally {
      await context.close();
    }
  });
}

test('AC2 [fine pointer, 1280] an unlabelled box still has a 24 × 24 target around an 18 px box (DR 12396 fix 2)', async () => {
  const { context, page } = await open({ theme: 'dark', cases: AC2_CASES });
  try {
    const b = await boxes(page, 'unlabelled');
    assert.deepEqual(b.box, { width: 18, height: 18 }, 'box is 18×18');
    assert.ok(b.row, 'unlabelled box is wrapped');
    assert.ok(
      b.row.width >= 24 && b.row.height >= 24,
      `unlabelled target ${b.row.width}×${b.row.height} must be ≥ 24×24`,
    );
  } finally {
    await context.close();
  }
});

for (const [name, opts] of [
  ['coarse pointer, 375', { width: 375, coarse: true }],
  ['coarse pointer, 1280', { width: 1280, coarse: true }],
  ['fine pointer, 375 (≤ 480 px, AC6)', { width: 375, coarse: false }],
]) {
  test(`AC2+AC6 [${name}] box stays 18×18; label row ≥ 44 px; unlabelled target ≥ 44×44`, async () => {
    const { context, page } = await open({ theme: 'dark', cases: AC2_CASES, ...opts });
    try {
      const b = await boxes(page, 'labelled');
      assert.deepEqual(b.box, { width: 18, height: 18 }, 'box stays 18×18 (never a 44 px square)');
      assert.ok(b.row.height >= 44, `label row height ${b.row.height} ≥ 44`);
      const u = await boxes(page, 'unlabelled');
      assert.deepEqual(u.box, { width: 18, height: 18 }, 'unlabelled box stays 18×18');
      assert.ok(
        u.row && u.row.width >= 44 && u.row.height >= 44,
        `unlabelled target ${u.row?.width}×${u.row?.height} must be ≥ 44×44`,
      );
    } finally {
      await context.close();
    }
  });
}

test('AC6 the coarse-target media query also matches max-width: 480px (source)', () => {
  assert.match(SOURCE, /@media[^{]*\(pointer:\s*coarse\)[^{]*\(max-width:\s*480px\)/);
});

// ---------- AC3: hover = onSurfaceVariant border + 4 px onSurface 10 % halo ----------
for (const theme of THEMES) {
  test(`AC3 [${theme}] real-pointer hover: onSurfaceVariant border and a 4 px onSurface 10% halo`, async () => {
    const c = await tokens(theme);
    const { context, page } = await open({ theme, cases: { h: { label: 'Hover me' } } });
    try {
      const rest = await boxStyle(page, 'h');
      assertColor(rest.borderTopColor, c.outline, 1, 'rest border is outline');
      assert.equal(rest.boxShadow, 'none', 'no halo at rest');
      await page.hover('[data-case="h"] input');
      const s = await boxStyle(page, 'h');
      assertColor(s.borderTopColor, c.onSurfaceVariant, 1, 'hover border');
      const m = s.boxShadow.match(/^(.*?\))\s+0px\s+0px\s+0px\s+4px$/);
      assert.ok(m, `hover halo is a 4 px spread ring: got "${s.boxShadow}"`);
      assertColor(m[1], c.onSurface, 0.1, 'halo colour');
    } finally {
      await context.close();
    }
  });
}

test('AC3 a Hover story exists', () => {
  assert.match(STORIES, /export const Hover\b/);
});

// ---------- AC4: focus ring 2 px primary, 2 px offset ----------
for (const theme of THEMES) {
  test(`AC4 [${theme}] keyboard focus: 2 px solid primary ring with a 2 px offset (also on an errored box)`, async () => {
    const c = await tokens(theme);
    const { context, page } = await open({
      theme,
      cases: { f: { label: 'Focus me' }, e: { label: 'Required', 'aria-invalid': 'true' } },
    });
    try {
      for (const key of ['f', 'e']) {
        await page.keyboard.press('Tab');
        const s = await boxStyle(page, key);
        assert.equal(s.outlineStyle, 'solid', `${key}: outline style`);
        assert.equal(s.outlineWidth, '2px', `${key}: outline width`);
        assert.equal(s.outlineOffset, '2px', `${key}: outline offset is 2 px, not 3 px`);
        assertColor(s.outlineColor, c.primary, 1, `${key}: ring colour`);
      }
    } finally {
      await context.close();
    }
  });
}

// ---------- AC5: disabled uses outlineVariant 70 %, not opacity ----------
for (const theme of THEMES) {
  test(`AC5 [${theme}] disabled uses outlineVariant 70% tokens, no opacity on the box; label at 60%`, async () => {
    const c = await tokens(theme);
    const { context, page } = await open({
      theme,
      cases: {
        d: { label: 'Unavailable', disabled: true },
        dc: { label: 'Unavailable checked', disabled: true, defaultChecked: true },
      },
    });
    try {
      for (const key of ['d', 'dc']) {
        const s = await boxStyle(page, key);
        assert.equal(s.opacity, '1', `${key}: box opacity`);
        assert.equal(s.filter, 'none', `${key}: no filter dimming`);
        assertColor(s.borderTopColor, c.outlineVariant, 0.7, `${key}: border`);
        const b = await boxes(page, key);
        assert.equal(b.rowOpacity, '1', `${key}: the row is not dimmed as a whole`);
        const labelOpacity = await page.$eval(
          `[data-case="${key}"] label span`,
          (el) => getComputedStyle(el).opacity,
        );
        assert.equal(labelOpacity, '0.6', `${key}: label text dims to 60%`);
      }
      const dc = await boxStyle(page, 'dc');
      assertColor(dc.backgroundColor, c.outlineVariant, 0.7, 'disabled checked fill');
      assert.ok(
        !isColor(dc.backgroundColor, c.info),
        'disabled checked is not an info ("on") fill',
      );
      const d = await boxStyle(page, 'd');
      assert.equal(d.backgroundColor, 'rgba(0, 0, 0, 0)', 'disabled unchecked stays unfilled');
    } finally {
      await context.close();
    }
  });
}

test('AC5 the Checkbox source does not dim the box with opacity', () => {
  const input = SOURCE.match(/const Input = styled\.input`[\s\S]*?`;/)?.[0] ?? '';
  assert.ok(input, 'styled Input block found');
  assert.doesNotMatch(input, /opacity\s*:/, 'no opacity rule on the box');
});
