import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect } from '@storybook/test';
import Select from '../../components/Select.js';

const meta: Meta<typeof Select> = {
  id: 'xds-select',
  title: 'Form Elements/Select',
  component: Select,
};

export default meta;

type Story = StoryObj<typeof Select>;

export const Default: Story = {
  render: () => (
    <Select defaultValue="">
      <option value="">Select Tranche Level</option>
      <option value="junior">Junior Equity</option>
      <option value="mezz">Mezzanine Debt</option>
      <option value="senior">Senior Secure</option>
    </Select>
  ),
};

export const Disabled: Story = {
  render: () => (
    <Select defaultValue="senior" disabled>
      <option value="junior">Junior Equity</option>
      <option value="senior">Senior Secure</option>
    </Select>
  ),
};

const ControlledSelect = () => {
  const [value, setValue] = useState('');
  return (
    <Select aria-label="Tranche level" value={value} onChange={(e) => setValue(e.target.value)}>
      <option value="">Select Tranche Level</option>
      <option value="junior">Junior Equity</option>
      <option value="mezz">Mezzanine Debt</option>
      <option value="senior">Senior Secure</option>
    </Select>
  );
};

export const SelectsAnOption: Story = {
  render: () => <ControlledSelect />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole('combobox', { name: 'Tranche level' }) as HTMLSelectElement;

    await expect(select.value).toBe('');

    await userEvent.selectOptions(select, 'Mezzanine Debt');

    await expect(select.value).toBe('mezz');
    await expect(
      (canvas.getByRole('option', { name: 'Mezzanine Debt' }) as HTMLOptionElement).selected,
    ).toBe(true);
  },
};

const longLabel =
  'Excess of loss, per-risk, second layer, aggregate annual deductible with reinstatement premium';

/** AIN-504: exactly one chevron indicator, and long option text never runs under it (375 px). */
export const LongOptionLabel: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => (
    <div style={{ display: 'grid', gap: 12, maxWidth: 343 }}>
      <Select aria-label="Treaty structure" defaultValue="long">
        <option value="long">{longLabel}</option>
        <option value="qs">Quota share</option>
      </Select>
      <Select aria-label="Native arrow (bare)" bare defaultValue="qs">
        <option value="qs">Quota share</option>
      </Select>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const select = canvas.getByRole('combobox', { name: 'Treaty structure' }) as HTMLSelectElement;
    const style = getComputedStyle(select);
    // Native appearance is reset, so only the XDS glyph (aria-hidden) is drawn.
    await expect(style.appearance).toBe('none');
    const chevrons = canvasElement.querySelectorAll('[aria-hidden="true"]');
    await expect(chevrons.length).toBe(1);
    // The glyph sits inside the reserved right padding, never over the value text.
    const glyph = chevrons[0].getBoundingClientRect();
    const box = select.getBoundingClientRect();
    await expect(glyph.left).toBeGreaterThanOrEqual(box.right - parseFloat(style.paddingRight) - 1);
    // Bare keeps the native arrow.
    const bare = canvas.getByRole('combobox', { name: 'Native arrow (bare)' });
    await expect(getComputedStyle(bare).appearance).not.toBe('none');
  },
};
