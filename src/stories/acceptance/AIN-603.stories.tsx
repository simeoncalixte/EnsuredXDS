/**
 * AIN-603 acceptance stories (Test Agent). DataTable rowSelection must render and emit eligible
 * ids only, even when the consumer's `selectedIds` still holds a stale id for a row that is no
 * longer selectable (a line that expired after it was picked) or for a row that has gone.
 *
 * Each story's harness is a consumer that keeps re-sending the stale ids on every render (as a
 * page would if it rebuilt `selectedIds` from a server copy), so every single interaction is
 * checked from the stale state, not only the first one. Every `onChange` call is logged.
 *
 * Run: npm run build-storybook && node scripts/run-stories.mjs --title "Acceptance/AIN-603"
 */
import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect } from '@storybook/test';
import DataTable, { type DataTableColumn } from '../../components/DataTable.js';
import { expectStoryViewport, storyViewport } from '../viewport.js';

type Line = { id: string; line: string; limit: string; premium: string; status: string };

const lines: Line[] = [
  {
    id: 'L1',
    line: 'Property',
    limit: 'USD 25,000,000',
    premium: 'USD 187,500.00',
    status: 'Quoted',
  },
  {
    id: 'L2',
    line: 'Marine cargo',
    limit: 'EUR 8,000,000',
    premium: 'EUR 96,000.00',
    status: 'Quoted',
  },
  {
    id: 'L3',
    line: 'Terrorism',
    limit: 'USD 5,000,000',
    premium: 'USD 31,250.00',
    status: 'Quoted',
  },
  {
    id: 'L4',
    line: 'Political violence',
    limit: 'USD 10,000,000',
    premium: 'USD 58,000.00',
    status: 'Expired',
  },
];
const EXPIRED_REASON = 'Quote expired 30 Nov 2026; request a re-quote';
const ELIGIBLE = ['L1', 'L2', 'L3'];

const columns: DataTableColumn<Line>[] = [
  { key: 'line', header: 'Line', rowHeader: true, render: (r) => r.line },
  { key: 'limit', header: 'Limit', align: 'right', render: (r) => r.limit },
  { key: 'premium', header: 'Premium', align: 'right', render: (r) => r.premium },
  { key: 'status', header: 'Status', render: (r) => r.status },
];

/**
 * @param stale ids the consumer keeps putting back into `selectedIds` on every render:
 *   'L4' is a line that expired after it was picked, 'GONE' is a line no longer on the quote.
 * @param initial the eligible ids selected when the story opens.
 */
function StaleHarness({ stale, initial }: { stale: string[]; initial: string[] }) {
  const [ids, setIds] = useState<string[]>(initial);
  const [calls, setCalls] = useState<string[][]>([]);
  return (
    <>
      <DataTable<Line>
        columns={columns}
        data={lines}
        rowKey={(r) => r.id}
        caption="Lines on quote v2"
        rowSelection={{
          selectedIds: [...stale, ...ids],
          onChange: (next) => {
            setCalls((prev) => [...prev, [...next]]);
            setIds(next.filter((x) => !stale.includes(x)));
          },
          rowId: (r) => r.id,
          rowLabel: (r) => r.line,
          legend: 'Lines to bind on quote v2',
          selectAllLabel: 'Select all 3 eligible lines',
          isSelectable: (r) =>
            r.status === 'Expired' ? { selectable: false, reason: EXPIRED_REASON } : true,
        }}
      />
      <ol data-testid="onchange-calls">
        {calls.map((call, i) => (
          <li key={i} data-call={call.join('|')}>
            {call.join('|') || '(empty)'}
          </li>
        ))}
      </ol>
    </>
  );
}

const meta: Meta<typeof StaleHarness> = {
  title: 'Acceptance/AIN-603 DataTable stale ineligible selection',
  component: StaleHarness,
  parameters: storyViewport(1280),
};
export default meta;
type Story = StoryObj<typeof StaleHarness>;

const calls = (root: HTMLElement): string[][] =>
  Array.from(root.querySelectorAll('[data-testid="onchange-calls"] li')).map((li) => {
    const raw = li.getAttribute('data-call') ?? '';
    return raw === '' ? [] : raw.split('|');
  });

/** Every emitted id must belong to a row that is currently selectable. */
const expectOnlyEligible = async (root: HTMLElement) => {
  for (const call of calls(root)) {
    for (const id of call) await expect(ELIGIBLE).toContain(id);
  }
};

const rowOf = (root: HTMLElement, line: string): HTMLElement => {
  const cell = within(root).getByRole('rowheader', { name: line });
  const row = cell.closest('tr') ?? cell.closest('[role="row"]');
  if (!row) throw new Error(`No row element around "${line}"`);
  return row as HTMLElement;
};

export const AC1StaleExpiredIdRendersUnselected: Story = {
  name: 'AC1 · stale expired id renders unselected, disabled, with its reason · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: ['L1'] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    const expiredRow = rowOf(canvasElement, 'Political violence');
    // The row must not be marked selected although its id is in selectedIds.
    await expect(expiredRow.hasAttribute('data-xds-selected')).toBe(false);
    const expired = c.getByRole('checkbox', { name: 'Select Political violence' });
    await expect(expired).not.toBeChecked();
    await expect(expired).toBeDisabled();
    await expect(expired).toHaveAccessibleDescription(EXPIRED_REASON);
    await expect(c.getByText(EXPIRED_REASON)).toBeVisible();
    // Only the eligible picked line is marked selected.
    await expect(rowOf(canvasElement, 'Property').hasAttribute('data-xds-selected')).toBe(true);
    await expect(canvasElement.querySelectorAll('[data-xds-selected]')).toHaveLength(1);
    // Nothing is emitted just by rendering (Architect decision on the BA AC5 question).
    await expect(calls(canvasElement)).toHaveLength(0);
  },
};

export const AC2RowToggleOnEmitsEligibleOnly: Story = {
  name: 'AC2 · ticking a row from a stale selection emits eligible ids only · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: ['L1'] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('checkbox', { name: 'Select Marine cargo' }));
    await expect(calls(canvasElement)).toEqual([['L1', 'L2']]);
    await expectOnlyEligible(canvasElement);
  },
};

export const AC2RowToggleOffEmitsEligibleOnly: Story = {
  name: 'AC2 · unticking the last eligible row emits an empty selection, not the stale ids · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: ['L1'] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('checkbox', { name: 'Select Property' }));
    await expect(calls(canvasElement)).toEqual([[]]);
  },
};

export const AC2SelectAllEmitsEligibleOnly: Story = {
  name: 'AC2 · select-all from a stale selection emits the eligible ids only · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: ['L1'] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('checkbox', { name: 'Select all 3 eligible lines' }));
    const [first] = calls(canvasElement);
    await expect(calls(canvasElement)).toHaveLength(1);
    await expect([...first].sort()).toEqual(ELIGIBLE);
    await expectOnlyEligible(canvasElement);
  },
};

export const AC2ClearAllEmitsEmpty: Story = {
  name: 'AC2 · clearing select-all with a stale id present emits an empty selection · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: ['L1', 'L2', 'L3'] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    const all = c.getByRole('checkbox', { name: 'Select all 3 eligible lines' });
    await expect(all).toBeChecked();
    await userEvent.click(all);
    await expect(calls(canvasElement)).toEqual([[]]);
  },
};

export const AC2SequenceNeverEmitsStale: Story = {
  name: 'AC2 · a run of toggles and select-all never emits a stale id · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: [] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('checkbox', { name: 'Select Terrorism' }));
    await userEvent.click(c.getByRole('checkbox', { name: 'Select all 3 eligible lines' }));
    await userEvent.click(c.getByRole('checkbox', { name: 'Select Property' }));
    await userEvent.click(c.getByRole('checkbox', { name: 'Select all 3 eligible lines' }));
    await userEvent.click(c.getByRole('checkbox', { name: 'Select all 3 eligible lines' }));
    await expect(calls(canvasElement)).toHaveLength(5);
    await expectOnlyEligible(canvasElement);
    await expect(calls(canvasElement)[4]).toEqual([]);
  },
};

export const AC3CountAndIndeterminateIgnoreStale: Story = {
  name: 'AC3 · count and select-all state count eligible selected ids only · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: ['L1'] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await expect(c.getByText('1 of 3 selected')).toBeInTheDocument();
    const all = c.getByRole('checkbox', {
      name: 'Select all 3 eligible lines',
    }) as HTMLInputElement;
    await expect(all.checked).toBe(false);
    await expect(all.indeterminate).toBe(true);
  },
};

export const AC3OnlyStaleIdsCountAsNone: Story = {
  name: 'AC3 · only stale ids selected reads 0 of 3, select-all neither checked nor mixed · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: [] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await expect(c.getByText('0 of 3 selected')).toBeInTheDocument();
    const all = c.getByRole('checkbox', {
      name: 'Select all 3 eligible lines',
    }) as HTMLInputElement;
    await expect(all.checked).toBe(false);
    await expect(all.indeterminate).toBe(false);
    await expect(canvasElement.querySelectorAll('[data-xds-selected]')).toHaveLength(0);
  },
};

export const AC3AllEligiblePlusStaleIsChecked: Story = {
  name: 'AC3 · all eligible plus a stale id reads 3 of 3 and select-all is checked · 1280 px',
  args: { stale: ['L4', 'GONE'], initial: ['L1', 'L2', 'L3'] },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await expect(c.getByText('3 of 3 selected')).toBeInTheDocument();
    const all = c.getByRole('checkbox', {
      name: 'Select all 3 eligible lines',
    }) as HTMLInputElement;
    await expect(all.checked).toBe(true);
    await expect(all.indeterminate).toBe(false);
    await expect(canvasElement.querySelectorAll('[data-xds-selected]')).toHaveLength(3);
  },
};
