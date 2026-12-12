import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, expect, userEvent, waitFor, fn } from '@storybook/test';
import Toggletip from '../../components/Toggletip.js';

const meta: Meta<typeof Toggletip> = {
  id: 'xds-toggletip',
  title: 'Feedback/Toggletip',
  component: Toggletip,
  decorators: [
    (StoryFn) => (
      <div style={{ padding: 24, minHeight: 160 }}>
        <StoryFn />
      </div>
    ),
  ],
  args: {
    label: 'About the rate source',
    children: 'Rates come from the synthetic FX feed and are dated per business day.',
    onOpenChange: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof Toggletip>;

/** Click, tap, Enter and Space open it; Escape closes it; focus alone does not open it. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'About the rate source' });
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    trigger.focus();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{Enter}');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText(/synthetic FX feed/)).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
    await userEvent.keyboard(' ');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(document.body);
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'));
  },
};

export const OpenAtRightEdge: Story = {
  args: { placement: 'bottom-end', defaultOpen: true },
  decorators: [
    (StoryFn) => (
      <div
        style={{
          padding: 24,
          minHeight: 160,
          display: 'flex',
          justifyContent: 'flex-end',
          alignItems: 'flex-start',
        }}
      >
        <StoryFn />
      </div>
    ),
  ],
};

export const WithVisibleLabel: Story = {
  args: {
    label: 'Explain Net premium',
    triggerContent: <span>Net premium</span>,
    children: 'Premium after commission and taxes, in the contract currency.',
  },
};
