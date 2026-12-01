import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import SubNavigation from '../../components/SubNavigation.js';
import { expectStoryViewport, storyViewport, storyViewports } from '../viewport.js';

const meta: Meta<typeof SubNavigation> = {
  id: 'xds-subnavigation',
  title: 'Navigation/SubNavigation',
  parameters: { viewport: { viewports: storyViewports } },
};

export default meta;
type Story = StoryObj<typeof SubNavigation>;

const TABS = [
  { id: 'general', label: 'General Info' },
  { id: 'allocation', label: 'Allocation Map' },
  { id: 'exposure', label: 'Exposure Logs' },
  { id: 'governance', label: 'Governance History' },
];

const Harness = ({ initial = 'general' }: { initial?: string }) => {
  const [active, setActive] = useState(initial);
  return (
    <SubNavigation tabs={TABS} activeId={active} onChange={setActive} label="Treaty sections" />
  );
};

/** Every tab label is shown in full (AIN-462 f): never cut mid-word, never an ellipsis. */
async function expectLabelsInFull(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  for (const { label } of TABS) {
    const tab = canvas.getByRole('button', { name: label });
    await expect(tab.scrollWidth).toBeLessThanOrEqual(tab.clientWidth);
    await expect(getComputedStyle(tab).textOverflow).not.toBe('ellipsis');
  }
}

export const Default: Story = {
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expectLabelsInFull(canvasElement);
    // At 1280 the tabs fit, so the row is not a scroll region and adds no tab stop.
    const row = canvas.getByRole('region', { name: 'Treaty sections' });
    await expect(row).toHaveAttribute('data-xds-scroll-region', '');
    await expect(row).not.toHaveAttribute('tabindex');
    await userEvent.click(canvas.getByRole('button', { name: 'Exposure Logs' }));
    await expect(canvas.getByRole('button', { name: 'Exposure Logs' })).toHaveAttribute(
      'aria-current',
      'step',
    );
  },
};

export const Narrow375: Story = {
  name: 'Narrow (375): scrolls, labels in full',
  parameters: storyViewport(375),
  render: () => (
    <div style={{ padding: 16 }}>
      <Harness initial="governance" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    await expectLabelsInFull(canvasElement);
    // The tabs don't fit, so the row is the declared, named, focusable scroll region.
    const row = canvas.getByRole('region', { name: 'Treaty sections' });
    await waitFor(() => expect(row).toHaveAttribute('data-xds-scroll-region', 'overflowing'));
    await expect(row).toHaveAttribute('tabindex', '0');
    // The page itself never scrolls sideways.
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    // The current tab (the last one) was scrolled into view.
    const current = canvas.getByRole('button', { name: 'Governance History' });
    const bounds = row.getBoundingClientRect();
    const rect = current.getBoundingClientRect();
    await expect(rect.left).toBeGreaterThanOrEqual(bounds.left - 1);
    await expect(rect.right).toBeLessThanOrEqual(bounds.right + 1);
    // Keyboard: the region is reachable by Tab, so the browser's arrow-key scrolling applies.
    row.focus();
    await expect(row).toHaveFocus();
    // Its focus ring is drawn on the unmasked wrapper, so the scroll shadow can't hide it.
    await expect(getComputedStyle(row.parentElement!).outlineStyle).toBe('solid');
    // Choosing an off-screen tab brings it into view.
    row.scrollLeft = row.scrollWidth;
    await userEvent.click(canvas.getByRole('button', { name: 'General Info' }));
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: 'General Info' }).getBoundingClientRect().left,
      ).toBeGreaterThanOrEqual(row.getBoundingClientRect().left - 1),
    );
  },
};
