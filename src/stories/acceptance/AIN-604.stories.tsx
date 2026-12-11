/**
 * AIN-604 acceptance stories (Test Agent). The DOM id for a not-selectable row's reason must be a
 * single valid IDREF for any rowId (spaces, `#`, quotes, `%`, non-ASCII), never collide with
 * another row's id in the same table, and never collide with the same rowId in another table
 * on the page. Each disabled checkbox must read out its own reason.
 *
 * Run: npm run build-storybook && node scripts/run-stories.mjs --title "Acceptance/AIN-604"
 */
import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, expect } from '@storybook/test';
import DataTable, { type DataTableColumn } from '../../components/DataTable.js';
import { expectStoryViewport, storyViewport } from '../viewport.js';

type Line = { id: string; line: string; reason?: string };

// Every row is not selectable and has its own reason, so a wrong IDREF names the wrong reason.
const hostile: Line[] = [
  { id: 'a b', line: 'Property layer 1', reason: 'Reason for "a b": quote expired 30 Nov 2026' },
  { id: 'a_b', line: 'Property layer 2', reason: 'Reason for "a_b": line declined by lead' },
  { id: 'a%20b', line: 'Property layer 3', reason: 'Reason for "a%20b": capacity exhausted' },
  { id: 'x#1', line: 'Marine cargo', reason: 'Reason for "x#1": sanctions check pending' },
  { id: 'q"uote', line: 'Terrorism', reason: 'Reason for q"uote: missing TRIA form' },
  { id: "q'uote", line: 'Political violence', reason: "Reason for q'uote: country excluded" },
  { id: 'é ü', line: 'Cyber', reason: 'Reason for "é ü": subjectivity outstanding' },
  {
    id: '  lead\ttab\n',
    line: 'Casualty',
    reason: 'Reason for whitespace id: broker not appointed',
  },
];

const columns: DataTableColumn<Line>[] = [
  { key: 'line', header: 'Line', rowHeader: true, render: (r) => r.line },
];

function Table({ caption, data, prefix = '' }: { caption: string; data: Line[]; prefix?: string }) {
  return (
    <DataTable<Line>
      columns={columns}
      data={data}
      rowKey={(r) => r.id}
      caption={caption}
      rowSelection={{
        selectedIds: [],
        onChange: () => {},
        rowId: (r) => r.id,
        rowLabel: (r) => `${prefix}${r.line}`,
        legend: caption,
        isSelectable: (r) => ({ selectable: false, reason: `${prefix}${r.reason}` }),
      }}
    />
  );
}

const meta: Meta<typeof Table> = {
  title: 'Acceptance/AIN-604 DataTable IDREF-safe reason id',
  component: Table,
  parameters: storyViewport(1280),
};
export default meta;
type Story = StoryObj<typeof Table>;

/** The describedby value is exactly one token and resolves to the element carrying the reason. */
const expectSingleIdref = async (root: HTMLElement, box: HTMLElement, reason: string) => {
  const ref = box.getAttribute('aria-describedby') ?? '';
  await expect(ref).not.toBe('');
  await expect(/\s/.test(ref)).toBe(false);
  const target = root.ownerDocument.getElementById(ref);
  await expect(target).not.toBeNull();
  await expect(target?.textContent).toBe(reason);
};

const expectUniqueIds = async (root: HTMLElement) => {
  const ids = Array.from(root.ownerDocument.querySelectorAll('[id]')).map((el) => el.id);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  await expect(dupes).toEqual([]);
};

export const AC1AC2HostileRowIdsReadTheirOwnReason: Story = {
  name: 'AC1/AC2 · rowIds with spaces, #, quotes, % and non-ASCII each read their own reason · 1280 px',
  args: { caption: 'Lines to bind on quote v3', data: hostile },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    for (const row of hostile) {
      const box = c.getByRole('checkbox', { name: `Select ${row.line}` });
      await expect(box).toBeDisabled();
      await expect(box).toHaveAccessibleDescription(row.reason as string);
      await expectSingleIdref(canvasElement, box, row.reason as string);
    }
    const reasonIds = Array.from(canvasElement.querySelectorAll('[data-xds-select-reason]')).map(
      (el) => el.id,
    );
    await expect(reasonIds).toHaveLength(hostile.length);
    await expect(new Set(reasonIds).size).toBe(hostile.length);
    for (const id of reasonIds) await expect(/^[A-Za-z0-9_:«»-]+$/u.test(id)).toBe(true);
    await expectUniqueIds(canvasElement);
  },
};

export const AC2SpaceInRowId: Story = {
  name: 'AC2 · a rowId with a space reads out the reason · 1280 px',
  args: {
    caption: 'Lines to bind on quote v4',
    data: [
      {
        id: 'L 4/x',
        line: 'Political violence',
        reason: 'Quote expired 30 Nov 2026; request a re-quote',
      },
    ],
  },
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const box = within(canvasElement).getByRole('checkbox', { name: 'Select Political violence' });
    await expect(box).toHaveAccessibleDescription('Quote expired 30 Nov 2026; request a re-quote');
    await expectSingleIdref(canvasElement, box, 'Quote expired 30 Nov 2026; request a re-quote');
  },
};

export const AC1TwoTablesSameRowIds: Story = {
  name: 'AC1 · two tables with the same rowIds on one page do not share reason ids · 1280 px',
  args: { caption: 'unused', data: [] },
  render: () => (
    <>
      <Table caption="Quote v3 lines" data={hostile.slice(0, 3)} prefix="v3 " />
      <Table caption="Quote v4 lines" data={hostile.slice(0, 3)} prefix="v4 " />
    </>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    for (const prefix of ['v3 ', 'v4 ']) {
      for (const row of hostile.slice(0, 3)) {
        const box = c.getByRole('checkbox', { name: `Select ${prefix}${row.line}` });
        await expect(box).toHaveAccessibleDescription(`${prefix}${row.reason}`);
        await expectSingleIdref(canvasElement, box, `${prefix}${row.reason}`);
      }
    }
    await expectUniqueIds(canvasElement);
  },
};
