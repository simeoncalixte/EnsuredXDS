/**
 * AIN-752 acceptance stories (Test Agent). Money chart tooltips require a currency (never a
 * 'USD' default), show exact decimal strings, and numeric CurrencyInput mode warns once in
 * development.
 *
 * Ticket ACs: AC1 charts require a currency / "Currency not recorded", AC2 exact tooltip values,
 * AC3 numeric CurrencyInput deprecated (one dev-only warning per instance), AC4 these stories.
 * BA additions (13552): 1 non-money series carry no currency, 2 ratios carry no currency,
 * 3 one warning only and none in production, 4 tooltip text is also in the accessible table.
 * Design and plan: Architect 13874.
 *
 * Tooltips are opened by moving the pointer across the chart. Fixtures give every point the same
 * money values, so whichever point is hovered shows the expected text.
 *
 * Run (AC3 needs a development build, so use the dev server):
 *   npm run storybook  &  node scripts/run-stories.mjs --url http://localhost:6006 --title "Acceptance/AIN-752"
 * Against a static build (`npm run build-storybook`), the CurrencyInput stories expect 0 warnings
 * (the production check, BA 3).
 */
import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import LossRatioTrajectoryComponent from '../../components/LossRatioTrajectory.js';
import TimeSeriesChartComponent from '../../components/TimeSeriesChart.js';
import CurrencyInput from '../../components/CurrencyInput.js';

// The new props (valueKind, currency: null, exact) are pinned by the type test
// (src/stories/type-tests/chart-currency.type-test.tsx); here they are passed untyped so this file
// builds on both sides of the change.
const LossRatioTrajectory = LossRatioTrajectoryComponent as unknown as React.ComponentType<
  Record<string, unknown>
>;
const TimeSeriesChart = TimeSeriesChartComponent as unknown as React.ComponentType<
  Record<string, unknown>
>;
const AnyCurrencyInput = CurrencyInput as unknown as React.ComponentType<Record<string, unknown>>;

const NOT_RECORDED = 'Currency not recorded';
const IS_DEV = process.env.NODE_ENV !== 'production';

const EXACT = {
  proposedPremium: '2500000.00',
  boundPremium: '1800000.00',
  earnedPremium: '900000.00',
  incomingLoss: '1500000.00',
  boundLoss: '1100000.00',
  paid: '1250000.50',
  caseReserves: '300000.00',
  ibnr: '120000.00',
};

const point = (month: string, exact?: Record<string, string>) => ({
  month,
  incomingCount: 12,
  boundCount: 5,
  proposedPremium: 2500000,
  boundPremium: 1800000,
  earnedPremium: 900000,
  incomingLoss: 1500000,
  boundLoss: 1100000,
  paid: 1250000.5,
  caseReserves: 300000,
  ibnr: 120000,
  incomingRatio: 0.6,
  boundRatio: 0.611,
  claimsRatio: 0.6,
  ...(exact ? { exact } : {}),
});

const trajectory = (currency: string | null, exact: Record<string, string> = EXACT) => ({
  points: ['Sep 2026', 'Oct 2026', 'Nov 2026'].map((m) => point(m, exact)),
  currency,
  reinsuranceBasis: 'gross',
  valuationDate: '2026-11-30',
  actuarialMethod: 'bornhuetter-ferguson',
  targetLossRatio: 0.65,
  state: 'ready',
  illustrative: false,
});

const Frame = ({ children }: { children: React.ReactNode }) => (
  <div style={{ width: 800, padding: 16 }}>{children}</div>
);

/** Move the pointer across the chart until a tooltip shows; returns its text. */
async function tooltipText(canvasElement: HTMLElement): Promise<string> {
  const wrapper = await waitFor(() => {
    const el = canvasElement.querySelector('.recharts-wrapper');
    if (!el) throw new Error('chart did not render');
    return el as HTMLElement;
  });
  const rect = wrapper.getBoundingClientRect();
  for (const f of [0.5, 0.9, 0.7, 0.3, 0.1]) {
    const init = {
      bubbles: true,
      clientX: rect.left + rect.width * f,
      clientY: rect.top + rect.height / 2,
    };
    wrapper.dispatchEvent(new MouseEvent('mouseover', init));
    wrapper.dispatchEvent(new MouseEvent('mouseenter', init));
    wrapper.dispatchEvent(new MouseEvent('mousemove', init));
    try {
      return await waitFor(
        () => {
          const tip = canvasElement.querySelector('.recharts-tooltip-wrapper');
          const value = tip?.textContent?.trim();
          if (!value) throw new Error('no tooltip yet');
          return value;
        },
        { timeout: 600 },
      );
    } catch {
      // try the next position
    }
  }
  throw new Error('no chart tooltip appeared');
}

/** Text of the chart's accessible table(s), whether inside <details> or visually hidden. */
const tableText = (canvasElement: HTMLElement) =>
  Array.from(canvasElement.querySelectorAll('table'))
    .map((t) => t.textContent ?? '')
    .join(' ');

const meta: Meta = {
  title: 'Acceptance/AIN-752',
  parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj;

// ---------------------------------------------------------------------------------------------
// LossRatioTrajectory
// ---------------------------------------------------------------------------------------------

/** AC1/AC2/BA4: EUR with exact strings: tooltip and table say "EUR 1,250,000.50"; no $ or USD. */
export const LossRatioWithCurrency: Story = {
  render: () => (
    <Frame>
      <LossRatioTrajectory data={trajectory('EUR')} selectionLabel="All portfolios" />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const tip = await tooltipText(canvasElement);
    await expect(tip).toContain('EUR 1,250,000.50');
    await expect(tip).not.toMatch(/USD|\$/);
    const table = tableText(canvasElement);
    await expect(table).toContain('EUR 1,250,000.50');
    await expect(table).not.toMatch(/USD|\$/);
  },
};

/** AC1: currency null: tooltip, description and caption say "Currency not recorded"; never USD. */
export const LossRatioCurrencyNotRecorded: Story = {
  render: () => (
    <Frame>
      <LossRatioTrajectory data={trajectory(null)} selectionLabel="All portfolios" />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tip = await tooltipText(canvasElement);
    await expect(tip).toContain(NOT_RECORDED);
    await expect(tip).toContain('1,250,000.50');
    await expect(tip).not.toMatch(/USD|\$/);
    await expect(canvasElement.querySelector('caption')?.textContent ?? '').toContain(NOT_RECORDED);
    await expect(canvas.getAllByText(new RegExp(NOT_RECORDED)).length).toBeGreaterThanOrEqual(2);
    await expect(canvasElement.textContent ?? '').not.toMatch(/USD|\$/);
  },
};

/** AC2: an exact value above 2^53 is shown digit for digit in the tooltip and the table. */
export const LossRatioExactStrings: Story = {
  render: () => (
    <Frame>
      <LossRatioTrajectory
        data={trajectory('EUR', { ...EXACT, paid: '9007199254740993.10' })}
        selectionLabel="All portfolios"
      />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const tip = await tooltipText(canvasElement);
    await expect(tip).toContain('EUR 9,007,199,254,740,993.10');
    await expect(tableText(canvasElement)).toContain('EUR 9,007,199,254,740,993.10');
  },
};

/** BA2: ratios are percentages and never carry a currency code or symbol. */
export const LossRatioRatiosCarryNoCurrency: Story = {
  render: () => (
    <Frame>
      <LossRatioTrajectory data={trajectory('EUR')} selectionLabel="All portfolios" />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const tip = await tooltipText(canvasElement);
    await expect(tip).toMatch(/Incoming: 60\.0%/);
    await expect(tip).not.toMatch(/(EUR|€)\s*60\.0|60\.0%\s*(EUR|€)/);
  },
};

// ---------------------------------------------------------------------------------------------
// TimeSeriesChart
// ---------------------------------------------------------------------------------------------

const moneyPoints = [
  { calculatedAt: '2026-09-30', value: 1250000.5, valueDecimal: '1250000.50' },
  { calculatedAt: '2026-10-31', value: 1250000.5, valueDecimal: '1250000.50' },
  { calculatedAt: '2026-11-30', value: 1250000.5, valueDecimal: '1250000.50' },
];

/** AC1/AC2/BA4: money series in EUR: tooltip and hidden table say "EUR 1,250,000.50". */
export const TimeSeriesMoneyWithCurrency: Story = {
  render: () => (
    <Frame>
      <TimeSeriesChart points={moneyPoints} valueKind="money" currency="EUR" />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const tip = await tooltipText(canvasElement);
    await expect(tip).toContain('EUR 1,250,000.50');
    await expect(tip).not.toMatch(/USD|\$|Exposure/);
    await expect(tableText(canvasElement)).toContain('EUR 1,250,000.50');
  },
};

/** AC1: money series with currency null: "Currency not recorded", never USD. */
export const TimeSeriesMoneyCurrencyNotRecorded: Story = {
  render: () => (
    <Frame>
      <TimeSeriesChart points={moneyPoints} valueKind="money" currency={null} />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const tip = await tooltipText(canvasElement);
    await expect(tip).toContain(NOT_RECORDED);
    await expect(tip).toContain('1,250,000.50');
    await expect(tip).not.toMatch(/USD|\$/);
    await expect(tableText(canvasElement)).toContain(NOT_RECORDED);
  },
};

/** AC2: JPY (0 minor units) above 2^53 is exact: "JPY 9,007,199,254,740,993". */
export const TimeSeriesMoneyExactStrings: Story = {
  render: () => (
    <Frame>
      <TimeSeriesChart
        points={[
          { calculatedAt: '2026-09-30', value: 9007199254740992, valueDecimal: '9007199254740993' },
          { calculatedAt: '2026-10-31', value: 9007199254740992, valueDecimal: '9007199254740993' },
          { calculatedAt: '2026-11-30', value: 9007199254740992, valueDecimal: '9007199254740993' },
        ]}
        valueKind="money"
        currency="JPY"
      />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const tip = await tooltipText(canvasElement);
    await expect(tip).toContain('JPY 9,007,199,254,740,993');
    await expect(tip).not.toContain('9,007,199,254,740,992');
  },
};

/** BA1: a number series shows no currency and is labelled "Value", not "Exposure". */
export const TimeSeriesNumberSeries: Story = {
  render: () => (
    <Frame>
      <TimeSeriesChart
        points={[
          { calculatedAt: '2026-09-30', value: 12 },
          { calculatedAt: '2026-10-31', value: 12 },
          { calculatedAt: '2026-11-30', value: 12 },
        ]}
      />
    </Frame>
  ),
  play: async ({ canvasElement }) => {
    const tip = await tooltipText(canvasElement);
    await expect(tip).toContain('Value');
    await expect(tip).not.toMatch(/Exposure|USD|EUR|\$|Currency not recorded/);
  },
};

// ---------------------------------------------------------------------------------------------
// CurrencyInput (AC3, BA3)
// ---------------------------------------------------------------------------------------------

const DEPRECATION = /numeric mode.*deprecated/i;

/** Collects console.warn calls made while `run` executes. */
async function captureWarnings(run: () => Promise<void>): Promise<string[]> {
  const seen: string[] = [];
  const original = console.warn;
  console.warn = (...args: unknown[]) => {
    seen.push(args.map(String).join(' '));
    original.apply(console, args as []);
  };
  try {
    await run();
  } finally {
    console.warn = original;
  }
  return seen;
}

function LegacyNumericHarness() {
  const [amount, setAmount] = useState<number | null>(null);
  const [mount, setMount] = useState(0);
  return (
    <div style={{ maxWidth: 420 }}>
      <button type="button" onClick={() => setMount((n) => n + 1)}>
        Mount another input
      </button>
      {Array.from({ length: mount + 1 }, (_, i) => (
        <AnyCurrencyInput
          key={i}
          label={`Sum insured ${i + 1}`}
          value={amount}
          currencyCode="USD"
          onChange={setAmount}
        />
      ))}
    </div>
  );
}

/** AC3/BA3: one deprecation warning per numeric-mode instance in development; none in production. */
export const CurrencyInputLegacyNumericWarnsOnce: Story = {
  render: () => <LegacyNumericHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const warnings = await captureWarnings(async () => {
      // The first instance mounted before the spy; remount it inside the spy window by adding a
      // second instance and typing into both.
      await userEvent.click(canvas.getByRole('button', { name: 'Mount another input' }));
      await userEvent.type(canvas.getByLabelText('Sum insured 2 amount'), '12');
      await userEvent.type(canvas.getByLabelText('Sum insured 1 amount'), '3');
    });
    const deprecations = warnings.filter((w) => DEPRECATION.test(w));
    // Exactly one for the instance mounted during the spy window; typing adds none.
    await expect(deprecations.length).toBe(IS_DEV ? 1 : 0);
    if (IS_DEV) await expect(deprecations[0]).toMatch(/valueDecimal/);
  },
};

/** AC3: decimal mode never logs the numeric-mode deprecation. */
export const CurrencyInputDecimalModeDoesNotWarn: Story = {
  render: function DecimalStory() {
    const [amount, setAmount] = useState<string | null>(null);
    const [mounted, setMounted] = useState(false);
    return (
      <div style={{ maxWidth: 420 }}>
        <button type="button" onClick={() => setMounted(true)}>
          Mount input
        </button>
        {mounted && (
          <AnyCurrencyInput
            label="Location TIV"
            valueDecimal={amount}
            currencyCode="USD"
            onDecimalChange={setAmount}
          />
        )}
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const warnings = await captureWarnings(async () => {
      await userEvent.click(canvas.getByRole('button', { name: 'Mount input' }));
      await userEvent.type(await canvas.findByLabelText('Location TIV amount'), '12.50');
    });
    await expect(warnings.filter((w) => DEPRECATION.test(w))).toEqual([]);
  },
};
