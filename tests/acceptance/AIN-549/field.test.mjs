// AIN-549 acceptance (Test Agent): XDS labelled-field wrapper `Field` for Select, CurrencyInput
// and Textarea, with hint/error description, invalid and "changed (unsaved)" states.
//
// Server-rendered checks of the markup and the styled-components CSS the wrapper ships, against
// the ticket's acceptance criteria, the BA additions (comment 13130) and the Architecture & Design
// comment (13387: `Field` in src/components/Field.tsx, context-based association, "Unsaved" text
// tag, label = onSurfaceVariant). Interaction (typing, exact decimal round-trip, viewports) is in
// src/stories/acceptance/AIN-549.stories.tsx.
//
// Run: node --test --test-concurrency=1 "tests/acceptance/AIN-549/*.test.mjs"
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createServer as createHttpServer } from 'node:http';

const repo = new URL('../../../', import.meta.url);
const FIELD_PATH = 'src/components/Field.tsx';
const fieldMissing = !existsSync(new URL(FIELD_PATH, repo));

let server;
let mods;
const load = async () => {
  if (mods) return mods;
  if (fieldMissing)
    assert.fail(
      `AIN-549 AC1: ${FIELD_PATH} does not exist — XDS exports no labelled Field wrapper`,
    );
  server = await createServer({
    root: new URL('.', repo).pathname,
    configFile: false,
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  const [field, select, textarea, currency, palette, sc] = await Promise.all([
    server.ssrLoadModule('/src/components/Field.tsx'),
    server.ssrLoadModule('/src/components/Select.tsx'),
    server.ssrLoadModule('/src/components/Textarea.tsx'),
    server.ssrLoadModule('/src/components/CurrencyInput.tsx'),
    server.ssrLoadModule('/src/palette.ts'),
    server.ssrLoadModule('styled-components'),
  ]);
  const Field = field.Field ?? field.default;
  assert.equal(typeof Field, 'function', `${FIELD_PATH} must export a Field component`);
  mods = {
    Field,
    Select: select.Select ?? select.default,
    Textarea: textarea.Textarea ?? textarea.default,
    CurrencyInput: currency.CurrencyInput ?? currency.default,
    xdsThemes: palette.xdsThemes,
    ServerStyleSheet: sc.ServerStyleSheet ?? sc.default?.ServerStyleSheet,
  };
  return mods;
};
test.after(async () => {
  await server?.close();
});

const h = React.createElement;
const LABEL = 'Construction class';

// ---------- markup helpers ----------
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? [];
const attr = (tag, a) => tag?.match(new RegExp(`\\s${a}="([^"]*)"`))?.[1];
const hasAttr = (tag, a) => new RegExp(`\\s${a}(="[^"]*")?[\\s>/]`).test(tag ?? '');
const byId = (html, id) => {
  const m = html.match(new RegExp(`<(\\w+)\\b[^>]*\\sid="${id}"[^>]*>([\\s\\S]*?)</\\1>`));
  return m ? m[2].replace(/<[^>]+>/g, '').trim() : undefined;
};
const labelFor = (html, controlId) => {
  const m = html.match(new RegExp(`<label\\b[^>]*\\sfor="${controlId}"[^>]*>([\\s\\S]*?)</label>`));
  return m ? m[1] : undefined;
};
const text = (s) =>
  (s ?? '')
    .replace(/<[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/[^>]+>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Accessible name of a single control rendered inside Field (label[for] or aria-labelledby). */
const accessibleName = (html, controlTag) => {
  const ids = attr(controlTag, 'aria-labelledby');
  if (ids)
    return ids
      .split(/\s+/)
      .map((id) => byId(html, id))
      .join(' ')
      .trim();
  const id = attr(controlTag, 'id');
  assert.ok(id, `control has neither id nor aria-labelledby: ${controlTag}`);
  const lbl = labelFor(html, id);
  assert.ok(lbl !== undefined, `no <label for="${id}"> for ${controlTag}`);
  return text(lbl);
};
const describedBy = (html, controlTag) =>
  (attr(controlTag, 'aria-describedby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => {
      const t = byId(html, id);
      assert.ok(t !== undefined, `aria-describedby references missing id "${id}"`);
      return t;
    });

const options = [
  h('option', { key: 'a', value: '' }, 'Select…'),
  h('option', { key: 'b', value: 'frame' }, 'Frame'),
];

const renderSelect = (M, props = {}, controlProps = {}) =>
  renderToStaticMarkup(
    h(
      M.Field,
      { label: LABEL, ...props },
      h(M.Select, { value: '', onChange: () => {}, ...controlProps }, options),
    ),
  );
const renderTextarea = (M, props = {}, controlProps = {}) =>
  renderToStaticMarkup(
    h(
      M.Field,
      { label: 'Underwriting notes', ...props },
      h(M.Textarea, { value: '', onChange: () => {}, ...controlProps }),
    ),
  );
const renderCurrency = (M, props = {}, controlProps = {}) =>
  renderToStaticMarkup(
    h(
      M.Field,
      { label: 'Total insured value', ...props },
      h(M.CurrencyInput, {
        label: 'Total insured value',
        valueDecimal: '250000000.50',
        currencyCode: 'USD',
        onDecimalChange: () => {},
        onCurrencyChange: () => {},
        ...controlProps,
      }),
    ),
  );
const amountTag = (html) =>
  tags(html, 'input').find(
    (t) =>
      attr(t, 'aria-label')?.endsWith('amount') ||
      hasAttr(t, 'inputmode') ||
      attr(t, 'type') === 'text',
  );

// ---------- AC1: one exported wrapper that accepts any XDS control ----------
test('AC1: Field is exported from the package entry points', () => {
  assert.ok(!fieldMissing, `${FIELD_PATH} does not exist`);
  const index = readFileSync(new URL('src/index.ts', repo), 'utf8');
  assert.match(
    index,
    /export \* from '\.\/components\/Field\.js';|export \{[^}]*\bField\b[^}]*\} from '\.\/components\/Field\.js'/,
  );
  const components = readFileSync(new URL('src/components/index.ts', repo), 'utf8');
  assert.match(components, /\bField\b[^\n]*from '\.\/Field\.js'/);
});

test('AC1: Field wraps Select, CurrencyInput and Textarea as plain children', async () => {
  const M = await load();
  assert.equal(tags(renderSelect(M), 'select').length, 1, 'Select child not rendered');
  assert.equal(tags(renderTextarea(M), 'textarea').length, 1, 'Textarea child not rendered');
  const cur = renderCurrency(M);
  assert.equal(tags(cur, 'select').length, 1, 'CurrencyInput currency select not rendered');
  assert.ok(amountTag(cur), 'CurrencyInput amount input not rendered');
});

test('AC1 (design 13387): FormField is unchanged and stays the text/date/number shortcut', () => {
  const src = readFileSync(new URL('src/components/FormField.tsx', repo), 'utf8');
  assert.match(src, /export const FormField: React\.FC<FormFieldProps>/);
  assert.match(src, /<FieldInput/);
});

// ---------- AC2: accessible name = visible label; aria-required ----------
test('AC2: Select — <label for> names the control with exactly the visible label', async () => {
  const M = await load();
  const html = renderSelect(M);
  const sel = tags(html, 'select')[0];
  assert.equal(accessibleName(html, sel), LABEL);
  assert.ok(!hasAttr(sel, 'aria-required'), 'aria-required must not be set when not required');
});

test('AC2: Textarea — accessible name equals visible label', async () => {
  const M = await load();
  const html = renderTextarea(M);
  assert.equal(accessibleName(html, tags(html, 'textarea')[0]), 'Underwriting notes');
});

test('AC2 (design 13387 §3): CurrencyInput — group and amount are named by the visible label, currency select by "<label> currency"', async () => {
  const M = await load();
  const html = renderCurrency(M);
  const group = tags(html, 'div').find((t) => attr(t, 'role') === 'group');
  assert.ok(group, 'CurrencyInput inside Field must render role="group"');
  assert.equal(accessibleName(html, group), 'Total insured value');
  assert.equal(accessibleName(html, amountTag(html)), 'Total insured value');
  assert.equal(attr(tags(html, 'select')[0], 'aria-label'), 'Total insured value currency');
});

test('AC2: required exposes aria-required="true" on every control; the asterisk is decorative', async () => {
  const M = await load();
  for (const [name, html, tag] of [
    ['Select', renderSelect(M, { required: true }), (x) => tags(x, 'select')[0]],
    ['Textarea', renderTextarea(M, { required: true }), (x) => tags(x, 'textarea')[0]],
    ['CurrencyInput', renderCurrency(M, { required: true }), amountTag],
  ]) {
    assert.equal(attr(tag(html), 'aria-required'), 'true', `${name}: aria-required missing`);
    const name2 = accessibleName(html, tag(html));
    assert.ok(
      !name2.includes('*'),
      `${name}: the required marker must not be part of the name ("${name2}")`,
    );
  }
});

// ---------- AC3: hint + error via aria-describedby; aria-invalid only when invalid ----------
test('AC3: hint alone is the description; aria-invalid is absent when valid', async () => {
  const M = await load();
  const html = renderSelect(M, { hint: 'As per the survey report' });
  const sel = tags(html, 'select')[0];
  assert.deepEqual(describedBy(html, sel), ['As per the survey report']);
  assert.ok(attr(sel, 'aria-invalid') !== 'true', 'aria-invalid must not be "true" while valid');
});

test('AC3: invalid — aria-invalid="true" and describedby = hint then error, in that order', async () => {
  const M = await load();
  const hint = 'As per the survey report';
  const error = 'Choose a construction class';
  for (const [name, html, tag] of [
    ['Select', renderSelect(M, { hint, error }), (x) => tags(x, 'select')[0]],
    ['CurrencyInput', renderCurrency(M, { hint, error }), amountTag],
  ]) {
    const t = tag(html);
    assert.equal(attr(t, 'aria-invalid'), 'true', `${name}: aria-invalid`);
    const d = describedBy(html, t);
    assert.ok(
      d.indexOf(hint) >= 0 && d.indexOf(error) > d.indexOf(hint),
      `${name}: describedby ${JSON.stringify(d)}`,
    );
  }
});

test('AC3 (design 13387 §2): Textarea keeps its character counter in aria-describedby next to hint and error', async () => {
  const M = await load();
  const html = renderTextarea(
    M,
    { hint: 'Max 200 characters', error: 'Notes are required' },
    { maxLength: 200, showCount: true },
  );
  const ta = tags(html, 'textarea')[0];
  assert.equal(attr(ta, 'aria-invalid'), 'true');
  const d = describedBy(html, ta);
  assert.ok(d.includes('Max 200 characters'), `hint missing: ${JSON.stringify(d)}`);
  assert.ok(d.includes('Notes are required'), `error missing: ${JSON.stringify(d)}`);
  assert.ok(
    d.some((x) => /0\s*\/\s*200/.test(x)),
    `counter dropped: ${JSON.stringify(d)}`,
  );
});

test('AC3 (design 13387 §2): explicit control props win over Field context', async () => {
  const M = await load();
  const html = renderSelect(M, { id: 'ctx-id' }, { id: 'explicit-id' });
  const sel = tags(html, 'select')[0];
  assert.equal(attr(sel, 'id'), 'explicit-id');
});

// ---------- AC4: invalid + changed states; changed not by colour alone ----------
test('AC4: changed (unsaved) shows a text cue "Unsaved" that is announced (not aria-hidden)', async () => {
  const M = await load();
  for (const [name, html] of [
    ['Select', renderSelect(M, { changed: true })],
    ['Textarea', renderTextarea(M, { changed: true })],
    ['CurrencyInput', renderCurrency(M, { changed: true })],
  ]) {
    assert.match(text(html), /\bUnsaved\b/, `${name}: no visible "Unsaved" text in changed state`);
  }
  const plain = renderSelect(M);
  assert.doesNotMatch(
    text(plain),
    /\bUnsaved\b/,
    '"Unsaved" must only appear in the changed state',
  );
});

test('AC4: disabled propagates to the control', async () => {
  const M = await load();
  assert.ok(hasAttr(tags(renderSelect(M, { disabled: true }), 'select')[0], 'disabled'), 'Select');
  assert.ok(
    hasAttr(tags(renderTextarea(M, { disabled: true }), 'textarea')[0], 'disabled'),
    'Textarea',
  );
  const cur = renderCurrency(M, { disabled: true });
  assert.ok(hasAttr(amountTag(cur), 'disabled'), 'CurrencyInput amount');
});

// ---------- AC4 tokens only + AC5 contrast ----------
const SURFACES = [
  'background',
  'surface',
  'surfaceVariant',
  'surfaceContainerLow',
  'surfaceContainer',
  'surfaceContainerHigh',
  'surfaceContainerHighest',
  'surfaceLow',
  'surfacePanel',
  'surfaceRaised',
  'surfaceHigh',
  'surfaceElevated',
];
const lum = (hex) => {
  const rgb = hex
    .slice(1, 7)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};
const ratio = (a, b) => {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const camel = (kebab) => kebab.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** Render with a ServerStyleSheet; return markup and a map of class -> declared `color:` values. */
const renderWithCss = (M, element) => {
  const sheet = new M.ServerStyleSheet();
  try {
    const html = renderToStaticMarkup(sheet.collectStyles(element));
    const css = sheet.getStyleTags();
    return { html, css };
  } finally {
    sheet.seal();
  }
};
/** The `color:` declared for the element whose text is `needle`, as an XDS token name. */
const tokenColorOf = (html, css, needle) => {
  // Innermost element: no tag between its opening and the text.
  const m = html.match(new RegExp(`<(\\w+)\\b([^>]*)>[^<]*${needle}`));
  assert.ok(m, `no element containing "${needle}"`);
  const classes = (attr(`<x ${m[2]}>`, 'class') ?? '').split(/\s+/).filter(Boolean);
  for (const cls of classes.reverse()) {
    const rule = css.match(new RegExp(`\\.${cls}\\{([^}]*)\\}`));
    const color = rule?.[1].match(/(?:^|;)color:([^;]+)/)?.[1];
    if (!color) continue;
    const v = color.match(/var\(--xds-([a-z-]+)/);
    assert.ok(v, `"${needle}" colour is not an XDS token (AC4 tokens only): ${color}`);
    return camel(v[1]);
  }
  return assert.fail(`no colour rule found for "${needle}" (classes ${classes.join(' ')})`);
};

test('AC4 + AC5: label, hint, error and "Unsaved" use XDS tokens that reach 4.5:1 on every surface, light and dark', async () => {
  const M = await load();
  const { html, css } = renderWithCss(
    M,
    h(
      M.Field,
      { label: 'Contrast label', hint: 'Contrast hint', error: 'Contrast error', changed: true },
      h(M.Select, { value: '', onChange: () => {} }, options),
    ),
  );
  const failures = [];
  for (const needle of ['Contrast label', 'Contrast hint', 'Contrast error', 'Unsaved']) {
    const token = tokenColorOf(html, css, needle);
    for (const theme of Object.values(M.xdsThemes)) {
      const fg = theme.colors[token];
      assert.ok(fg, `token ${token} missing from theme ${theme.name}`);
      for (const s of SURFACES) {
        const r = ratio(fg, theme.colors[s]);
        if (r < 4.5) failures.push(`${needle} (${token}) on ${theme.name}/${s}: ${r.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test('AC5 (AIN-414 stays fixed): the Field label uses onSurfaceVariant', async () => {
  const M = await load();
  const { html, css } = renderWithCss(
    M,
    h(M.Field, { label: 'Token label' }, h(M.Select, { value: '', onChange: () => {} }, options)),
  );
  assert.equal(tokenColorOf(html, css, 'Token label'), 'onSurfaceVariant');
});

// ---------- BA AC5: wrapper never coerces CurrencyInput decimals ----------
test('BA AC5: CurrencyInput inside Field shows the exact decimal and keeps the currency', async () => {
  const M = await load();
  const html = renderCurrency(
    M,
    { changed: true, error: 'Check the value' },
    {
      valueDecimal: '9007199254740993.07',
      currencyCode: 'GBP',
    },
  );
  assert.equal(attr(amountTag(html), 'value')?.replace(/,/g, ''), '9007199254740993.07');
  const cur = html.match(/<select\b[^>]*>([\s\S]*?)<\/select>/)[1];
  assert.match(cur, /<option[^>]*value="GBP"[^>]*selected=""/);
});
