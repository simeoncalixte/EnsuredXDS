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

const STATUS_TABS = [
  { id: 'general', label: 'General information' },
  { id: 'locations', label: 'Locations', status: { errors: 2 } },
  { id: 'coverages', label: 'Coverages', status: { changed: true } },
  { id: 'loss-history', label: 'Loss history', status: { errors: 1, changed: true } },
  { id: 'documents', label: 'Documents', status: { errors: 120 } },
  { id: 'clean', label: 'Referrals', status: { errors: 0, changed: false } },
];

const StatusHarness = ({ tabs = STATUS_TABS }: { tabs?: typeof STATUS_TABS }) => {
  const [active, setActive] = useState('general');
  return (
    <SubNavigation tabs={tabs} activeId={active} onChange={setActive} label="Submission sections" />
  );
};

/** AIN-634: no status, errors, changed, both, 99+, and an empty status all in one row. */
export const WithStatus: Story = {
  name: 'Per-tab status (errors, changed)',
  parameters: storyViewport(1280),
  render: () => <StatusHarness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Locations, 2 errors' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Coverages, changed' })).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Loss history, 1 error, changed' }),
    ).toBeVisible();
    // Above 99 the count reads "99+" but the accessible name keeps the exact number.
    const documents = canvas.getByRole('button', { name: 'Documents, 120 errors' });
    await expect(documents).toHaveTextContent('Documents99+');
    // The count is visible text, not colour alone.
    await expect(canvas.getByRole('button', { name: 'Locations, 2 errors' })).toHaveTextContent(
      '2',
    );
    // No errors and not changed: identical to a tab with no status (plain name, no badge).
    const clean = canvas.getByRole('button', { name: 'Referrals' });
    await expect(clean).toHaveTextContent(/^Referrals$/);
    await expect(clean).not.toHaveAttribute('aria-label');
    await expect(canvas.getByRole('button', { name: 'General information' })).toHaveTextContent(
      /^General information$/,
    );
    // Labels are never truncated.
    for (const name of ['Locations, 2 errors', 'Documents, 120 errors']) {
      const tab = canvas.getByRole('button', { name });
      await expect(tab.scrollWidth).toBeLessThanOrEqual(tab.clientWidth);
    }
    // aria-current behaviour is unchanged.
    await userEvent.click(canvas.getByRole('button', { name: 'Locations, 2 errors' }));
    await expect(canvas.getByRole('button', { name: 'Locations, 2 errors' })).toHaveAttribute(
      'aria-current',
      'step',
    );
  },
};

/** Status updates the accessible name without moving focus. */
export const StatusUpdatesKeepFocus: Story = {
  name: 'Status changes keep focus',
  parameters: storyViewport(1280),
  render: () => {
    const Live = () => {
      const [errors, setErrors] = useState(0);
      return (
        <div>
          <SubNavigation
            tabs={[
              { id: 'a', label: 'Locations', status: { errors } },
              { id: 'b', label: 'Coverages' },
            ]}
            activeId="a"
            label="Submission sections"
          />
          <button type="button" onClick={() => setErrors(3)}>
            Add errors
          </button>
        </div>
      );
    };
    return <Live />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Add errors' });
    trigger.focus();
    await userEvent.click(trigger);
    await expect(canvas.getByRole('button', { name: 'Locations, 3 errors' })).toBeVisible();
    await expect(trigger).toHaveFocus();
  },
};

export const WithStatusNarrow375: Story = {
  name: 'Per-tab status (375): scrolls, active tab in view',
  parameters: storyViewport(375),
  render: () => (
    <div style={{ padding: 16 }}>
      <StatusHarness />
    </div>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    const row = canvas.getByRole('region', { name: 'Submission sections' });
    await waitFor(() => expect(row).toHaveAttribute('data-xds-scroll-region', 'overflowing'));
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    await userEvent.click(canvas.getByRole('button', { name: 'Documents, 120 errors' }));
    await waitFor(() => {
      const rect = canvas
        .getByRole('button', { name: 'Documents, 120 errors' })
        .getBoundingClientRect();
      const bounds = row.getBoundingClientRect();
      expect(rect.left).toBeGreaterThanOrEqual(bounds.left - 1);
      expect(rect.right).toBeLessThanOrEqual(bounds.right + 1);
    });
  },
};
