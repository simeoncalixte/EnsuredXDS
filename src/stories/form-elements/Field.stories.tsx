import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from '@storybook/test';
import Field from '../../components/Field.js';
import Select from '../../components/Select.js';
import Textarea from '../../components/Textarea.js';
import CurrencyInput from '../../components/CurrencyInput.js';

const meta: Meta<typeof Field> = {
  title: 'Form Elements/Field',
  component: Field,
  parameters: {
    docs: {
      description: {
        component:
          'Labelled wrapper for Select, CurrencyInput and Textarea. Wires label, hint, error, required and unsaved state once. FormField stays the text/date/number shortcut.',
      },
    },
  },
};
export default meta;
type Story = StoryObj<typeof Field>;

const Construction = () => (
  <Select defaultValue="">
    <option value="">Select…</option>
    <option value="frame">Frame</option>
    <option value="masonry">Masonry</option>
  </Select>
);

export const SelectInvalidChanged: Story = {
  render: () => (
    <Field
      label="Construction class"
      required
      changed
      hint="As recorded in the survey report"
      error="Choose a construction class"
    >
      <Construction />
    </Field>
  ),
  // Unsaved state is announced: hint, then "Unsaved", then the error (AIN-549 review).
  play: async ({ canvasElement }) => {
    const select = within(canvasElement).getByRole('combobox', { name: /Construction class/ });
    const described = (select.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => canvasElement.ownerDocument.getElementById(id)?.textContent);
    await expect(described).toEqual([
      'As recorded in the survey report',
      'Unsaved',
      'Choose a construction class',
    ]);
  },
};

const CurrencyDecimalDemo = () => {
  const [value, setValue] = useState<string | null>('250000000.50');
  const [currency, setCurrency] = useState('USD');
  return (
    <Field label="Total insured value" required hint="Replacement value of all insured locations">
      <CurrencyInput
        label="Total insured value"
        valueDecimal={value}
        onDecimalChange={setValue}
        currencyCode={currency}
        onCurrencyChange={setCurrency}
      />
    </Field>
  );
};

export const CurrencyDecimal: Story = { render: () => <CurrencyDecimalDemo /> };

export const TextareaWithCount: Story = {
  render: () => (
    <Field label="Underwriting notes" hint="Visible to the underwriting team only">
      <Textarea maxLength={200} showCount defaultValue="" />
    </Field>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Field label="Construction class" disabled hint="Locked once bound">
      <Construction />
    </Field>
  ),
};
