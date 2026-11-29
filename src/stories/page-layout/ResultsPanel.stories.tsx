import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from '@storybook/test';
import ResultsPanel from '../../components/ResultsPanel';
const meta = {
  id: 'results-resultspanel',
  title: 'Page Layout/ResultsPanel',
  component: ResultsPanel,
  args: {
    title: 'Received submissions',
    description: 'Current filtered population',
    children: 'Place an XDS chart or data table here.',
  },
} satisfies Meta<typeof ResultsPanel>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Ready: Story = {};
export const Loading: Story = { args: { state: 'loading' } };
export const Empty: Story = { args: { state: 'empty' } };
export const Unavailable: Story = {
  args: { state: 'unavailable', message: 'No historical snapshots are available.' },
};
export const Error: Story = { args: { state: 'error', onRetry: fn() } };

// AIN-322 (AIN-297 Revision 2.1) states.
const correlationId = 'req_7f3a9c21e4b84d0a'; // illustrative AIN-334 correlationId

export const UnavailableWithBasis: Story = {
  name: 'Unavailable with basis (silent)',
  args: {
    state: 'unavailable',
    title: 'Earned premium',
    message: 'Unavailable — not measured yet.',
    basis: 'Earned premium appears once policies are issued on the platform.',
  },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.textContent).toContain('appears once policies are issued');
    await expect(canvasElement.querySelectorAll('[role="alert"], [role="status"]')).toHaveLength(0);
  },
};

export const ErrorDefaultCopy: Story = {
  name: 'Error (default copy, Try again)',
  args: { state: 'error', onRetry: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const alerts = canvas.getAllByRole('alert');
    await expect(alerts).toHaveLength(1);
    const [lead, detail] = Array.from(alerts[0].querySelectorAll('p'));
    await expect(lead.textContent).toBe("We couldn't load this panel.");
    await expect(Number(getComputedStyle(lead).fontWeight)).toBeGreaterThanOrEqual(600);
    await expect(detail.textContent).toBe(
      "The other panels aren't affected. Try again in a moment.",
    );
    // Design 11280 D1: 3 px error rule on the message block (redundant cue; the copy says it).
    await expect(getComputedStyle(alerts[0]).borderLeftWidth).toBe('3px');
    await userEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await expect(args.onRetry).toHaveBeenCalledTimes(1);
    await expect(canvas.queryByRole('button', { name: 'Retry' })).toBeNull();
  },
};

export const ErrorWithReference: Story = {
  name: 'Error with reference',
  args: { state: 'error', onRetry: fn(), reference: correlationId },
  play: async ({ canvasElement }) => {
    const alerts = within(canvasElement).getAllByRole('alert');
    await expect(alerts).toHaveLength(1);
    await expect(alerts[0].textContent).toContain(
      `If this keeps happening, contact support and give reference ${correlationId}.`,
    );
    await expect(alerts[0].textContent?.match(/reference/gi)).toHaveLength(1);
    await expect(canvasElement.textContent?.toLowerCase()).not.toContain('quote');
  },
};

// Design 11280 D2: the four AIN-297 rows. ResultsPanel styles a <dl> as a label/value grid.
const admin = (
  <dl>
    <dt>Request</dt>
    <dd>GET /v1/results/received-submissions</dd>
    <dt>Result</dt>
    <dd>503 from the results service</dd>
    <dt>Reference</dt>
    <dd>{correlationId}</dd>
    <dt>Time</dt>
    <dd>2026-11-28 14:32:07 EST (UTC−05:00)</dd>
  </dl>
);

export const ErrorWithAdminDetailsCollapsed: Story = {
  name: 'Error with admin details · collapsed',
  args: { state: 'error', onRetry: fn(), reference: correlationId, adminDetails: admin },
  play: async ({ canvasElement }) => {
    const details = canvasElement.querySelector('details') as HTMLDetailsElement;
    await expect(details.open).toBe(false);
    await expect(details.querySelector('summary')?.textContent).toBe(
      'Technical details (admins only)',
    );
    await expect(within(canvasElement).getAllByRole('alert')).toHaveLength(1);
  },
};

export const ErrorWithAdminDetailsExpanded: Story = {
  name: 'Error with admin details · expanded',
  args: { state: 'error', onRetry: fn(), reference: correlationId, adminDetails: admin },
  play: async ({ canvasElement }) => {
    const summary = within(canvasElement).getByText('Technical details (admins only)');
    // Native <summary> is in the tab order; keyboard Enter/Space activate it like a click.
    await expect(summary.tabIndex).toBeGreaterThanOrEqual(0);
    await userEvent.click(summary);
    const details = canvasElement.querySelector('details') as HTMLDetailsElement;
    await expect(details.open).toBe(true);
    await expect(details.textContent).toContain('503 from the results service');
    const dl = details.querySelector('dl') as HTMLElement;
    await expect(getComputedStyle(dl).display).toBe('grid');
    await expect(getComputedStyle(dl.querySelector('dd') as HTMLElement).marginLeft).toBe('0px');
    await expect(Array.from(dl.querySelectorAll('dt')).map((dt) => dt.textContent)).toEqual([
      'Request',
      'Result',
      'Reference',
      'Time',
    ]);
  },
};

export const HeadingLevel3: Story = {
  name: 'Heading level 3',
  args: { headingLevel: 3 },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('heading', { level: 3, name: 'Received submissions' }),
    ).toBeInTheDocument();
  },
};
