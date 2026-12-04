import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import ScrollableNavigation from '../../components/ScrollableNavigation.js';
const items = [
  'Dashboard',
  'Submissions',
  'Underwriting',
  'Coverage Structuring',
  'Data Pipeline',
  'Marketplace',
  'Claims',
  'Reports',
  'Settings',
  'Network',
].map((label) => ({ id: `/${label.toLowerCase().replaceAll(' ', '-')}`, label }));
const meta = {
  id: 'xds-scrollablenavigation',
  title: 'Navigation/ScrollableNavigation',
  component: ScrollableNavigation,
  args: { items, activeId: '/dashboard' },
  parameters: { layout: 'padded' },
} satisfies Meta<typeof ScrollableNavigation>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Desktop: Story = {};
export const Mobile: Story = {
  render: (args) => (
    <div style={{ width: 320, maxWidth: '100%' }}>
      <ScrollableNavigation {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const rail = canvas.getByRole('navigation', { name: 'Applications' });
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Scroll applications right' })).toBeEnabled(),
    );
    expect(canvas.getByRole('button', { name: 'Scroll applications left' })).toBeDisabled();
    await userEvent.click(canvas.getByRole('button', { name: 'Scroll applications right' }));
    await waitFor(() => expect(rail.scrollLeft).toBeGreaterThan(0));
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Scroll applications left' })).toBeEnabled(),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Scroll applications left' }));
    await waitFor(() => expect(rail.scrollLeft).toBeLessThan(1));
    const search = canvas.getByRole('searchbox', { name: 'Search applications' });
    await userEvent.type(search, 'network');
    expect(within(rail).getAllByRole('link')).toHaveLength(1);
    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: 'Scroll applications right' }),
      ).not.toBeInTheDocument(),
    );
    await userEvent.clear(search);
    await userEvent.type(search, 'no-match');
    expect(canvas.getByRole('status')).toHaveTextContent('No applications match');
    await userEvent.keyboard('{Escape}');
    expect(within(rail).getAllByRole('link')).toHaveLength(items.length);
    const result = document.createElement('p');
    result.textContent = 'Mobile navigation checks passed';
    canvasElement.appendChild(result);
  },
};
export const ActiveLinkAtEnd: Story = {
  ...Mobile,
  args: { activeId: '/network' },
  play: undefined,
};
export const NoOverflow: Story = { args: { items: items.slice(0, 2) } };

/** AIN-461 c: the link rail is a marked, focusable scroll region while it overflows. */
export const ScrollRegionMobile: Story = {
  ...Mobile,
  name: 'Scroll region: marked, named and reachable by Tab (mobile)',
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const rail = canvas.getByRole('navigation', { name: 'Applications' });
    await waitFor(() => expect(rail).toHaveAttribute('data-xds-scroll-region', 'overflowing'));
    // The links are the tab stops, so the rail adds none (no duplicate stop before them).
    await expect(rail).not.toHaveAttribute('tabindex');
    const firstLink = within(rail).getAllByRole('link')[0];
    (document.activeElement as HTMLElement | null)?.blur();
    for (let i = 0; i < 8 && !rail.contains(document.activeElement); i += 1) {
      await userEvent.tab();
    }
    // Real Tab presses land on the first link, never on the rail itself.
    await expect(firstLink).toHaveFocus();
    await expect(rail).not.toHaveFocus();
  },
};
export const ScrollRegionFits: Story = {
  ...NoOverflow,
  name: 'Scroll region: fits, adds no tab stop',
  play: async ({ canvasElement }) => {
    const rail = within(canvasElement).getByRole('navigation', { name: 'Applications' });
    await expect(rail).toHaveAttribute('data-xds-scroll-region', '');
    await expect(rail).not.toHaveAttribute('tabindex');
  },
};
