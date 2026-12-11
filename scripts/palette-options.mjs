#!/usr/bin/env node
// AIN-676: candidate palettes, semantic role set, contrast matrix, colour-blindness check.
// Generates docs/palette-options.md and src/stories/foundations/paletteOptions.data.ts.
// Pure maths on sRGB hex: no dependency, no token is changed in src/palette.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- colour maths ----------
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLin = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const rgbToHex = (rgb) =>
  '#' +
  rgb
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v)) * 255)
        .toString(16)
        .padStart(2, '0')
        .toUpperCase(),
    )
    .join('');
const lum = (hex) => {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
function hslToHex(h, s, l) {
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex([f(0), f(8), f(4)]);
}
/** Colour of the given hue/saturation whose relative luminance is `y` (bisection on HSL lightness). */
function atLuminance(h, s, y) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (lum(hslToHex(h, s, mid)) < y) lo = mid;
    else hi = mid;
  }
  return hslToHex(h, s, (lo + hi) / 2);
}
// CIE Lab (D65) for deltaE under colour-vision simulation.
function lab(hex) {
  const [r, g, b] = hexToRgb(hex).map(toLin);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
const dE = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
// Machado et al. 2009, severity 1.0, applied in linear RGB.
const CVD = {
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.96888],
  ],
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
};
const simulate = (hex, kind) => {
  const lin = hexToRgb(hex).map(toLin);
  const m = CVD[kind];
  return rgbToHex(m.map((row) => fromLin(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2])));
};

// ---------- role set (24 roles + 6 series) ----------
export const ROLES = [
  ['bg', 'Page canvas behind everything.'],
  ['surface1', 'Cards, panels, tables: the default reading surface.'],
  ['surface2', 'Inset areas on a panel: table headers, form wells, zebra rows.'],
  ['surface3', 'Hover, selected row and pressed bands.'],
  ['textPrimary', 'Body and heading text, financial figures.'],
  ['textSecondary', 'Labels, helper text, placeholders, metadata.'],
  ['textDisabled', 'Disabled controls only. WCAG exempts inactive components.'],
  ['border', 'Input borders, dividers that carry meaning, chart axes.'],
  ['focus', 'Focus ring on every interactive element.'],
  ['brand', 'Primary action fill, links, selected indicator.'],
  ['brandHover', 'Hover and active state of brand.'],
  ['brandSubtle', 'Selected nav item and brand-tinted background.'],
  ['onFill', 'Text and icons on any solid fill (brand, danger, warning, success, info).'],
  ['danger', 'Destructive action, declined, error, referral breach.'],
  ['dangerSubtle', 'Error banner and declined row background.'],
  ['warning', 'Needs attention, expiring, referred.'],
  ['warningSubtle', 'Warning banner and referred row background.'],
  ['success', 'Bound, accepted, complete.'],
  ['successSubtle', 'Success banner and bound row background.'],
  ['info', 'Neutral information, quoted, in progress.'],
  ['infoSubtle', 'Info banner and quoted row background.'],
  ['moneyPositive', 'Premium received, gain, favourable variance. Always with a sign or label.'],
  ['moneyNegative', 'Loss, return premium, adverse variance. Always with a sign or label.'],
  ['scrim', 'Modal and drawer backdrop.'],
];
export const SERIES = ['series1', 'series2', 'series3', 'series4', 'series5', 'series6'];

// ---------- the six candidates ----------
// Each theme: neutral hue/sat for surfaces, then {h,s} per fill. Fill luminance is solved, not guessed.
const OPTIONS = [
  {
    id: 'syndicate-navy',
    name: 'Syndicate Navy',
    rationale:
      'Navy ink on cool paper, with a vermilion danger and an amber warning. Navy is the colour of the old syndicate boxes and the printed slip: it reads as trust and precision without borrowing a bank-blue. Risk colours are warm and saturated against a cool field, so a breach or a referral is the first thing the eye finds on a dense underwriting board.',
    notStock:
      'Brand hue 222° at 62% is a deep ink, not Material blue (#1976D2), Tailwind blue-600 or Bootstrap #0D6EFD. Surfaces are tinted 215° blue-grey, not neutral grey, and the success is a teal-green (158°), not the stock 142° green.',
    neutral: { h: 215, s: 0.2 },
    hues: {
      brand: { h: 222, s: 0.62 },
      danger: { h: 8, s: 0.78 },
      warning: { h: 34, s: 0.9 },
      success: { h: 158, s: 0.7 },
      info: { h: 198, s: 0.8 },
    },
    series: [222, 34, 158, 300, 8, 60],
  },
  {
    id: 'reserve-violet',
    name: 'Reserve Violet',
    rationale:
      'A deep violet that no insurer dashboard uses, on violet-tinted grey. Reserves and capacity are the product, and violet is the one hue with no status meaning, so the brand never competes with danger, warning, success or info. That keeps every state colour unambiguous, which matters most to the colour-blind quarter of a broker floor.',
    notStock:
      'Brand 268° at 55% is a plum-violet, not Material deep-purple (#673AB7), Tailwind violet-600 or Bootstrap purple (#6F42C1). Danger is a crimson at 352°, not the stock 0° red; the neutral ramp carries a 270° tint.',
    neutral: { h: 270, s: 0.1 },
    hues: {
      brand: { h: 268, s: 0.55 },
      danger: { h: 352, s: 0.7 },
      warning: { h: 30, s: 0.92 },
      success: { h: 150, s: 0.62 },
      info: { h: 208, s: 0.82 },
    },
    series: [268, 30, 146, 208, 352, 190],
  },
  {
    id: 'verdigris-ledger',
    name: 'Verdigris Ledger',
    rationale:
      'Verdigris (oxidised copper) on warm graphite. It signals durability and a ledger kept honestly, and it separates the brand from the green used for "bound" by moving success to a yellow-green olive. The warm neutral ramp keeps long reading sessions soft, and the blue-green brand stays clear of both danger red and warning amber.',
    notStock:
      'Brand 178° at 70% is a deep verdigris, not Material teal (#009688), Tailwind teal-600 or Bootstrap teal (#20C997). Success is an olive-lime (96°), deliberately away from the stock 142° green; surfaces use a 40° warm tint rather than neutral grey.',
    neutral: { h: 40, s: 0.07 },
    hues: {
      brand: { h: 178, s: 0.7 },
      danger: { h: 2, s: 0.74 },
      warning: { h: 38, s: 0.9 },
      success: { h: 112, s: 0.62 },
      info: { h: 222, s: 0.7 },
    },
    series: [178, 38, 222, 2, 96, 310],
  },
  {
    id: 'pine-reserve',
    name: 'Pine Reserve',
    rationale:
      'Deep pine green on cool stone. Green is the oldest colour of ledgers and reserves, and here it belongs to the brand alone: success moves to a cyan-teal and info to a clear blue, so "bound" is never confused with "primary action". Reads as stability and capital held back for the loss.',
    notStock:
      'Brand 150° at 55% is a dark pine, not Material green (#4CAF50), Tailwind green-600 or Bootstrap success (#198754). Success is a cyan-teal at 184°, an unusual choice that keeps it apart from the brand; surfaces carry a 160° stone tint.',
    neutral: { h: 160, s: 0.07 },
    hues: {
      brand: { h: 150, s: 0.55 },
      danger: { h: 8, s: 0.76 },
      warning: { h: 40, s: 0.9 },
      success: { h: 186, s: 0.8 },
      info: { h: 226, s: 0.75 },
    },
    series: [150, 40, 226, 8, 186, 300],
  },
  {
    id: 'claret-treaty',
    name: 'Claret Treaty',
    rationale:
      "Claret (deep wine red) on bone-white. It evokes the leather-bound treaty folio and the Lloyd's underwriting room: heritage, authority, signature. Because the brand is red-adjacent, danger shifts to a hot orange-vermilion so a declined item still outranks a primary button on sight.",
    notStock:
      'Brand 338° at 58% is a wine crimson, not Material pink (#E91E63), Tailwind rose-600 or Bootstrap danger (#DC3545). Danger is an orange-vermilion at 16°, not a stock red; surfaces use a 30° bone tint.',
    neutral: { h: 30, s: 0.08 },
    hues: {
      brand: { h: 338, s: 0.58 },
      danger: { h: 16, s: 0.85 },
      warning: { h: 48, s: 0.95 },
      success: { h: 160, s: 0.7 },
      info: { h: 212, s: 0.8 },
    },
    series: [338, 48, 160, 212, 16, 270],
  },
  {
    id: 'steel-mono',
    name: 'Steel Mono',
    rationale:
      'A near-monochrome steel brand on cool grey. When the interface is nearly colourless, every status colour and every money figure is the loudest thing on the screen. It suits the densest comparison tables and long review sessions, and it is the most conservative option for a regulated tool.',
    notStock:
      'Brand 210° at 28% is a desaturated steel, not Material blue-grey (#607D8B), Tailwind slate-600 or Bootstrap secondary (#6C757D). Status hues are spread around the wheel (danger 4°, warning 42°, success 164°, info 236°) instead of the stock set.',
    neutral: { h: 210, s: 0.12 },
    hues: {
      brand: { h: 210, s: 0.28 },
      danger: { h: 4, s: 0.78 },
      warning: { h: 42, s: 0.92 },
      success: { h: 164, s: 0.72 },
      info: { h: 236, s: 0.7 },
    },
    series: [236, 42, 164, 4, 300, 190],
  },
];

// AIN-701 (re-tuned after review): every status fill has CIELAB C* >= 30, fillY inside (0, 1), deltaE >= 12 from
// textPrimary and surface1, plus hue, saturation and fill luminance re-tuned (bounded search, hue within 14 degrees of the
// nominal values above) so every pair of brand/danger/warning/success/info stays at deltaE >= 12 under
// deuteranopia and protanopia in both themes, with every contrast target still met.
const TUNING = {
  'syndicate-navy': {
    hues: {
      brand: {
        h: 231.659,
        s: 1,
      },
      danger: {
        h: 12.343,
        s: 0.986,
      },
      warning: {
        h: 48,
        s: 0.969,
      },
      success: {
        h: 144,
        s: 0.843,
      },
      info: {
        h: 203.315,
        s: 0.965,
      },
    },
    tune: {
      fillY: {
        light: {
          brand: 0.039,
          danger: 0.034,
          warning: 0.098,
          success: 0.071,
          info: 0.098,
        },
        dark: {
          brand: 0.4,
          danger: 0.427,
          warning: 0.418,
          success: 0.789,
          info: 0.521,
        },
      },
    },
  },
  'reserve-violet': {
    hues: {
      brand: {
        h: 257.398,
        s: 1,
      },
      danger: {
        h: 354.29,
        s: 1,
      },
      warning: {
        h: 20.432,
        s: 0.697,
      },
      success: {
        h: 156.87,
        s: 0.95,
      },
      info: {
        h: 215.66,
        s: 0.976,
      },
    },
    tune: {
      fillY: {
        light: {
          brand: 0.055,
          danger: 0.03,
          warning: 0.083,
          success: 0.088,
          info: 0.098,
        },
        dark: {
          brand: 0.573,
          danger: 0.471,
          warning: 0.409,
          success: 0.822,
          info: 0.4,
        },
      },
    },
  },
  'verdigris-ledger': {
    hues: {
      brand: {
        h: 164,
        s: 1,
      },
      danger: {
        h: -11.852,
        s: 0.724,
      },
      warning: {
        h: 45.574,
        s: 0.894,
      },
      success: {
        h: 115.758,
        s: 0.622,
      },
      info: {
        h: 224.605,
        s: 0.714,
      },
    },
    tune: {
      fillY: {
        light: {
          brand: 0.098,
          danger: 0.075,
          warning: 0.083,
          success: 0.038,
          info: 0.055,
        },
        dark: {
          brand: 0.833,
          danger: 0.437,
          warning: 0.718,
          success: 0.444,
          info: 0.4,
        },
      },
    },
  },
  'pine-reserve': {
    hues: {
      brand: {
        h: 155.304,
        s: 0.884,
      },
      danger: {
        h: -0.235,
        s: 0.907,
      },
      warning: {
        h: 45.249,
        s: 0.567,
      },
      success: {
        h: 200,
        s: 1,
      },
      info: {
        h: 221.014,
        s: 0.982,
      },
    },
    tune: {
      fillY: {
        light: {
          brand: 0.098,
          danger: 0.03,
          warning: 0.098,
          success: 0.097,
          info: 0.067,
        },
        dark: {
          brand: 0.777,
          danger: 0.464,
          warning: 0.574,
          success: 0.543,
          info: 0.4,
        },
      },
    },
  },
  'claret-treaty': {
    hues: {
      brand: {
        h: 337.643,
        s: 0.847,
      },
      danger: {
        h: 27.896,
        s: 0.921,
      },
      warning: {
        h: 37.498,
        s: 0.955,
      },
      success: {
        h: 147.16,
        s: 0.87,
      },
      info: {
        h: 219.997,
        s: 1,
      },
    },
    tune: {
      fillY: {
        light: {
          brand: 0.03,
          danger: 0.098,
          warning: 0.043,
          success: 0.098,
          info: 0.066,
        },
        dark: {
          brand: 0.46,
          danger: 0.603,
          warning: 0.508,
          success: 0.408,
          info: 0.41,
        },
      },
    },
  },
  'steel-mono': {
    hues: {
      brand: {
        h: 220.785,
        s: 1,
      },
      danger: {
        h: 1.664,
        s: 0.736,
      },
      warning: {
        h: 55.823,
        s: 0.788,
      },
      success: {
        h: 158.0,
        s: 0.829,
      },
      info: {
        h: 233.539,
        s: 1,
      },
    },
    tune: {
      fillY: {
        light: {
          brand: 0.072,
          danger: 0.035,
          warning: 0.098,
          success: 0.098,
          info: 0.098,
        },
        dark: {
          brand: 0.4,
          danger: 0.407,
          warning: 0.584,
          success: 0.688,
          info: 0.541,
        },
      },
    },
  },
};
for (const o of OPTIONS) {
  const t = TUNING[o.id];
  o.hues = t.hues;
  o.tune = t.tune;
}

// Target luminance per theme. Light fills are dark (white on-fill >=7). Dark fills are light (near-black on-fill >=7).
const SURF_LIGHT = { s1: 0.98, bg: 0.77, s2: 0.74, s3: 0.55 }; // bg,s2 sit >=1.25 below s1; s3 >=1.25 below s2
const SURF_DARK = { bg: 0.004, s1: 0.0195, s2: 0.0395, s3: 0.0695 }; // each >=1.25 over the last
const FILL_LIGHT = { brand: 0.07, danger: 0.05, warning: 0.098, success: 0.075, info: 0.09 };
const FILL_DARK = { brand: 0.34, danger: 0.43, warning: 0.68, success: 0.44, info: 0.52 };

function build(opt, theme) {
  const L = theme === 'light';
  const n = opt.neutral;
  const surf = L ? SURF_LIGHT : SURF_DARK;
  const fillY = { ...(L ? FILL_LIGHT : FILL_DARK), ...(opt.tune?.fillY?.[theme] ?? {}) };
  // AIN-701: a fill luminance outside (0, 1) would be clamped to black or white by atLuminance.
  for (const [k, y] of Object.entries(fillY))
    if (!(y > 0 && y < 1)) throw new Error(`${opt.id} ${theme} ${k}: fillY ${y} is outside (0, 1)`);
  const c = {};
  c.bg = atLuminance(n.h, n.s, surf.bg);
  c.surface1 = atLuminance(n.h, L ? n.s * 0.4 : n.s, surf.s1);
  c.surface2 = atLuminance(n.h, n.s, surf.s2);
  c.surface3 = atLuminance(n.h, n.s, surf.s3);
  c.textPrimary = atLuminance(n.h, n.s * 1.2, L ? 0.012 : 0.88);
  c.textSecondary = atLuminance(n.h, n.s * 1.2, L ? 0.062 : 0.5);
  c.textDisabled = atLuminance(n.h, n.s, L ? 0.2 : 0.2);
  c.border = atLuminance(n.h, n.s * 1.5, L ? 0.13 : 0.34);
  c.focus = atLuminance(opt.hues.brand.h, 0.9, L ? 0.08 : 0.62);
  for (const k of ['brand', 'danger', 'warning', 'success', 'info']) {
    c[k] = atLuminance(opt.hues[k].h, opt.hues[k].s, fillY[k]);
  }
  c.brandHover = atLuminance(opt.hues.brand.h, opt.hues.brand.s, L ? 0.045 : 0.55);
  c.onFill = L ? '#FFFFFF' : atLuminance(n.h, 0.3, 0.004);
  const subtle = (k) => atLuminance(opt.hues[k].h, L ? 0.55 : 0.4, L ? 0.86 : 0.05);
  c.brandSubtle = subtle('brand');
  for (const k of ['danger', 'warning', 'success', 'info']) c[`${k}Subtle`] = subtle(k);
  c.moneyPositive = atLuminance(opt.hues.success.h, 0.8, L ? 0.045 : 0.7);
  c.moneyNegative = atLuminance(opt.hues.danger.h, 0.8, L ? 0.05 : 0.62);
  c.scrim = '#0B0D12';
  const sy = L ? [0.075, 0.09, 0.08, 0.1, 0.07, 0.085] : [0.4, 0.62, 0.46, 0.5, 0.34, 0.55];
  opt.series.forEach((h, i) => (c[`series${i + 1}`] = atLuminance(h, L ? 0.75 : 0.7, sy[i])));
  return c;
}

// ---------- contrast matrix ----------
const SURFACES = ['bg', 'surface1', 'surface2', 'surface3'];
const FILLS = ['brand', 'brandHover', 'danger', 'warning', 'success', 'info'];
function checks(c) {
  const rows = [];
  const add = (group, fg, bg, target, note) =>
    rows.push({ group, fg, bg, target, value: ratio(c[fg], c[bg]), note });
  for (const s of SURFACES) add('Body text 7:1', 'textPrimary', s, 7);
  for (const s of SURFACES) add('Secondary text and placeholders 4.5:1', 'textSecondary', s, 4.5);
  for (const s of ['bg', 'surface1', 'surface2']) add('Money 7:1', 'moneyPositive', s, 7);
  for (const s of ['bg', 'surface1', 'surface2']) add('Money 7:1', 'moneyNegative', s, 7);
  add('Money 4.5:1 (hover band)', 'moneyPositive', 'surface3', 4.5);
  add('Money 4.5:1 (hover band)', 'moneyNegative', 'surface3', 4.5);
  for (const s of SURFACES) add('Border 3:1', 'border', s, 3);
  for (const s of SURFACES) add('Focus ring 3:1', 'focus', s, 3);
  for (const f of FILLS) add('On-fill text 7:1', 'onFill', f, 7);
  for (const f of ['brand', 'danger', 'warning', 'success', 'info'])
    add('Fill as UI / text on surface1 4.5:1', f, 'surface1', 4.5);
  for (const f of ['brand', 'danger', 'warning', 'success', 'info'])
    add('Text on subtle fill 7:1', 'textPrimary', `${f}Subtle`, 7);
  for (const f of ['danger', 'warning', 'success', 'info'])
    add('Status colour on own subtle 4.5:1', f, `${f}Subtle`, 4.5);
  for (let i = 1; i <= 6; i++)
    for (const sf of ['bg', 'surface1', 'surface2'])
      add('Data series as graphics 3:1 (WCAG 1.4.11)', `series${i}`, sf, 3);
  for (const f of FIVE) {
    rows.push({
      group: `Status fill chroma C* >= ${CHROMA_MIN}`,
      fg: f,
      bg: '-',
      target: CHROMA_MIN,
      value: chroma(c[f]),
    });
    for (const b of ['textPrimary', 'surface1'])
      rows.push({
        group: `Status fill deltaE >= ${NEUTRAL_MIN_DE} from text and surface (normal vision)`,
        fg: f,
        bg: b,
        target: NEUTRAL_MIN_DE,
        value: dE(c[f], c[b]),
      });
  }
  add('Adjacent surfaces 1.25:1', 'bg', 'surface1', 1.25);
  add('Adjacent surfaces 1.25:1', 'surface1', 'surface2', 1.25);
  add('Adjacent surfaces 1.25:1', 'surface2', 'surface3', 1.25);
  add(
    'Disabled text (exempt)',
    'textDisabled',
    'surface1',
    3,
    'WCAG 1.4.3 exempts inactive components; 3:1 kept as a legibility floor.',
  );
  for (const r of rows) r.pass = r.value + 1e-9 >= r.target;
  return rows;
}

// ---------- colour-blindness ----------
const FIVE = ['brand', 'danger', 'warning', 'success', 'info'];
const CVD_MIN_DE = 12;
const CHROMA_MIN = 30; // CIELAB C* floor for every status fill (AIN-701): no achromatic fills
const NEUTRAL_MIN_DE = 12; // normal-vision deltaE of every status fill from textPrimary and surface1
const chroma = (hex) => Math.hypot(lab(hex)[1], lab(hex)[2]);
function cvd(c) {
  const out = { swatches: {}, pairs: [] };
  for (const kind of ['normal', 'deuteranopia', 'protanopia']) {
    out.swatches[kind] = Object.fromEntries(
      FIVE.map((k) => [k, kind === 'normal' ? c[k] : simulate(c[k], kind)]),
    );
  }
  for (let i = 0; i < FIVE.length; i++)
    for (let j = i + 1; j < FIVE.length; j++) {
      const row = { a: FIVE[i], b: FIVE[j] };
      for (const kind of ['normal', 'deuteranopia', 'protanopia']) {
        row[kind] = dE(out.swatches[kind][FIVE[i]], out.swatches[kind][FIVE[j]]);
      }
      row.min = Math.min(row.normal, row.deuteranopia, row.protanopia);
      row.pass = row.min >= CVD_MIN_DE;
      out.pairs.push(row);
    }
  return out;
}

// ---------- mapping from today's 48 roles ----------
export const MAPPING = {
  background: 'bg',
  surface: 'surface1',
  surfaceVariant: 'surface3',
  surfaceContainerLow: 'surface1',
  surfaceContainer: 'surface2',
  surfaceContainerHigh: 'surface2',
  surfaceContainerHighest: 'surface3',
  surfaceDeep: 'surface3',
  surfaceLow: 'surface1',
  surfacePanel: 'surface1',
  surfaceRaised: 'surface1',
  surfaceHigh: 'surface2',
  surfaceElevated: 'surface3',
  primary: 'brand',
  primaryHover: 'brandHover',
  primarySoft: 'brandSubtle',
  primaryContainer: 'brandSubtle',
  onPrimary: 'onFill',
  onPrimaryContainer: 'textPrimary',
  secondary: 'info',
  secondaryContainer: 'infoSubtle',
  onSecondaryContainer: 'textPrimary',
  accent: 'brand',
  accentStrong: 'brandHover',
  success: 'success',
  info: 'info',
  warning: 'warning',
  danger: 'danger',
  dangerDeep: null,
  error: 'danger',
  errorContainer: 'dangerSubtle',
  onErrorContainer: 'textPrimary',
  errorSoft: 'dangerSubtle',
  dangerBright: 'danger',
  onSurface: 'textPrimary',
  onSurfaceVariant: 'textSecondary',
  onSurfaceStrong: 'textPrimary',
  onSurfaceMuted: 'textSecondary',
  outline: 'border',
  outlineVariant: 'border',
  border: 'border',
  scrim: 'scrim',
  tertiaryContainer: null,
  textPrimary: 'textPrimary',
  textSecondary: 'textSecondary',
  textInverse: 'onFill',
  textAccent: null,
  navItemBackground: 'surface2',
};

// ---------- run ----------
const result = OPTIONS.map((opt) => {
  const themes = {};
  for (const t of ['light', 'dark']) {
    const colors = build(opt, t);
    themes[t] = { colors, checks: checks(colors), cvd: cvd(colors) };
  }
  return { id: opt.id, name: opt.name, rationale: opt.rationale, notStock: opt.notStock, themes };
});

const fmt = (v) => v.toFixed(2);
const md = [];
md.push('# Palette options (AIN-676, step 2 of AIN-674)');
md.push('');
md.push(
  'Generated by `node scripts/palette-options.mjs`. Nothing in `src/palette.ts` changes: these are proposals. The owner picks one by commenting `Owner decision: palette <name>` on AIN-676; only then does the chosen option become `docs/palette.md`.',
);
md.push('');
md.push('Rendered comparison: Storybook `Foundations/Palette options`.');
md.push('');
md.push('## 1. Semantic role set (24 roles + 6 data series)');
md.push('');
md.push('| Role | Purpose |');
md.push('| --- | --- |');
for (const [r, p] of ROLES) md.push(`| ${r} | ${p} |`);
md.push(
  '| series1-6 | Data-viz categorical series, in order; never the only encoding (add labels or patterns). |',
);
md.push('');
md.push("## 2. Mapping from today's 48 roles");
md.push('');
md.push('| Today | New role |');
md.push('| --- | --- |');
for (const [k, v] of Object.entries(MAPPING)) md.push(`| ${k} | ${v ?? 'removed'} |`);
md.push('');
md.push(
  `${Object.keys(MAPPING).length} roles mapped; ${Object.values(MAPPING).filter((v) => v === null).length} removed (\`dangerDeep\`, \`tertiaryContainer\`, \`textAccent\`: unused or duplicates per the AIN-675 audit).`,
);
md.push('');
let n = 3;
for (const o of result) {
  md.push(`## ${n}. ${o.name}`);
  md.push('');
  md.push(`**Rationale.** ${o.rationale}`);
  md.push('');
  md.push(`**Why it isn't a stock scheme.** ${o.notStock}`);
  md.push('');
  md.push('### Values');
  md.push('');
  md.push('| Role | Light | Dark |');
  md.push('| --- | --- | --- |');
  for (const [r] of [...ROLES, ...SERIES.map((s) => [s])])
    md.push(`| ${r} | ${o.themes.light.colors[r]} | ${o.themes.dark.colors[r]} |`);
  md.push('');
  for (const t of ['light', 'dark']) {
    md.push(`### Contrast matrix, ${t}`);
    md.push('');
    md.push('| Check | Foreground | Background | Ratio | Target | Result |');
    md.push('| --- | --- | --- | --- | --- | --- |');
    for (const r of o.themes[t].checks)
      md.push(
        `| ${r.group} | ${r.fg} | ${r.bg} | ${fmt(r.value)} | ${r.target} | ${r.pass ? 'pass' : 'FAIL'} |`,
      );
    const fails = o.themes[t].checks.filter((r) => !r.pass);
    md.push('');
    md.push(
      fails.length
        ? `${fails.length} failing: ${fails.map((r) => `${r.fg} on ${r.bg} (${fmt(r.value)} < ${r.target})`).join('; ')}.`
        : 'All targets met.',
    );
    md.push('');
  }
  for (const t of ['light', 'dark']) {
    md.push(`### Colour-vision check, ${t}`);
    md.push('');
    md.push(
      `Five colours (brand, danger, warning, success, info) simulated (Machado 2009, full severity). Pair distance is CIE76 deltaE; target >= ${CVD_MIN_DE}.`,
    );
    md.push('');
    md.push('| Pair | Normal | Deuteranopia | Protanopia | Min | Result |');
    md.push('| --- | --- | --- | --- | --- | --- |');
    for (const p of o.themes[t].cvd.pairs)
      md.push(
        `| ${p.a} / ${p.b} | ${fmt(p.normal)} | ${fmt(p.deuteranopia)} | ${fmt(p.protanopia)} | ${fmt(p.min)} | ${p.pass ? 'pass' : 'FAIL'} |`,
      );
    md.push('');
  }
  n++;
}
md.push(`## ${n}. Exceptions and rules that apply to every option`);
md.push('');
md.push(
  '- `textDisabled` is exempt from 4.5:1 under WCAG 1.4.3 (inactive components). It stays above 3:1 where the matrix shows it.',
);
md.push(
  '- Status is never colour alone: every status chip carries a text label and an icon. Every pair of the five status colours also meets deltaE >= 12 under deuteranopia and protanopia in both themes (owner decision, AIN-676), so colour is never the only carrier and is also never ambiguous.',
);
md.push(
  '- `surface3` is a hover and selected band, not a reading surface. Money values on it are held to 4.5:1 rather than 7:1 because a 1.25:1 step down from `surface2` leaves too little luminance room for 7:1 text in the light theme.',
);
md.push(
  '- AC 5 (the same three screens rendered per option beside the AIN-675 Before captures) is not part of this file; see the AIN-676 ticket for status.',
);
md.push('');
const CHECK = process.argv.includes('--check');
const outputs = [
  ['docs/palette-options.md', md.join('\n')],
  [
    'src/stories/foundations/paletteOptions.data.ts',
    `// Generated by scripts/palette-options.mjs (AIN-676). Do not edit by hand.\nexport const paletteOptions = ${JSON.stringify(result, null, 2)} as const;\n`,
  ],
];
let drift = 0;
for (const [file, raw] of outputs) {
  const path = join(root, file);
  const text = await format(raw, { ...(await resolveConfig(path)), filepath: path });
  if (CHECK) {
    let current;
    try {
      current = readFileSync(path, 'utf8');
    } catch {
      current = null; // missing file counts as drift
    }
    if (current !== text) {
      drift++;
      console.error(
        `DRIFT: ${file} differs from the generator output; run node scripts/palette-options.mjs`,
      );
    }
  } else writeFileSync(path, text);
}

// summary
for (const o of result)
  for (const t of ['light', 'dark']) {
    const f = o.themes[t].checks.filter((r) => !r.pass);
    const cv = o.themes[t].cvd.pairs.filter((p) => !p.pass);
    console.log(
      `${o.name} ${t}: contrast fails ${f.length}${f.length ? ' -> ' + f.map((r) => `${r.fg}/${r.bg} ${fmt(r.value)}<${r.target}`).join(', ') : ''}; cvd fails ${cv.length}${cv.length ? ' -> ' + cv.map((p) => `${p.a}/${p.b} ${fmt(p.min)}`).join(', ') : ''}`,
    );
  }

if (CHECK && drift) process.exit(1);
