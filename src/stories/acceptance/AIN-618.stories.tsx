/**
 * AIN-618 acceptance stories (Test Agent). RequestedCoverageEditor must carry limits and
 * deductibles as exact decimal strings (CurrencyInput valueDecimal/onDecimalChange) and never
 * default a currency.
 *
 * Ticket ACs: AC1 exact decimals, AC2 large values, AC3 existing numeric values, AC4 no invented
 * currency, AC5 invalid input fails closed, AC6 evidence (these play functions).
 * BA additions adopted by the Architecture & Design comment (13382): AC3b legacy precision note,
 * AC5b zero and over-precision, AC7 pasted separators, AC8 accessible names.
 *
 * Each story's harness is a controlled consumer that stores what `onChange` emits and logs every
 * call, so the checks read exactly what a page would save.
 *
 * Run: npm run build-storybook && node scripts/run-stories.mjs --title "Acceptance/AIN-618"
 */
import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import RequestedCoverageEditor, {
  type RequestedCoverage,
  type RequestedCoverageFieldErrors,
} from '../../components/RequestedCoverageEditor.js';

const logs = new Map<string, RequestedCoverage[][]>();
const callsOf = (id: string) => logs.get(id) ?? [];
const lastRow = (id: string, index = 0): RequestedCoverage => {
  const calls = callsOf(id);
  if (!calls.length) throw new Error('RequestedCoverageEditor never called onChange');
  return calls[calls.length - 1][index];
};

function Harness({
  id,
  initial,
  fieldErrors,
}: {
  id: string;
  initial: RequestedCoverage[];
  fieldErrors?: RequestedCoverageFieldErrors[];
}) {
  const [rows, setRows] = useState<RequestedCoverage[]>(initial);
  const [mount, setMount] = useState(0);
  if (!logs.has(id)) logs.set(id, []);
  return (
    <div style={{ maxWidth: 880, padding: 16 }}>
      <button type="button" onClick={() => setMount((n) => n + 1)}>
        Re-render editor
      </button>
      <RequestedCoverageEditor
        key={mount}
        value={rows}
        fieldErrors={fieldErrors}
        allowReorder={false}
        onChange={(next) => {
          logs.get(id)!.push(JSON.parse(JSON.stringify(next)));
          setRows(next);
        }}
      />
    </div>
  );
}

const story = (
  id: string,
  initial: RequestedCoverage[],
  fieldErrors?: RequestedCoverageFieldErrors[],
) => {
  logs.delete(id);
  return <Harness id={id} initial={initial} fieldErrors={fieldErrors} />;
};

const usdRow = (over: Partial<RequestedCoverage> = {}): RequestedCoverage => ({
  coverageId: 'cov-property',
  name: 'Property damage',
  selected: true,
  limit: null,
  deductible: null,
  limitCurrencyCode: 'USD',
  deductibleCurrencyCode: 'USD',
  terms: '',
  ...over,
});

const digits = (s: string) => s.replace(/,/g, '');

/** Every limit/deductible the editor ever emitted must be a string or null, never a number. */
async function expectNoNumbers(id: string) {
  const numbers: string[] = [];
  callsOf(id).forEach((rows, call) =>
    rows.forEach((row, i) => {
      for (const key of ['limit', 'deductible'] as const)
        if (typeof row[key] === 'number')
          numbers.push(`call ${call + 1} row ${i} ${key} = number ${row[key]}`);
    }),
  );
  await expect(numbers).toEqual([]);
}

const meta: Meta = {
  title: 'Acceptance/AIN-618',
  parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj;

/** AC1 + AC8: typed 250000000.50 is emitted as the string "250000000.50" for limit and deductible. */
export const ExactDecimal: Story = {
  render: () => story('exact', [usdRow()]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // AC8: every amount and currency control has a per-row accessible name.
    await expect(
      canvas.getByRole('combobox', { name: 'Property damage limit currency' }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('combobox', { name: 'Property damage deductible currency' }),
    ).toBeInTheDocument();
    const limit = canvas.getByRole('textbox', { name: 'Property damage limit amount' });
    await userEvent.type(limit, '250000000.50');
    await userEvent.tab();
    await expect(lastRow('exact').limit).toBe('250000000.50');
    const deductible = canvas.getByRole('textbox', { name: 'Property damage deductible amount' });
    await userEvent.type(deductible, '25000.05');
    await userEvent.tab();
    await expect(lastRow('exact').deductible).toBe('25000.05');
    await expect(lastRow('exact').limit).toBe('250000000.50');
    await expectNoNumbers('exact');
  },
};

/** AC2: 9007199254740993.01 (above 2^53) keeps every digit when emitted and after a re-render. */
export const LargeValue: Story = {
  render: () => story('large', [usdRow()]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Property damage limit amount' }),
      '9007199254740993.01',
    );
    await userEvent.tab();
    await expect(lastRow('large').limit).toBe('9007199254740993.01');
    await userEvent.click(canvas.getByRole('button', { name: 'Re-render editor' }));
    const again = canvas.getByRole('textbox', { name: 'Property damage limit amount' });
    await waitFor(() =>
      expect(digits((again as HTMLInputElement).value)).toBe('9007199254740993.01'),
    );
    await expectNoNumbers('large');
  },
};

/** AC3: a stored numeric limit shows String(n) and is not rewritten unless the user edits it. */
export const LegacyNumber: Story = {
  render: () => story('legacy', [usdRow({ limit: 2500000.75, deductible: null })]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const limit = canvas.getByRole('textbox', {
      name: 'Property damage limit amount',
    }) as HTMLInputElement;
    await expect(digits(limit.value)).toBe(String(2500000.75));
    await expect(callsOf('legacy')).toEqual([]);
    // Editing a different field must leave the stored limit exactly as it was.
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Property damage deductible amount' }),
      '1000',
    );
    await userEvent.tab();
    await expect(lastRow('legacy').limit).toBe(2500000.75);
    await expect(lastRow('legacy').deductible).toBe('1000');
  },
};

/** AC3b (BA, adopted in 13382): an unsafe stored number is shown with a re-enter note, never rewritten. */
export const LegacyUnsafeNumber: Story = {
  render: () => story('unsafe', [usdRow({ limit: 12345678901234568, deductible: 5000 })]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const limit = canvas.getByRole('textbox', { name: 'Property damage limit amount' });
    await expect(digits((limit as HTMLInputElement).value)).toBe(String(12345678901234568));
    const describedBy = (limit.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    const notes = describedBy
      .map((id) => canvasElement.ownerDocument.getElementById(id)?.textContent ?? '')
      .join(' ');
    await expect(notes).toMatch(/may have lost/i);
    await expect(notes).toMatch(/re-enter/i);
    // The safe deductible carries no such note.
    const deductible = canvas.getByRole('textbox', { name: 'Property damage deductible amount' });
    const dNotes = (deductible.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => canvasElement.ownerDocument.getElementById(id)?.textContent ?? '')
      .join(' ');
    await expect(dNotes).not.toMatch(/may have lost/i);
    await expect(callsOf('unsafe')).toEqual([]);
  },
};

/** AC4: no currency is defaulted; the code stays absent until the user picks one. */
export const NoCurrency: Story = {
  render: () =>
    story('nocur', [
      {
        coverageId: 'cov-gl',
        name: 'General liability',
        selected: true,
        limit: null,
        deductible: null,
        terms: '',
      },
    ]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const limitCurrency = canvas.getByRole('combobox', {
      name: 'General liability limit currency',
    }) as HTMLSelectElement;
    const deductibleCurrency = canvas.getByRole('combobox', {
      name: 'General liability deductible currency',
    }) as HTMLSelectElement;
    await expect(limitCurrency.value).toBe('');
    await expect(deductibleCurrency.value).toBe('');
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'General liability limit amount' }),
      '1000000',
    );
    await userEvent.tab();
    let row = lastRow('nocur');
    await expect(row.limit).toBe('1000000');
    for (const key of ['limitCurrencyCode', 'deductibleCurrencyCode', 'currencyCode'] as const)
      await expect(row[key] ?? null).toBeNull();
    await expect(limitCurrency.value).toBe('');
    await userEvent.selectOptions(limitCurrency, 'EUR');
    row = lastRow('nocur');
    await expect(row.limitCurrencyCode).toBe('EUR');
    await expect(row.deductibleCurrencyCode ?? null).toBeNull();
    await expect(row.currencyCode ?? null).toBeNull();
    await expect(row.limit).toBe('1000000');
    await expectNoNumbers('nocur');
  },
};

/** AC5: non-numeric or negative input is refused, never coerced; errors arrive through fieldErrors. */
export const InvalidFailsClosed: Story = {
  render: () =>
    story(
      'invalid',
      [
        usdRow({ limit: '5000000', deductible: null }),
        usdRow({
          coverageId: 'cov-bi',
          name: 'Business interruption',
          limit: '-5',
          deductible: 'abc',
        }),
      ],
      [
        { limit: 'Enter the limit as a positive amount.' },
        {
          limit: 'Enter the limit as a positive amount.',
          deductible: 'Enter the deductible as an amount.',
        },
      ],
    ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const doc = canvasElement.ownerDocument;
    const describedText = (el: HTMLElement) =>
      (el.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => doc.getElementById(id)?.textContent ?? '')
        .join(' ');

    // Typed letters and a minus sign are refused: the amount and the emitted row are unchanged.
    const limit = canvas.getByRole('textbox', {
      name: 'Property damage limit amount',
    }) as HTMLInputElement;
    await userEvent.type(limit, 'abc-');
    await userEvent.tab();
    await expect(digits(limit.value)).toBe('5000000');
    for (const rows of callsOf('invalid')) await expect(rows[0].limit).toBe('5000000');

    // A field error on a monetary row: aria-invalid + aria-describedby to the message.
    await expect(limit).toHaveAttribute('aria-invalid', 'true');
    await expect(describedText(limit)).toContain('Enter the limit as a positive amount.');

    // Stored invalid values (negative, letters) render as they are, flagged, and are not coerced.
    const badLimit = canvas.getByRole('textbox', { name: /Business interruption limit/ });
    const badDeductible = canvas.getByRole('textbox', {
      name: /Business interruption deductible/,
    });
    await expect((badLimit as HTMLInputElement).value).toBe('-5');
    await expect((badDeductible as HTMLInputElement).value).toBe('abc');
    await expect(badLimit).toHaveAttribute('aria-invalid', 'true');
    await expect(badDeductible).toHaveAttribute('aria-invalid', 'true');
    await expect(describedText(badLimit)).toContain('Enter the limit as a positive amount.');
    await expect(describedText(badDeductible)).toContain('Enter the deductible as an amount.');
    for (const rows of callsOf('invalid')) {
      await expect(rows[1].limit).toBe('-5');
      await expect(rows[1].deductible).toBe('abc');
    }
    await expectNoNumbers('invalid');
  },
};

/** AC5b (BA, adopted in 13382): "0" is emitted as "0", empty as null, and 1.234 USD is refused. */
export const ZeroAndPrecision: Story = {
  render: () => story('zero', [usdRow()]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const doc = canvasElement.ownerDocument;
    const limit = canvas.getByRole('textbox', {
      name: 'Property damage limit amount',
    }) as HTMLInputElement;
    await userEvent.type(limit, '0');
    await userEvent.tab();
    await expect(lastRow('zero').limit).toBe('0');
    await userEvent.clear(limit);
    await userEvent.tab();
    await expect(lastRow('zero').limit).toBeNull();

    await userEvent.type(limit, '1.234');
    const emitted = callsOf('zero').map((rows) => rows[0].limit);
    await expect(emitted).not.toContain('1.234');
    await expect(lastRow('zero').limit).toBe('1.23');
    await expect(digits(limit.value)).toBe('1.23');
    // The refusal is shown and announced from the amount field.
    const described = (limit.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => doc.getElementById(id)?.textContent ?? '')
      .join(' ');
    await expect(described).toMatch(/USD amounts allow up to 2 decimal places/);
    await expectNoNumbers('zero');
  },
};

/** AC7 (BA, adopted in 13382): a pasted "250,000,000.50" is emitted as "250000000.50". */
export const PastedSeparators: Story = {
  render: () => story('paste', [usdRow()]),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const limit = canvas.getByRole('textbox', { name: 'Property damage limit amount' });
    await userEvent.click(limit);
    await userEvent.paste('250,000,000.50');
    await userEvent.tab();
    await expect(lastRow('paste').limit).toBe('250000000.50');
    await expectNoNumbers('paste');
  },
};
