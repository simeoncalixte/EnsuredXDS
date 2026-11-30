import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import CurrencyInput, { exceedsCurrencyMinorUnits } from '../../components/CurrencyInput.js';
import ValidationMessage from '../../components/ValidationMessage.js';
import { expectStoryViewport, storyViewport } from '../viewport.js';

const meta: Meta<typeof CurrencyInput> = {
  id: 'xds-currency-input',
  title: 'Form Elements/CurrencyInput',
  component: CurrencyInput,
};

export default meta;

type Story = StoryObj<typeof CurrencyInput>;

type HarnessProps = {
  label?: string;
  initial?: string | null;
  initialCurrency?: string;
  disabled?: boolean;
  requiredError?: boolean;
};

/** Decimal mode harness: shows the exact string the component emits, so plays can assert it. */
const DecimalHarness: React.FC<HarnessProps> = ({
  label = 'Building value',
  initial = null,
  initialCurrency = 'USD',
  disabled,
  requiredError = false,
}) => {
  const [amount, setAmount] = useState<string | null>(initial);
  const [currency, setCurrency] = useState(initialCurrency);
  const exceeds = exceedsCurrencyMinorUnits(amount, currency);
  const missing = requiredError && amount === null;
  const errorId = 'currency-story-error';
  return (
    <div style={{ display: 'grid', gap: 6, maxWidth: 420 }}>
      <span>{label}</span>
      <CurrencyInput
        label={label}
        valueDecimal={amount}
        currencyCode={currency}
        disabled={disabled}
        invalid={exceeds || missing}
        describedBy={exceeds || missing ? errorId : undefined}
        onDecimalChange={setAmount}
        onCurrencyChange={setCurrency}
      />
      {exceeds && (
        <ValidationMessage id={errorId}>
          {currency} has fewer decimal places than {amount}. Correct the amount; it was not rounded.
        </ValidationMessage>
      )}
      {missing && <ValidationMessage id={errorId}>Enter the building value.</ValidationMessage>}
      <code data-testid="emitted" style={{ fontSize: 12 }}>
        {amount === null ? 'null' : amount}
      </code>
    </div>
  );
};

/** Decimal mode, empty: no default amount and keyboard order currency → amount. */
export const DecimalEmpty: Story = {
  render: () => <DecimalHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByLabelText('Building value currency');
    const amount = canvas.getByLabelText('Building value amount');
    await expect(amount).toHaveValue('');
    await expect(amount).not.toHaveAttribute('aria-describedby');
    await userEvent.tab();
    await expect(select).toHaveFocus();
    await userEvent.tab();
    await expect(amount).toHaveFocus();
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('null');
  },
};

/** An amount above 2^53 stays exact: the emitted value is the typed string, never a float. */
export const ExactLargeAmount: Story = {
  render: () => <DecimalHarness label="Total insured value" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByLabelText('Total insured value amount');
    await userEvent.type(amount, '9007199254740993.25');
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('9007199254740993.25');
    await userEvent.tab();
    await expect(amount).toHaveValue('9,007,199,254,740,993.25');
  },
};

/** USD allows 2 decimals. A third is refused (not rounded) and the reason is announced politely. */
export const RefusesExtraDecimals: Story = {
  render: () => <DecimalHarness label="Annual premium" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByLabelText('Annual premium amount');
    await userEvent.type(amount, '1200.505');
    await expect(amount).toHaveValue('1200.50');
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('1200.50');
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent(
        'USD amounts allow up to 2 decimal places. The extra digit was not added.',
      ),
    );
  },
};

/**
 * JPY has no minor units, so the decimal point is refused, and so is the digit typed after it
 * (PM 11391 C1): "480000.5" stays 480000 instead of becoming 4,800,005.
 */
export const YenNoMinorUnits: Story = {
  render: () => <DecimalHarness label="Contents value" initialCurrency="JPY" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByLabelText('Contents value amount');
    await userEvent.type(amount, '480000.5');
    await expect(amount).toHaveValue('480000');
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('480000');
    // The reason stays visible (and linked) and says the following digit was refused too.
    const status = canvas.getByRole('status');
    await expect(status).toHaveTextContent(
      'JPY amounts have no decimal places. The extra digit was not added.',
    );
    await expect(status).toHaveTextContent('Digits typed after it were not added either');
    await expect(amount.getAttribute('aria-describedby')).toBe(status.id);
    await userEvent.tab();
    await userEvent.click(amount);
    await expect(status).toHaveTextContent('');
    await expect(amount).not.toHaveAttribute('aria-describedby');
  },
};

/**
 * C1 lock: after a refused fraction digit, more digits are refused until the user does something
 * other than type a digit. Pressing End (a caret move) unlocks; Backspace edits normally.
 */
export const RefusalLocksFollowingDigits: Story = {
  render: () => <DecimalHarness label="Each occurrence limit" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByLabelText('Each occurrence limit amount');
    await userEvent.type(amount, '1200.505000');
    await expect(amount).toHaveValue('1200.50');
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('1200.50');
    const status = canvas.getByRole('status');
    await expect(status).toHaveTextContent('USD amounts allow up to 2 decimal places.');
    await expect(status).toHaveTextContent('Move the cursor or press Backspace to keep editing.');
    await expect(amount.getAttribute('aria-describedby')).toBe(status.id);
    // Backspace ends the lock and edits the fraction as usual.
    await userEvent.type(amount, '{Backspace}7', { skipClick: true });
    await expect(amount).toHaveValue('1200.57');
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('1200.57');
    // The reason stays visible until the next focus.
    await expect(status).not.toHaveTextContent('');
  },
};

/** C1 in JPY: the lock ends on a caret move, and typing then edits the integer as the user intends. */
export const YenLockEndsOnCaretMove: Story = {
  render: () => <DecimalHarness label="Sum insured" initialCurrency="JPY" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByLabelText('Sum insured amount');
    await userEvent.type(amount, '250000.75');
    await expect(amount).toHaveValue('250000');
    await userEvent.type(amount, '{End}1', { skipClick: true });
    await expect(amount).toHaveValue('2500001');
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('2500001');
  },
};

/** C2: an over-precision paste is refused whole, never truncated, and the reason shows. */
export const PasteOverPrecisionRefused: Story = {
  render: () => <DecimalHarness label="Deductible" initial="500" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByLabelText('Deductible amount');
    await userEvent.click(amount);
    await userEvent.keyboard('{End}');
    await userEvent.paste('.125');
    await expect(amount).toHaveValue('500');
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('500');
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'USD amounts allow up to 2 decimal places.',
    );
    // A paste does not lock: the next digit is accepted.
    await userEvent.type(amount, '0', { skipClick: true });
    await expect(amount).toHaveValue('5000');
  },
};

/** Switching USD → JPY with "1200.50" is flagged as an error the caller shows; nothing is rounded. */
export const CurrencyChangeExceedsMinorUnits: Story = {
  render: () => <DecimalHarness label="Business interruption" initial="1200.50" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.selectOptions(canvas.getByLabelText('Business interruption currency'), 'JPY');
    const amount = canvas.getByLabelText('Business interruption amount');
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    const describedBy = amount.getAttribute('aria-describedby');
    await expect(describedBy).toBe('currency-story-error');
    await expect(canvasElement.querySelector(`#${describedBy}`)).toHaveTextContent(
      'it was not rounded',
    );
    await expect(canvas.getByTestId('emitted')).toHaveTextContent('1200.50');
    await expect(amount).toHaveValue('1,200.50');
  },
};

/** Error: required amount missing. aria-describedby points at the rendered message only. */
export const ErrorRequired: Story = {
  render: () => <DecimalHarness requiredError />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const amount = canvas.getByLabelText('Building value amount');
    await expect(amount).toHaveAttribute('aria-invalid', 'true');
    await expect(canvasElement.querySelector('#currency-story-error')).toHaveTextContent(
      'Enter the building value.',
    );
    await userEvent.type(amount, '5');
    await expect(amount).not.toHaveAttribute('aria-describedby');
  },
};

export const Disabled: Story = {
  render: () => <DecimalHarness initial="64200000" disabled />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Building value amount')).toBeDisabled();
    await expect(canvas.getByLabelText('Building value amount')).toHaveValue('64,200,000');
    await expect(canvas.getByLabelText('Building value currency')).toBeDisabled();
  },
};

/** Deprecated numeric mode, kept for existing consumers: no status region, onChange gets a number. */
export const LegacyNumeric: Story = {
  render: function LegacyNumericStory() {
    const [amount, setAmount] = useState<number | null>(1250000.5);
    const [currency, setCurrency] = useState('USD');
    return (
      <div style={{ maxWidth: 420 }}>
        <CurrencyInput
          label="Sum insured"
          value={amount}
          currencyCode={currency}
          onChange={setAmount}
          onCurrencyChange={setCurrency}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Sum insured amount')).toHaveValue('1,250,000.5');
    await expect(canvas.queryByRole('status')).toBeNull();
  },
};

/** 375 px: the group fits the viewport without horizontal scroll. */
export const Narrow375: Story = {
  parameters: storyViewport(375),
  render: () => (
    <div style={{ padding: 16 }}>
      <DecimalHarness label="Location TIV" initial="103250000.00" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Location TIV amount')).toHaveValue('103,250,000.00');
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
  },
};
