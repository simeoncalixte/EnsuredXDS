import test from 'node:test';
import assert from 'node:assert/strict';
import { palette, xdsThemes, cssVariables } from '../dist/palette.js';
import { readFileSync } from 'node:fs';
const luminance = (hex) => {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
    .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
};
const contrast = (a, b) => {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
test('approved palette remains exact', () =>
  assert.deepEqual(palette, {
    obsidian: '#17191D',
    vermilion: '#FF563B',
    paper: '#F3F1EA',
    powderBlue: '#97B8C3',
    stone: '#D5D0C3',
    gunmetal: '#41454A',
    salmon: '#FF9A83',
    blueHaze: '#D6E7EC',
    pewter: '#A7A297',
    offWhite: '#FFFCF6',
  }));
for (const [name, { colors: c }] of Object.entries(xdsThemes)) {
  test(`${name}: readable text, actions and semantic states`, () => {
    const pairs = [
      ['onPrimary', 'primary'],
      ['onPrimary', 'primaryHover'],
      ['onPrimaryContainer', 'primaryContainer'],
      ['onSecondaryContainer', 'secondaryContainer'],
      ['onErrorContainer', 'errorContainer'],
    ];
    for (const bg of [
      'background',
      'surfacePanel',
      'surfaceRaised',
      'surfaceHigh',
      'surfaceElevated',
    ])
      for (const fg of ['textPrimary', 'textSecondary', 'primary', 'success', 'warning', 'danger'])
        pairs.push([fg, bg]);
    for (const [fg, bg] of pairs)
      assert.ok(
        contrast(c[fg], c[bg]) >= 4.5,
        `${name} ${fg}/${bg}: ${contrast(c[fg], c[bg]).toFixed(2)}`,
      );
  });
  test(`${name}: CSS contract includes all semantic tokens`, () => {
    const vars = cssVariables(xdsThemes[name]);
    for (const [k, v] of Object.entries(c)) {
      if (k === 'navItemBackground') continue;
      const key = '--xds-' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
      assert.equal(vars[key], v);
      assert.ok(
        readFileSync(new URL('../dist/colors.css', import.meta.url), 'utf8')
          .toLowerCase()
          .includes(`${key}: ${v};`.toLowerCase()),
      );
    }
  });
}

// AIN-414: FormField labels sit on every surface level; their token must reach
// WCAG 2.2 AA (4.5:1) on all of them in both themes.
test('FormField label token reaches 4.5:1 on every surface level in both themes', () => {
  const surfaces = [
    'background',
    'surface',
    'surfaceContainerLow',
    'surfaceContainer',
    'surfaceContainerHigh',
    'surfaceContainerHighest',
    'surfaceRaised',
  ];
  for (const theme of Object.values(xdsThemes)) {
    for (const surface of surfaces) {
      const ratio = contrast(theme.colors.onSurfaceVariant, theme.colors[surface]);
      assert.ok(ratio >= 4.5, `${theme.name} onSurfaceVariant on ${surface}: ${ratio.toFixed(2)}`);
    }
  }
  const source = readFileSync(new URL('../src/components/FormField.tsx', import.meta.url), 'utf8');
  assert.match(source, /const FIELD_LABEL = colors\.onSurfaceVariant;/);
  assert.match(source, /color: \$\{FIELD_LABEL\};/);
});

// AIN-677 / AIN-674: Pine Reserve role set, deprecated-alias mapping and contrast gate.
import { pineReserve, legacyRoleMap } from '../dist/palette.js';
import { readdirSync, statSync } from 'node:fs';

const hue = (hex) => {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255);
  const max = Math.max(r, g, b),
    d = max - Math.min(r, g, b);
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const SURFACES = ['bg', 'surface1', 'surface2', 'surface3'];
const FILLS = ['brand', 'brandHover', 'danger', 'warning', 'success', 'info'];
const SUBTLES = ['brandSubtle', 'dangerSubtle', 'warningSubtle', 'successSubtle', 'infoSubtle'];

for (const [name, r] of Object.entries(pineReserve)) {
  const check = (fg, bg, target) =>
    assert.ok(
      contrast(r[fg], r[bg]) >= target,
      `${name} ${fg} on ${bg}: ${contrast(r[fg], r[bg]).toFixed(2)} < ${target}`,
    );
  test(`${name}: Pine Reserve meets every AIN-674 contrast target`, () => {
    for (const s of SURFACES) {
      check('textPrimary', s, 7);
      check('textSecondary', s, 4.5);
      check('border', s, 3);
      check('focus', s, 3);
    }
    for (const s of ['bg', 'surface1', 'surface2'])
      for (const m of ['moneyPositive', 'moneyNegative']) check(m, s, 7);
    for (const f of FILLS) check('onFill', f, 7);
    for (const f of FILLS) check(f, 'surface1', 4.5);
    for (const s of SUBTLES) check('textPrimary', s, 7);
    for (const f of ['danger', 'warning', 'success', 'info']) check(f, f + 'Subtle', 4.5);
    for (let i = 1; i <= 6; i++)
      for (const s of ['bg', 'surface1', 'surface2']) check('series' + i, s, 3);
  });
  test(`${name}: adjacent surfaces are at least 1.25:1 apart`, () => {
    for (const [a, b] of [
      ['bg', 'surface1'],
      ['surface1', 'surface2'],
      ['surface2', 'surface3'],
    ])
      assert.ok(
        contrast(r[a], r[b]) >= 1.25,
        `${name} ${a}/${b}: ${contrast(r[a], r[b]).toFixed(2)}`,
      );
  });
  test(`${name}: brand and danger fills differ in contrast or hue family`, () => {
    const c = contrast(r.brand, r.danger);
    const delta = Math.abs(hue(r.brand) - hue(r.danger));
    const hueGap = Math.min(delta, 360 - delta);
    assert.ok(
      c >= 3 || hueGap >= 60,
      `${name} brand/danger: ${c.toFixed(2)}:1, ${hueGap.toFixed(0)}deg`,
    );
  });
  test(`${name}: success and info are distinct fills (they need labels/icons too)`, () => {
    assert.notEqual(r.success.toLowerCase(), r.info.toLowerCase());
  });
}

test('every legacy role still resolves, through the mapping table, to its new role', () => {
  assert.equal(Object.keys(legacyRoleMap).length, 48);
  for (const theme of Object.values(xdsThemes))
    for (const [legacy, role] of Object.entries(legacyRoleMap))
      assert.equal(theme.colors[legacy], pineReserve[theme.name][role], `${theme.name} ${legacy}`);
});

test('colors.css carries every Pine Reserve role in both themes', () => {
  const css = readFileSync(new URL('../dist/colors.css', import.meta.url), 'utf8').toLowerCase();
  for (const theme of ['dark', 'light'])
    for (const [role, value] of Object.entries(pineReserve[theme])) {
      const key = '--xds-role-' + role.replace(/[A-Z0-9]+/g, (m) => '-' + m.toLowerCase());
      assert.ok(css.includes(`${key}: ${value.toLowerCase()};`), `${theme} ${key}`);
    }
});

test('no hard-coded colour literal in src/components (code, not comments)', () => {
  const walk = (dir) =>
    readdirSync(dir).flatMap((f) => {
      const p = `${dir}/${f}`;
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
    });
  const root = new URL('../src/components', import.meta.url).pathname;
  const found = [];
  for (const file of walk(root)) {
    const code = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const m of code.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])|\brgba?\(\s*\d/g))
      found.push(`${file.replace(root, '')}: ${m[0]}`);
  }
  assert.deepEqual(found, []);
});

// AIN-724: a legacy role used as a *text* colour (colors.surface is allowed: glyphs drawn on a filled control) must not resolve to a tint, surface or bg role.
test('legacy roles used as text colour resolve to readable roles', () => {
  const root = new URL('../src/components/', import.meta.url).pathname;
  const bad = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = dir + f;
      if (statSync(p).isDirectory()) walk(p + '/');
      else if (/\.tsx?$/.test(f)) {
        const code = readFileSync(p, 'utf8');
        for (const m of code.matchAll(/(?<![-\w])color:\s*\$\{colors\.(\w+)\}/g)) {
          const role = legacyRoleMap[m[1]];
          if (m[1] !== 'surface' && role && /Subtle$|^surface|^bg$/.test(role))
            bad.push(`${f}: colors.${m[1]} -> ${role}`);
        }
      }
    }
  };
  walk(root);
  assert.deepEqual(bad, []);
});

test('Log out button text (errorSoft) meets 4.5:1 on surface1 in both themes', () => {
  for (const theme of Object.values(xdsThemes))
    assert.ok(
      contrast(theme.colors.errorSoft, theme.colors.surfaceLow ?? theme.colors.surface) >= 4.5,
      theme.name,
    );
});

// AIN-725: components read Pine Reserve roles only; the deprecated raw ramps must not be referenced
// (property access, destructuring, or imported from palette/colors).
test('no src/components file references the deprecated raw ramps (palette, brand, neutral, dataViz)', () => {
  const walk = (dir) =>
    readdirSync(dir).flatMap((f) => {
      const p = `${dir}/${f}`;
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(f) ? [p] : [];
    });
  const root = new URL('../src/components', import.meta.url).pathname;
  const found = [];
  for (const file of walk(root)) {
    const code = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    for (const m of code.matchAll(/\bcolors\s*\.\s*(dataViz|brand|neutral|palette)\b/g))
      found.push(`${file.replace(root, '')}: ${m[0]}`);
    for (const m of code.matchAll(
      /import\s*\{([^}]*)\}\s*from\s*['"][^'"]*(?:palette|colors)(?:\.js)?['"]/g,
    ))
      for (const name of m[1].split(',').map((n) => n.trim().split(/\s+as\s+/)[0]))
        if (['dataViz', 'brand', 'neutral', 'palette'].includes(name))
          found.push(`${file.replace(root, '')}: import ${name}`);
    for (const m of code.matchAll(
      /\{[^}]*\b(dataViz|brand|neutral|palette)\b[^}]*\}\s*=\s*colors\b/g,
    ))
      found.push(`${file.replace(root, '')}: destructure ${m[1]}`);
  }
  assert.deepEqual(found, []);
});

test('chart series roles keep contrast >= 3:1 against bg, surface1 and surface2 in both themes', () => {
  const lum = (hex) => {
    const c = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  for (const theme of ['light', 'dark'])
    for (let i = 1; i <= 6; i++)
      for (const surface of ['bg', 'surface1', 'surface2']) {
        const r = ratio(pineReserve[theme][`series${i}`], pineReserve[theme][surface]);
        assert.ok(r >= 3, `${theme} series${i} on ${surface} = ${r.toFixed(2)}`);
      }
});

// AIN-782: danger text (ValidationMessage -> dangerBright / danger) must reach 4.5:1 on every surface level in both themes.
test('danger text reaches 4.5:1 on every surface level in both themes', () => {
  const surfaces = [
    'surface',
    'surfaceVariant',
    'surfaceContainer',
    'surfaceContainerHigh',
    'surfaceContainerHighest',
  ];
  for (const theme of Object.values(xdsThemes))
    for (const role of ['danger', 'dangerBright', 'error'])
      for (const surface of surfaces) {
        const ratio = contrast(theme.colors[role], theme.colors[surface]);
        assert.ok(ratio >= 4.5, `${theme.name} ${role} on ${surface}: ${ratio.toFixed(2)}`);
      }
});
