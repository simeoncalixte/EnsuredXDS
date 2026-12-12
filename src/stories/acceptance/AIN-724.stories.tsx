/**
 * AIN-724 acceptance stories (Test Agent). The SideNavBar "Log out" control must stay readable in
 * both themes after the palette change (AIN-677 / EnsuredXDS #94).
 *
 * AC1 (+ BA AC1): Log out text >= 4.5:1 and its border >= 3:1 against the background it actually
 * sits on, in the default, hover, focus-visible and pressed states, light and dark.
 * AC3: the Log out control is shown in both themes, at 1280 and 375.
 *
 * The checks measure what the browser paints, not a token name, so they hold whichever fix is
 * chosen (remap `errorSoft`, or move SideNavBar to `danger`):
 *  - colours are read with getComputedStyle (CSS variables and color-mix resolved by Chromium);
 *  - each state's declarations (`:hover`, `:focus-visible`, `:active`) are read from the injected
 *    stylesheet rules for the button's own classes and applied to a probe button that carries the
 *    same classes, beside the real one, so the probe resolves the same variables;
 *  - a translucent background is composited over every ancestor's background up to the first
 *    opaque one; translucent text over the composited background; the border is composited over
 *    the button's own background (border-box) and compared with the colour just outside it.
 *
 * Run: npm run build-storybook && node scripts/run-stories.mjs --title "Acceptance/AIN-724"
 */
import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, expect, waitFor } from '@storybook/test';
import SideNavBar from '../../components/SideNavBar.js';
import { useXdsTheme } from '../../theme.js';
import { expectStoryViewport, storyViewport } from '../viewport.js';

type Rgba = [number, number, number, number];
type ThemeName = 'light' | 'dark';

const TEXT_MIN = 4.5;
const BORDER_MIN = 3;
const STATES = ['default', ':hover', ':focus-visible', ':active'] as const;
type State = (typeof STATES)[number];

/** Parse a computed colour: rgb(), rgba() or color(srgb r g b / a). */
function parseColor(value: string): Rgba {
  const v = value.trim();
  if (v === 'transparent') return [0, 0, 0, 0];
  let m = v.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4];
    return [+m[1] / 255, +m[2] / 255, +m[3] / 255, a];
  }
  m = v.match(/^color\(srgb\s+([\d.e-]+)\s+([\d.e-]+)\s+([\d.e-]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4];
    return [+m[1], +m[2], +m[3], a];
  }
  throw new Error(`AIN-724 test: cannot parse computed colour "${value}"`);
}

/** Source-over composite of `top` on an opaque `bottom`. */
const over = (top: Rgba, bottom: Rgba): Rgba => [
  top[0] * top[3] + bottom[0] * (1 - top[3]),
  top[1] * top[3] + bottom[1] * (1 - top[3]),
  top[2] * top[3] + bottom[2] * (1 - top[3]),
  1,
];

const luminance = (c: Rgba) => {
  const lin = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
};
const contrast = (a: Rgba, b: Rgba) => {
  const x = luminance(a);
  const y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
const hex = (c: Rgba) =>
  '#' +
  c
    .slice(0, 3)
    .map((x) =>
      Math.round(x * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');

/** Opaque colour painted behind `el` (its ancestors' backgrounds composited, page white last). */
function backdropOf(el: Element | null): Rgba {
  const layers: Rgba[] = [];
  for (let n = el; n; n = n.parentElement) {
    const bg = parseColor(getComputedStyle(n).backgroundColor);
    if (bg[3] > 0) layers.push(bg);
    if (bg[3] >= 1) break;
  }
  let result: Rgba = [1, 1, 1, 1];
  for (const layer of layers.reverse()) result = over(layer, result);
  return result;
}

/** Declarations the stylesheet gives `el`'s classes for one pseudo-class. */
function stateDeclarations(el: Element, pseudo: string): Record<string, string> {
  const classes = Array.from(el.classList);
  const out: Record<string, string> = {};
  // Shorthands first: a shorthand whose value holds var() is not expanded into longhands by the
  // CSSOM (they read as ''), so it has to be copied as the shorthand itself.
  const props = [
    'background',
    'border',
    'border-top',
    'border-color',
    'color',
    'background-color',
    'border-top-color',
    'border-top-width',
    'border-top-style',
  ];
  for (const sheet of Array.from(document.styleSheets)) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of Array.from(rules)) {
      if (!(rule instanceof CSSStyleRule)) continue;
      const matches = rule.selectorText
        .split(',')
        .map((s) => s.trim())
        .some((s) => classes.some((c) => s === `.${c}${pseudo}`));
      if (!matches) continue;
      for (const p of props) {
        const v = rule.style.getPropertyValue(p);
        if (v) out[p] = v;
      }
    }
  }
  return out;
}

type Measurement = {
  state: State;
  text: number;
  border: number | null;
  detail: string;
};

/** Measure the Log out button in one state, using a probe that carries the same classes. */
function measure(button: HTMLElement, state: State): Measurement {
  const probe = button.cloneNode(true) as HTMLElement;
  probe.removeAttribute('id');
  probe.setAttribute('aria-hidden', 'true');
  probe.setAttribute('tabindex', '-1');
  probe.style.transition = 'none';
  if (state !== 'default') {
    for (const [prop, value] of Object.entries(stateDeclarations(button, state)))
      probe.style.setProperty(prop, value);
  }
  button.parentElement!.appendChild(probe);
  try {
    const cs = getComputedStyle(probe);
    const outside = backdropOf(button.parentElement);
    const ownBg = over(parseColor(cs.backgroundColor), outside);
    const text = over(parseColor(cs.color), ownBg);
    const textRatio = contrast(text, ownBg);
    let borderRatio: number | null = null;
    let borderDetail = 'no border';
    const width = parseFloat(cs.borderTopWidth);
    if (cs.borderTopStyle !== 'none' && width > 0) {
      const border = over(parseColor(cs.borderTopColor), ownBg);
      borderRatio = contrast(border, outside);
      borderDetail = `border ${hex(border)} vs outside ${hex(outside)} = ${borderRatio.toFixed(2)}:1`;
    }
    return {
      state,
      text: textRatio,
      border: borderRatio,
      detail: `text ${hex(text)} on ${hex(ownBg)} = ${textRatio.toFixed(2)}:1; ${borderDetail}`,
    };
  } finally {
    probe.remove();
  }
}

const ForceTheme: React.FC<{ name: ThemeName; children: React.ReactNode }> = ({
  name,
  children,
}) => {
  const { setTheme } = useXdsTheme();
  React.useLayoutEffect(() => setTheme(name), [name, setTheme]);
  return <>{children}</>;
};

const meta: Meta = {
  title: 'Acceptance/AIN-724',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

const render = (theme: ThemeName) => () => (
  <ForceTheme name={theme}>
    <SideNavBar
      title="Ensured Marketplace"
      subtitle="Institutional Session"
      isOpen
      onLogout={() => {}}
    />
  </ForceTheme>
);

async function checkLogout(canvasElement: HTMLElement, theme: ThemeName, width: 1280 | 375) {
  expectStoryViewport(width);
  await waitFor(() => expect(document.documentElement.dataset.theme).toBe(theme));
  const canvas = within(canvasElement);
  const button = await canvas.findByRole('button', { name: /log out/i });
  await expect(button).toBeVisible();
  await expect(button.textContent ?? '').toMatch(/log out/i);

  // AC3: the whole control is on screen at this width (not pushed off or clipped).
  const box = button.getBoundingClientRect();
  await expect(box.width).toBeGreaterThan(0);
  await expect(box.left).toBeGreaterThanOrEqual(0);
  await expect(box.right).toBeLessThanOrEqual(window.innerWidth);

  // Let the theme's variables settle before reading colours.
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

  const failures: string[] = [];
  const report: string[] = [];
  for (const state of STATES) {
    const m = measure(button, state);
    report.push(`${theme} ${state}: ${m.detail}`);
    if (m.text < TEXT_MIN)
      failures.push(
        `${theme} ${state}: Log out text ${m.text.toFixed(2)}:1 < ${TEXT_MIN}:1 (${m.detail})`,
      );
    if (m.border !== null && m.border < BORDER_MIN)
      failures.push(
        `${theme} ${state}: Log out border ${m.border.toFixed(2)}:1 < ${BORDER_MIN}:1 (${m.detail})`,
      );
  }
  if (failures.length)
    throw new Error(
      `AIN-724 Log out contrast:\n${failures.join('\n')}\nMeasured: ${report.join(' | ')}`,
    );
}

/** AC1 + AC3: light theme, 1280. */
export const LogoutReadableLight1280: Story = {
  render: render('light'),
  parameters: storyViewport(1280),
  play: async ({ canvasElement }) => checkLogout(canvasElement, 'light', 1280),
};

/** AC1 + AC3: dark theme, 1280. */
export const LogoutReadableDark1280: Story = {
  render: render('dark'),
  parameters: storyViewport(1280),
  play: async ({ canvasElement }) => checkLogout(canvasElement, 'dark', 1280),
};

/** AC1 + AC3: light theme, 375. */
export const LogoutReadableLight375: Story = {
  render: render('light'),
  parameters: storyViewport(375),
  play: async ({ canvasElement }) => checkLogout(canvasElement, 'light', 375),
};

/** AC1 + AC3: dark theme, 375. */
export const LogoutReadableDark375: Story = {
  render: render('dark'),
  parameters: storyViewport(375),
  play: async ({ canvasElement }) => checkLogout(canvasElement, 'dark', 375),
};
