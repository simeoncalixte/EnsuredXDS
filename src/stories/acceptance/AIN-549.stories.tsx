/// <reference types="vite/client" />
/**
 * AIN-549 acceptance stories (Test Agent). XDS labelled-field wrapper `Field` around Select,
 * CurrencyInput and Textarea.
 *
 * Ticket ACs: AC1 one wrapper for any XDS control, AC2 accessible name = visible label and
 * aria-required, AC3 hint/error via aria-describedby and aria-invalid only while invalid, AC4
 * invalid and changed (unsaved) states with a non-colour cue, AC6 stories for default, required,
 * hint, invalid, changed and disabled × Select/CurrencyInput/Textarea at 1280/768/375 with play
 * tests asserting name and description. BA addition (13130) AC5: CurrencyInput decimals pass
 * through the wrapper unchanged. Design (13387): `Field` in src/components/Field.tsx; CurrencyInput
 * inside a Field is a named group; changed state shows the text "Unsaved".
 * AC5 contrast is checked in tests/acceptance/AIN-549/field.test.mjs.
 *
 * Field is loaded with import.meta.glob so this file builds before Field.tsx exists; every play
 * then fails with "src/components/Field.tsx does not exist".
 *
 * Run: npm run build-storybook && node scripts/run-stories.mjs --title "Acceptance/AIN-549" \
 *        --widths 1280,768,375
 */
import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import Select from '../../components/Select.js';
import Textarea from '../../components/Textarea.js';
import CurrencyInput from '../../components/CurrencyInput.js';
import { expectStoryViewport, storyViewport, type StoryViewportWidth } from '../viewport.js';

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  changed?: boolean;
  disabled?: boolean;
  id?: string;
  children: React.ReactNode;
};
type FieldModule = { Field?: React.FC<FieldProps>; default?: React.FC<FieldProps> };
const fieldModules = import.meta.glob<FieldModule>('../../components/Field.tsx', { eager: true });
const fieldModule = Object.values(fieldModules)[0];
const Field: React.FC<FieldProps> | undefined = fieldModule?.Field ?? fieldModule?.default;

const MISSING = 'AIN-549: src/components/Field.tsx does not exist (no XDS labelled Field wrapper)';
const requireField = () => {
  if (!Field) throw new Error(MISSING);
};

type Control = 'Select' | 'CurrencyInput' | 'Textarea';
type State = 'Default' | 'Required' | 'WithHint' | 'Invalid' | 'Changed' | 'Disabled';

const LABELS: Record<Control, string> = {
  Select: 'Construction class',
  CurrencyInput: 'Total insured value',
  Textarea: 'Underwriting notes',
};
const HINT: Record<Control, string> = {
  Select: 'As recorded in the survey report',
  CurrencyInput: 'Replacement value of all insured locations',
  Textarea: 'Visible to the underwriting team only',
};
const ERROR: Record<Control, string> = {
  Select: 'Choose a construction class',
  CurrencyInput: 'Enter the total insured value',
  Textarea: 'Add a note before referring this risk',
};

const propsFor = (control: Control, state: State): Omit<FieldProps, 'children'> => {
  const base = { label: LABELS[control] };
  switch (state) {
    case 'Required':
      return { ...base, required: true };
    case 'WithHint':
      return { ...base, hint: HINT[control] };
    case 'Invalid':
      return { ...base, required: true, hint: HINT[control], error: ERROR[control] };
    case 'Changed':
      return { ...base, changed: true };
    case 'Disabled':
      return { ...base, disabled: true, hint: HINT[control] };
    default:
      return base;
  }
};

function Harness({
  control,
  field,
  onDecimal,
  onCurrency,
  initialDecimal = '1250000.00',
}: {
  control: Control;
  field: Omit<FieldProps, 'children'>;
  onDecimal?: (v: string | null) => void;
  onCurrency?: (c: string) => void;
  initialDecimal?: string | null;
}) {
  const [select, setSelect] = useState('frame');
  const [notes, setNotes] = useState('Sprinklered warehouse, 2019 survey.');
  const [amount, setAmount] = useState<string | null>(initialDecimal);
  const [currency, setCurrency] = useState('USD');
  if (!Field) return <p role="alert">{MISSING}</p>;
  let child: React.ReactNode;
  if (control === 'Select')
    child = (
      <Select value={select} onChange={(e) => setSelect(e.target.value)}>
        <option value="">Select…</option>
        <option value="frame">Frame</option>
        <option value="masonry">Joisted masonry</option>
        <option value="fire-resistive">Fire resistive</option>
      </Select>
    );
  else if (control === 'Textarea')
    child = (
      <Textarea
        value={notes}
        maxLength={200}
        showCount
        onChange={(e) => setNotes(e.target.value)}
      />
    );
  else
    child = (
      <CurrencyInput
        label={field.label}
        valueDecimal={amount}
        currencyCode={currency}
        onDecimalChange={(v) => {
          onDecimal?.(v);
          setAmount(v);
        }}
        onCurrencyChange={(c) => {
          onCurrency?.(c);
          setCurrency(c);
        }}
      />
    );
  return (
    <div style={{ maxWidth: 560, padding: 16 }}>
      <Field {...field}>{child}</Field>
    </div>
  );
}

/** The labelled control (for CurrencyInput: the amount input inside the named group). */
const controlOf = async (canvasElement: HTMLElement, control: Control, name: string | RegExp) => {
  const canvas = within(canvasElement);
  if (control === 'Select') return canvas.getByRole('combobox', { name });
  if (control === 'Textarea') return canvas.getByRole('textbox', { name });
  const group = canvas.getByRole('group', { name });
  await expect(
    within(group).getByRole('combobox', { name: `${LABELS.CurrencyInput} currency` }),
  ).toBeInTheDocument();
  return within(group).getByRole('textbox', { name });
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function checkState(canvasElement: HTMLElement, control: Control, state: State) {
  requireField();
  const label = LABELS[control];
  const canvas = within(canvasElement);
  // AC2: the accessible name is the visible label. In the changed state the "Unsaved" cue may be
  // read after the label (design 13387 §5), so only the start of the name is pinned there.
  const name = state === 'Changed' ? new RegExp(`^${escape(label)}\\b`) : label;
  const el = await controlOf(canvasElement, control, name);
  if (state !== 'Changed') await expect(el).toHaveAccessibleName(label);
  await expect(canvas.getAllByText(new RegExp(`^\\s*${escape(label)}`))[0]).toBeVisible();

  // AC2: aria-required only when required.
  if (state === 'Required' || state === 'Invalid')
    await expect(el).toHaveAttribute('aria-required', 'true');
  else await expect(el).not.toHaveAttribute('aria-required', 'true');

  // AC3: aria-invalid only while invalid; hint and error in the description.
  if (state === 'Invalid') {
    await expect(el).toHaveAttribute('aria-invalid', 'true');
    await expect(el).toHaveAccessibleDescription(expect.stringContaining(HINT[control]));
    await expect(el).toHaveAccessibleDescription(expect.stringContaining(ERROR[control]));
    await expect(canvas.getByText(ERROR[control])).toBeVisible();
  } else {
    await expect(el).not.toHaveAttribute('aria-invalid', 'true');
    await expect(canvas.queryByText(ERROR[control])).toBeNull();
  }
  if (state === 'WithHint' || state === 'Disabled') {
    await expect(el).toHaveAccessibleDescription(expect.stringContaining(HINT[control]));
    await expect(canvas.getByText(HINT[control])).toBeVisible();
  }

  // AC4: the changed state has a visible, announced text cue, not colour alone.
  if (state === 'Changed') {
    const cue = canvas.getByText(/^\s*Unsaved\s*$/);
    await expect(cue).toBeVisible();
    await expect(cue.closest('[aria-hidden="true"]')).toBeNull();
  } else await expect(canvas.queryByText(/^\s*Unsaved\s*$/)).toBeNull();

  // Disabled propagates to the control.
  if (state === 'Disabled') await expect(el).toBeDisabled();
  else await expect(el).toBeEnabled();
}

const meta: Meta = {
  title: 'Acceptance/AIN-549',
  parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj;

const make = (control: Control, state: State, width?: StoryViewportWidth): Story => ({
  name: `${control} — ${state}${width ? ` @ ${width}` : ''}`,
  ...(width ? { parameters: storyViewport(width) } : {}),
  render: () => <Harness control={control} field={propsFor(control, state)} />,
  play: async ({ canvasElement }) => {
    if (width) expectStoryViewport(width);
    await checkState(canvasElement, control, state);
  },
});

// AC6: default, required, hint, invalid, changed, disabled × Select, CurrencyInput, Textarea.
export const SelectDefault = make('Select', 'Default');
export const SelectRequired = make('Select', 'Required');
export const SelectWithHint = make('Select', 'WithHint');
export const SelectInvalid = make('Select', 'Invalid');
export const SelectChanged = make('Select', 'Changed');
export const SelectDisabled = make('Select', 'Disabled');
export const CurrencyInputDefault = make('CurrencyInput', 'Default');
export const CurrencyInputRequired = make('CurrencyInput', 'Required');
export const CurrencyInputWithHint = make('CurrencyInput', 'WithHint');
export const CurrencyInputInvalid = make('CurrencyInput', 'Invalid');
export const CurrencyInputChanged = make('CurrencyInput', 'Changed');
export const CurrencyInputDisabled = make('CurrencyInput', 'Disabled');
export const TextareaDefault = make('Textarea', 'Default');
export const TextareaRequired = make('Textarea', 'Required');
export const TextareaWithHint = make('Textarea', 'WithHint');
export const TextareaInvalid = make('Textarea', 'Invalid');
export const TextareaChanged = make('Textarea', 'Changed');
export const TextareaDisabled = make('Textarea', 'Disabled');

// AC6 at fixed widths (design 13387: invalid and changed at 768 and 375).
export const SelectInvalidTablet768 = make('Select', 'Invalid', 768);
export const SelectChangedNarrow375 = make('Select', 'Changed', 375);
export const CurrencyInputInvalidTablet768 = make('CurrencyInput', 'Invalid', 768);
export const CurrencyInputChangedNarrow375 = make('CurrencyInput', 'Changed', 375);
export const TextareaInvalidNarrow375 = make('Textarea', 'Invalid', 375);
export const TextareaChangedTablet768 = make('Textarea', 'Changed', 768);

// AC3: the error description and aria-invalid go away once the consumer clears the error.
function ToggleErrorHarness() {
  const [error, setError] = useState<string | undefined>(ERROR.Select);
  if (!Field) return <p role="alert">{MISSING}</p>;
  return (
    <div style={{ maxWidth: 560, padding: 16 }}>
      <button type="button" onClick={() => setError(undefined)}>
        Fix error
      </button>
      <Field label={LABELS.Select} hint={HINT.Select} error={error}>
        <Select defaultValue="">
          <option value="">Select…</option>
          <option value="frame">Frame</option>
        </Select>
      </Field>
    </div>
  );
}
export const InvalidClearsWhenFixed: Story = {
  name: 'Select — invalid clears when the error is removed',
  render: () => <ToggleErrorHarness />,
  play: async ({ canvasElement }) => {
    requireField();
    const canvas = within(canvasElement);
    const el = canvas.getByRole('combobox', { name: LABELS.Select });
    await expect(el).toHaveAttribute('aria-invalid', 'true');
    await userEvent.click(canvas.getByRole('button', { name: 'Fix error' }));
    await waitFor(() => expect(el).not.toHaveAttribute('aria-invalid', 'true'));
    await expect(el).toHaveAccessibleDescription(HINT.Select);
    await expect(canvas.queryByText(ERROR.Select)).toBeNull();
  },
};

// BA AC5: the wrapper never coerces a CurrencyInput decimal or its currency.
const decimals: (string | null)[] = [];
const currencyChanges: string[] = [];
export const CurrencyDecimalRoundTrip: Story = {
  name: 'CurrencyInput — exact decimal string round-trips through Field',
  render: () => {
    decimals.length = 0;
    currencyChanges.length = 0;
    return (
      <Harness
        control="CurrencyInput"
        field={{ label: LABELS.CurrencyInput, changed: true, hint: HINT.CurrencyInput }}
        initialDecimal={null}
        onDecimal={(v) => decimals.push(v)}
        onCurrency={(c) => currencyChanges.push(c)}
      />
    );
  },
  play: async ({ canvasElement }) => {
    requireField();
    const amount = await controlOf(
      canvasElement,
      'CurrencyInput',
      new RegExp(`^${escape(LABELS.CurrencyInput)}\\b`),
    );
    await userEvent.click(amount);
    await userEvent.type(amount, '250000000.50');
    await waitFor(() => expect(decimals[decimals.length - 1]).toBe('250000000.50'));
    await expect(typeof decimals[decimals.length - 1]).toBe('string');
    await userEvent.type(amount, '{backspace}{backspace}{backspace}');
    await userEvent.type(amount, '.07');
    await waitFor(() => expect(decimals[decimals.length - 1]).toBe('250000000.07'));
    const currency = within(canvasElement).getByRole('combobox', {
      name: `${LABELS.CurrencyInput} currency`,
    });
    await expect(currency).toHaveValue('USD');
    await expect(currencyChanges).toEqual([]);
  },
};
