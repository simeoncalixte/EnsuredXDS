import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, expect, userEvent, waitFor } from '@storybook/test';
import ConvertedValue, { type Conversion } from '../../components/ConvertedValue.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';

const viewports = {
  xds390: { name: '390 px', styles: { width: '390px', height: '844px' }, type: 'mobile' },
  xds1440: { name: '1440 px', styles: { width: '1440px', height: '900px' }, type: 'desktop' },
};

/** Synthetic: EUR 1,000,000.00 at 1.25 gives USD 1,250,000.00. */
const fresh: Conversion = {
  amount: '1250000.00',
  currency: 'USD',
  rate: '1.25',
  rateDate: '2026-12-04',
  source: 'Synthetic FX feed',
  stale: false,
};

const meta: Meta<typeof ConvertedValue> = {
  id: 'xds-converted-value',
  title: 'Data Display/ConvertedValue',
  component: ConvertedValue,
  parameters: { viewport: { viewports } },
  args: {
    amount: '1000000.00',
    currency: 'EUR',
    state: 'verified',
    locale: 'en-US',
    conversion: fresh,
  },
};

export default meta;
type Story = StoryObj<typeof ConvertedValue>;

function ThemeFrame({ theme, children }: React.PropsWithChildren<{ theme: XdsThemeName }>) {
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(xdsThemes[theme]) as React.CSSProperties),
        background: colors.background,
        color: colors.text.primary,
        padding: 24,
        minHeight: 200,
        boxSizing: 'border-box',
        maxWidth: '100%',
      }}
    >
      {children}
    </div>
  );
}

const themed = (theme: XdsThemeName) => [
  (StoryFn: React.ComponentType) => (
    <ThemeFrame theme={theme}>
      <StoryFn />
    </ThemeFrame>
  ),
];

/** The own-currency figure is always visible text, never only in a disclosure. */
const expectOwn = (canvasElement: HTMLElement) =>
  expect(within(canvasElement).getByText('EUR 1,000,000.00')).toBeVisible();

/** Own currency and converted amount; the marker reveals rate, source and date. */
export const Converted: Story = {
  decorators: themed('light'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectOwn(canvasElement);
    const marker = canvas.getByRole('button', { name: /Converted/ });
    await expect(marker).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.queryByText('Synthetic FX feed')).toBeNull();
    await userEvent.click(marker);
    await expect(marker).toHaveAttribute('aria-expanded', 'true');
    const details = await canvas.findByText('Synthetic FX feed');
    await expect(details).toBeVisible();
    await expect(canvas.getByText('04 Dec 2026')).toBeVisible();
    await expect(canvas.getByText('EUR 1 = USD 1.25')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(canvas.queryByText('Synthetic FX feed')).toBeNull());
  },
};

export const ConvertedDark: Story = {
  decorators: themed('dark'),
  parameters: { viewport: { defaultViewport: 'xds390' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectOwn(canvasElement);
    const marker = canvas.getByRole('button', { name: /Converted/ });
    marker.focus();
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByText('Synthetic FX feed')).toBeVisible();
  },
};

/** A stale rate gets a visible note with its date. The converted amount stays visible. */
export const Stale: Story = {
  decorators: themed('light'),
  args: { conversion: { ...fresh, rateDate: '2026-11-13', stale: true } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectOwn(canvasElement);
    await expect(canvas.getByText(/Stale rate\./)).toBeVisible();
    await expect(canvas.getByText(/13 Nov 2026/)).toBeVisible();
  },
};

/** No rate: only the own currency, a plain note, no guessed rate and no converted amount. */
export const NoRate: Story = {
  decorators: themed('light'),
  args: {
    conversion: {
      amount: null,
      currency: 'USD',
      rate: null,
      rateDate: null,
      source: null,
      stale: false,
      reason: 'no_rate',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectOwn(canvasElement);
    await expect(canvas.getByText(/No conversion rate available/)).toBeVisible();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

/** Two providers disagree: both rates and dates are listed. Nothing is averaged or converted. */
export const RatesDisagree: Story = {
  decorators: themed('light'),
  args: {
    conversion: {
      amount: null,
      currency: 'USD',
      rate: null,
      rateDate: '2026-12-04',
      source: null,
      stale: false,
      reason: 'conflict',
      rates: [
        { rate: '1.25', source: 'Synthetic FX feed', rateDate: '2026-12-04' },
        { rate: '1.31', source: 'Synthetic WM feed', rateDate: '2026-12-04' },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectOwn(canvasElement);
    await expect(canvas.getByText(/Rates disagree/)).toBeVisible();
    const list = canvas.getByRole('list', { name: 'EUR to USD rates by provider' });
    await expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    await expect(canvas.queryByText(/1\.28/)).toBeNull();
  },
};

/** The rate has moved since the figure was priced. Neutral tone: no alert role, no danger colour. */
export const FxMoved: Story = {
  decorators: themed('light'),
  args: {
    conversion: {
      ...fresh,
      reference: { rate: '1.10', rateDate: '2026-11-24', difference: '150000.00' },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectOwn(canvasElement);
    await expect(canvas.getByText(/FX moved \+USD 150,000\.00/)).toBeVisible();
    await expect(canvas.getByText(/priced at 1\.10 on 24 Nov 2026; now 1\.25/)).toBeVisible();
    await expect(canvas.queryByRole('alert')).toBeNull();
  },
};

/** Right-aligned, as in a table column. */
export const AlignedEnd: Story = {
  decorators: themed('light'),
  args: { align: 'end' },
};

/** A non-verified own-currency figure keeps its FinancialValue qualification. */
export const EstimatedOriginal: Story = {
  decorators: themed('light'),
  args: { state: 'estimated' },
};
