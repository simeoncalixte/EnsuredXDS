import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import EditableTable from '../../components/EditableTable.js';
import type {
  EditableTableCellError,
  EditableTableColumn,
  EditableTableCommitValue,
  EditableTableProps,
  EditableTableRow,
} from '../../components/EditableTable.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';
import { spacing, typography } from '../../tokens.js';
import { expectStoryViewport, storyViewport, storyViewports } from '../viewport.js';

/**
 * xds.editable-table (AIN-256 part 5; docs design/AIN-256 decisions 9, 10, 13–15 and the
 * editable-table-1440 / -states-1440 frames; Design Review 11120 should-fix 2 and 3;
 * PM 11324 additive totals; PM 10944 #4 exact money). One buildings fixture across
 * stories: USD totals 30,250,000.00 / 9,780,500.50 / 6,700,000.00, JPY separately.
 */
const meta: Meta<typeof EditableTable> = {
  id: 'xds-editable-table',
  title: 'Form Elements/EditableTable',
  component: EditableTable,
  parameters: { viewport: { viewports: storyViewports } },
};

export default meta;
type Story = StoryObj<typeof EditableTable>;

function ThemeFrame({
  theme,
  maxWidth = 1200,
  children,
}: React.PropsWithChildren<{ theme: XdsThemeName; maxWidth?: number }>) {
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(xdsThemes[theme]) as React.CSSProperties),
        background: colors.background,
        color: colors.text.primary,
        fontFamily: typography.fontFamily,
        padding: spacing.lg,
        boxSizing: 'border-box',
        maxWidth,
      }}
    >
      {children}
    </div>
  );
}

const themed = (theme: XdsThemeName, maxWidth?: number) => [
  (StoryFn: React.ComponentType) => (
    <ThemeFrame theme={theme} maxWidth={maxWidth}>
      <StoryFn />
    </ThemeFrame>
  ),
];

/* ------------------------------------------------------------------ fixture */

const occupancy = [
  { value: 'warehouse', label: 'Warehouse' },
  { value: 'cold', label: 'Cold storage' },
  { value: 'office', label: 'Office' },
  { value: 'dc', label: 'Data centre' },
];

const buildingColumns: EditableTableColumn[] = [
  { key: 'building', label: 'Building', type: 'text', required: true, width: 150 },
  { key: 'occupancy', label: 'Occupancy', type: 'select', options: occupancy, width: 140 },
  { key: 'yearBuilt', label: 'Year built', type: 'integer', width: 96 },
  { key: 'sprinklered', label: 'Sprinklered', type: 'boolean', width: 96 },
  {
    key: 'buildingValue',
    label: 'Building value',
    type: 'currency',
    required: true,
    additive: true,
    width: 190,
  },
  { key: 'contentsValue', label: 'Contents value', type: 'currency', additive: true, width: 170 },
  {
    key: 'bi',
    label: 'Business interruption',
    unit: '12 months',
    type: 'currency',
    additive: true,
    width: 170,
  },
];

const buildings = (): EditableTableRow[] => [
  {
    rowId: 'b-01',
    rowNumber: 1,
    label: 'Warehouse A',
    currency: 'USD',
    holdsData: true,
    removeSummary: '7 values (Building value USD 18,400,000.00)',
    cells: {
      building: 'Warehouse A',
      occupancy: 'warehouse',
      yearBuilt: '1998',
      sprinklered: true,
      buildingValue: '18400000.00',
      contentsValue: '6150000.00',
      bi: '4800000.00',
    },
  },
  {
    rowId: 'b-02',
    rowNumber: 2,
    label: 'Cold store',
    currency: 'USD',
    holdsData: true,
    removeSummary: '7 values (Building value USD 9,700,000.00)',
    cells: {
      building: 'Cold store',
      occupancy: 'cold',
      yearBuilt: '2011',
      sprinklered: true,
      buildingValue: '9700000.00',
      contentsValue: '3220500.50',
      bi: '1900000.00',
    },
  },
  {
    rowId: 'b-03',
    rowNumber: 3,
    label: 'Office annex',
    currency: 'USD',
    holdsData: true,
    cells: {
      building: 'Office annex',
      occupancy: 'office',
      yearBuilt: '2031',
      sprinklered: false,
      buildingValue: '2150000.00',
      contentsValue: '410000.00',
      bi: null,
    },
  },
  {
    rowId: 'b-04',
    rowNumber: 4,
    label: 'Tokyo DC',
    currency: 'JPY',
    holdsData: true,
    cells: {
      building: 'Tokyo DC',
      occupancy: 'dc',
      yearBuilt: '2016',
      sprinklered: true,
      buildingValue: '1240000000',
      contentsValue: '310000000',
      bi: '95500000',
    },
  },
];

const yearErrors = (rows: EditableTableRow[]): EditableTableCellError[] =>
  rows
    .filter((r) => typeof r.cells.yearBuilt === 'string' && Number(r.cells.yearBuilt) > 2026)
    .map((r) => ({
      rowId: r.rowId,
      key: 'yearBuilt',
      message: `${r.cells.yearBuilt as string} is in the future. Enter the year construction finished, 2026 or earlier.`,
    }));

type HarnessProps = Partial<EditableTableProps> & {
  initialRows?: EditableTableRow[];
  onCommitSpy?: (rowId: string, key: string, value: EditableTableCommitValue) => void;
};

function Harness({ initialRows = buildings(), onCommitSpy, ...props }: HarnessProps) {
  const [rows, setRows] = useState<EditableTableRow[]>(initialRows);
  const [removed, setRemoved] = useState<Record<string, { row: EditableTableRow; at: number }>>({});
  const [nextSeq, setNextSeq] = useState(initialRows.length + 1);
  const [log, setLog] = useState<string[]>([]);
  return (
    <>
      <EditableTable
        id="buildings"
        title="Buildings schedule"
        description="One row per building at this location. Amounts keep their currency exactly."
        columns={buildingColumns}
        rows={rows}
        cellErrors={yearErrors(rows)}
        maxItems={1000}
        toastPosition="inline"
        emptyText="No buildings yet. Add one row per building. Building and Building value are required; amounts keep their currency exactly."
        onCellCommit={(rowId, key, value) => {
          onCommitSpy?.(rowId, key, value);
          setLog((l) => [...l, `${rowId}.${key} = ${JSON.stringify(value)}`]);
          setRows((list) =>
            list.map((r) =>
              r.rowId === rowId
                ? {
                    ...r,
                    holdsData: true,
                    label: key === 'building' && typeof value === 'string' ? value : r.label,
                    cells: { ...r.cells, [key]: value },
                  }
                : r,
            ),
          );
          return null;
        }}
        onAddRow={() => {
          setRows((list) => [
            ...list,
            {
              rowId: `b-new-${nextSeq}`,
              rowNumber: nextSeq,
              currency: 'USD',
              holdsData: false,
              cells: {},
            },
          ]);
          setNextSeq((n) => n + 1);
        }}
        onRemoveRow={(rowId) => {
          setRows((list) => {
            const at = list.findIndex((r) => r.rowId === rowId);
            if (at !== -1) setRemoved((m) => ({ ...m, [rowId]: { row: list[at], at } }));
            return list.filter((r) => r.rowId !== rowId);
          });
          setLog((l) => [...l, `removed ${rowId}`]);
        }}
        onUndoRemove={(rowId) => {
          const entry = removed[rowId];
          if (!entry) return;
          setRows((list) => [...list.slice(0, entry.at), entry.row, ...list.slice(entry.at)]);
        }}
        onMoveRow={(rowId, toIndex) =>
          setRows((list) => {
            const from = list.findIndex((r) => r.rowId === rowId);
            const next = [...list];
            const [row] = next.splice(from, 1);
            next.splice(toIndex, 0, row);
            return next;
          })
        }
        {...props}
      />
      <output data-testid="commit-log" hidden>
        {log.join('\n')}
      </output>
    </>
  );
}

const commitLog = (el: HTMLElement) =>
  (el.querySelector('[data-testid="commit-log"]')?.textContent ?? '').split('\n');

const footerText = (el: HTMLElement) =>
  [...el.querySelectorAll('tfoot tr')].map((tr) => tr.textContent?.replace(/\s+/g, ' ').trim());

/* ------------------------------------------------------------------ stories */

export const Default: Story = {
  name: 'Default (buildings schedule, keyboard grid, dark)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const grid = canvas.getByRole('grid', { name: 'Buildings schedule' });
    // One tab stop: exactly one cell (or trigger) in the grid is tabbable.
    const tabbable = grid.querySelectorAll('[tabindex="0"]');
    await expect(tabbable).toHaveLength(1);
    // Should-fix 2: no schema-speak in the column heads.
    await expect(grid.textContent).not.toMatch(/\b(text|integer|boolean|select) ·|type table/);
    await expect(
      canvas.getByRole('columnheader', { name: /Business interruption.*12 months/ }),
    ).toBeVisible();
    // G3 (Design Review 11655): integer columns read right-aligned in tabular figures.
    const yearHead = canvas.getByRole('columnheader', { name: 'Year built' });
    await expect(getComputedStyle(yearHead).textAlign).toBe('right');
    const year = canvas.getByRole('gridcell', { name: 'Year built, row 1, Warehouse A: 1998' });
    await expect(getComputedStyle(year).textAlign).toBe('right');
    await expect(getComputedStyle(year).fontVariantNumeric).toContain('tabular-nums');
    const first = canvas.getByRole('gridcell', {
      name: 'Building, row 1, Warehouse A: Warehouse A',
    });
    await userEvent.click(first);
    await expect(document.activeElement).toBe(first);
    await userEvent.keyboard('{ArrowRight}{ArrowDown}');
    await expect(document.activeElement).toBe(
      canvas.getByRole('gridcell', { name: 'Occupancy, row 2, Cold store: Cold storage' }),
    );
    await userEvent.keyboard('{End}');
    await expect(document.activeElement).toBe(
      canvas.getByRole('button', { name: 'Actions for row 2' }),
    );
    await userEvent.keyboard('{Home}');
    await expect(document.activeElement).toBe(
      canvas.getByRole('gridcell', { name: 'Building, row 2, Cold store: Cold store' }),
    );
  },
};

export const Light: Story = {
  name: 'Default (light)',
  decorators: themed('light'),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    await expect(within(canvasElement).getByRole('grid')).toBeVisible();
  },
};

/** Is `el` fully inside `frame` horizontally (not clipped by the scroll frame)? */
const inFrame = (el: Element, frame: Element) => {
  const a = el.getBoundingClientRect();
  const f = frame.getBoundingClientRect();
  return a.left >= f.left - 0.5 && a.right <= f.right + 0.5;
};

export const OverflowColumns: Story = {
  name: 'Overflow: columns wider than the frame (scroll shadows, sticky row menu)',
  // Design 11525 G1 / Design Review 11604: a 900 px container makes the columns overflow.
  decorators: themed('dark', 900),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const grid = canvas.getByRole('grid', { name: 'Buildings schedule' });
    const frame = grid.parentElement as HTMLElement;
    await expect(frame.scrollWidth).toBeGreaterThan(frame.clientWidth);
    // The clipped right edge is announced visually by a shadow on the sticky menu column.
    await waitFor(() => expect(grid).toHaveAttribute('data-overflow-end'));
    await expect(grid).not.toHaveAttribute('data-overflow-start');
    const menuCell = document.getElementById(
      canvas.getByRole('button', { name: 'Actions for row 1' }).closest('td')?.id ?? '',
    ) as HTMLElement;
    await expect(getComputedStyle(menuCell).boxShadow).not.toBe('none');
    // Every row's actions stay reachable without scrolling.
    for (const n of [1, 2, 3, 4]) {
      await expect(
        inFrame(canvas.getByRole('button', { name: `Actions for row ${n}` }), frame),
      ).toBe(true);
    }
    // Scrolled to the end: the left edge now casts the shadow, and the last money column
    // (including both totals) reads in full beside the sticky menu column.
    frame.scrollLeft = frame.scrollWidth;
    await waitFor(() => expect(grid).toHaveAttribute('data-overflow-start'));
    await waitFor(() => expect(grid).not.toHaveAttribute('data-overflow-end'));
    // Design Review 11467 SF3: the row-error text stays in view when scrolled sideways.
    const errorText = canvas.getByText(/Row 3 · Year built: 2031 is in the future/);
    await expect(inFrame(errorText, frame)).toBe(true);
    const first = grid.querySelector('tbody [data-sticky="first"]') as HTMLElement;
    await expect(getComputedStyle(first).boxShadow).not.toBe('none');
    const lastMoney = canvas.getByText('4,800,000.00').closest('td') as HTMLElement;
    await expect(lastMoney.getBoundingClientRect().right).toBeLessThanOrEqual(
      menuCell.getBoundingClientRect().left + 0.5,
    );
    await expect(footerText(canvasElement)[0]).toMatch(/USD\s*6,700,000\.00/);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(1280);
  },
};

export const MixedCurrencyTotals: Story = {
  name: 'Totals per currency (USD and JPY, never summed across)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const rows = footerText(canvasElement);
    await expect(rows).toHaveLength(2);
    await expect(rows[0]).toContain('Total · USD · 3 rows');
    await expect(rows[0]).toContain('USD30,250,000.00');
    await expect(rows[0]).toContain('USD9,780,500.50');
    await expect(rows[0]).toContain('USD6,700,000.00');
    await expect(rows[1]).toContain('Total · JPY · 1 row');
    await expect(rows[1]).toContain('JPY1,240,000,000');
    await expect(canvasElement.textContent).not.toMatch(/1,270,250,000|1,249,700,000/);
    // JPY has 0 minor units: no ".00" in the JPY cells.
    const jpy = within(canvasElement).getByRole('gridcell', {
      name: 'Building value, row 4, Tokyo DC: JPY 1,240,000,000',
    });
    await expect(jpy).toBeVisible();
  },
};

export const DecimalRefused: Story = {
  name: 'Too many decimals is refused, not rounded (USD .505)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const cell = canvas.getByRole('gridcell', {
      name: 'Contents value, row 2, Cold store: USD 3,220,500.50',
    });
    await userEvent.click(cell);
    await userEvent.keyboard('{Enter}');
    const editor = await canvas.findByRole('textbox', {
      name: 'Contents value, row 2, Cold store',
    });
    await waitFor(() => expect(document.activeElement).toBe(editor));
    await userEvent.clear(editor);
    await userEvent.type(editor, '3220500.505');
    await expect(editor).toHaveValue('3220500.50');
    const line = await canvas.findByText(
      /USD has 2 decimal places\. Enter 3,220,500\.50 or 3,220,500\.51\. We never round for you\./,
    );
    await expect(line).toBeVisible();
    await expect(editor).toHaveAccessibleDescription(/We never round for you/);
    // G4 (Design Review 11655): the hint names the saved value Esc puts back.
    await expect(
      canvas.getByText('Enter saves · Esc restores 3,220,500.50 · Tab next cell'),
    ).toBeVisible();
    await expect(editor).toHaveAccessibleDescription(/Esc restores 3,220,500\.50/);
    // Esc restores the saved value and nothing is committed.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.activeElement).toBe(cell));
    await expect(commitLog(canvasElement).filter(Boolean)).toHaveLength(0);
    await expect(footerText(canvasElement)[0]).toContain('USD9,780,500.50');
  },
};

export const YenLockFollowingDigits: Story = {
  name: 'JPY: a refused "." also refuses the digits after it',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('gridcell', { name: 'Contents value, row 4, Tokyo DC: JPY 310,000,000' }),
    );
    await userEvent.keyboard('{Enter}');
    const editor = await canvas.findByRole('textbox', { name: 'Contents value, row 4, Tokyo DC' });
    await userEvent.clear(editor);
    await userEvent.type(editor, '480000.5');
    await expect(editor).toHaveValue('480000');
    await expect(
      await canvas.findByText(/JPY has 0 decimal places\. Enter 480,000 or 480,001\./),
    ).toBeVisible();
    await expect(canvas.getByText(/Digits typed after it were not added either/)).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(commitLog(canvasElement)).toContain(
        'b-04.contentsValue = {"amount":"480000","currency":"JPY"}',
      ),
    );
  },
};

export const CellError: Story = {
  name: 'Committed cell error (outline, "!", row-error line)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const cell = canvas.getByRole('gridcell', { name: 'Year built, row 3, Office annex: 2031' });
    await expect(cell).toHaveAttribute('aria-invalid', 'true');
    const describedBy = cell.getAttribute('aria-describedby') ?? '';
    const line = document.getElementById(describedBy);
    await expect(line).not.toBeNull();
    await expect(line?.textContent).toContain(
      'Row 3 · Year built: 2031 is in the future. Enter the year construction finished, 2026 or earlier.',
    );
    await expect(cell.textContent).toContain('!');
    await expect(
      canvas.getByText(/1 saved cell needs attention: row 3, Year built\./),
    ).toBeVisible();
    // Fix it from the keyboard: typing a digit starts editing with that digit.
    await userEvent.click(cell);
    await userEvent.keyboard('2021{Enter}');
    await waitFor(() =>
      expect(
        canvas.getByRole('gridcell', { name: 'Year built, row 3, Office annex: 2021' }),
      ).not.toHaveAttribute('aria-invalid'),
    );
    await expect(canvas.queryByText(/saved cell needs attention/)).toBeNull();
  },
};

export const AddRowKeyboard: Story = {
  name: 'Add row with Ctrl/⌘ + Enter (focus moves to the new row)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('gridcell', { name: 'Building, row 1, Warehouse A: Warehouse A' }),
    );
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    const added = await canvas.findByRole('gridcell', { name: 'Building, row 5: empty' });
    await waitFor(() => expect(document.activeElement).toBe(added));
    await expect(canvas.getByText('5 of up to 1,000 rows')).toBeVisible();
    await userEvent.keyboard('Annex B{Tab}');
    await waitFor(() => expect(commitLog(canvasElement)).toContain('b-new-5.building = "Annex B"'));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        canvas.getByRole('gridcell', { name: 'Occupancy, row 5, Annex B: empty' }),
      ),
    );
  },
};

export const RemoveRow: Story = {
  name: 'Remove a row with data (confirm; kept as detached) and an empty row (Undo)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      initialRows={[
        ...buildings(),
        { rowId: 'b-05', rowNumber: 5, currency: 'USD', holdsData: false, cells: {} },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Actions for row 2' });
    await userEvent.click(trigger);
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Remove row 2…' }));
    const dialog = await canvas.findByRole('alertdialog', { name: 'Remove row 2 · Cold store?' });
    await expect(dialog).toHaveAccessibleDescription(
      /Its 7 values \(Building value USD 9,700,000\.00\) leave this draft\. They're kept with the next version as detached values, not deleted/,
    );
    const keep = within(dialog).getByRole('button', { name: 'Keep row' });
    await waitFor(() => expect(document.activeElement).toBe(keep));
    const remove = within(dialog).getByRole('button', { name: 'Remove row 2' });
    await expect(getComputedStyle(remove).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    await userEvent.click(keep);
    await waitFor(() => expect(canvas.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));

    await userEvent.click(trigger);
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Remove row 2…' }));
    await userEvent.click(
      within(await canvas.findByRole('alertdialog')).getByRole('button', { name: 'Remove row 2' }),
    );
    await waitFor(() => expect(commitLog(canvasElement)).toContain('removed b-02'));
    // Row numbers are stable: row 3 keeps its number after row 2 goes.
    await expect(
      canvas.getByRole('gridcell', { name: 'Year built, row 3, Office annex: 2031' }),
    ).toBeVisible();
    await expect(footerText(canvasElement)[0]).toContain('Total · USD · 2 rows');

    // An empty row goes at once, with Undo.
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for row 5' }));
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Remove row 5' }));
    await expect(canvas.queryByRole('alertdialog')).toBeNull();
    await expect(await canvas.findByText('Row 5 removed.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
    await expect(
      await canvas.findByRole('gridcell', { name: 'Building, row 5: empty' }),
    ).toBeVisible();
  },
};

export const ReadOnly: Story = {
  name: 'Read-only (plain table, reason, totals stay)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      readOnly
      readOnlyReason="Read-only: v3 was submitted on 24 Nov 2026. Start a new draft to change it."
      initialRows={buildings().map((r) =>
        r.rowId === 'b-03' ? { ...r, cells: { ...r.cells, yearBuilt: '2021' } } : r,
      )}
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('grid')).toBeNull();
    const table = canvas.getByRole('table', { name: 'Buildings schedule' });
    await expect(table.querySelectorAll('[tabindex]')).toHaveLength(0);
    await expect(canvas.queryByRole('button', { name: /Actions for/ })).toBeNull();
    await expect(canvas.queryByRole('button', { name: /Add/ })).toBeNull();
    await expect(canvas.getByText(/v3 was submitted on 24 Nov 2026/)).toBeVisible();
    await expect(canvas.getByText('4 rows · read-only')).toBeVisible();
    await expect(footerText(canvasElement)).toHaveLength(2);
  },
};

/** AIN-523 AC4: the read-only scroll region is Tab-reachable; light-theme capture of its shared focus ring. */
export const ReadOnlyScrollRegionLight: Story = {
  name: 'Read-only overflow (light): scroll region takes keyboard focus',
  decorators: themed('light', 900),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      readOnly
      readOnlyReason="Read-only: v3 was submitted on 24 Nov 2026. Start a new draft to change it."
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const region = canvas.getByRole('region', { name: /Buildings schedule, scrollable table/ });
    await waitFor(() => expect(region).toHaveAttribute('data-xds-scroll-region', 'overflowing'));
    await expect(region).toHaveAttribute('tabindex', '0');
  },
};

export const Empty: Story = {
  name: 'Empty (first use)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness initialRows={[]} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/No buildings yet\. Add one row per building\./)).toBeVisible();
    await expect(canvas.getByText('0 of up to 1,000 rows')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Add first row' }));
    const first = await canvas.findByRole('gridcell', { name: 'Building, row 1: empty' });
    await waitFor(() => expect(document.activeElement).toBe(first));
  },
};

export const Loading: Story = {
  name: 'Loading (headers first, rows busy, no stale values)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness loading />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const table = within(canvasElement).getByRole('table');
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.textContent).toContain('Building value');
    await expect(table.textContent).not.toContain('Warehouse A');
  },
};

/* PM 11324: additive vs non-additive columns, and a mixed-currency column. */

const perilColumns: EditableTableColumn[] = [
  { key: 'peril', label: 'Peril', type: 'text', required: true, width: 140 },
  { key: 'sumInsured', label: 'Sum insured', type: 'currency', width: 200 },
  { key: 'premium', label: 'Premium', type: 'currency', additive: true, width: 180 },
];

const perils = (): EditableTableRow[] => [
  {
    rowId: 'p-1',
    rowNumber: 1,
    label: 'Windstorm',
    currency: 'GBP',
    holdsData: true,
    cells: { peril: 'Windstorm', sumInsured: '42000000.00', premium: '18400.00' },
  },
  {
    rowId: 'p-2',
    rowNumber: 2,
    label: 'Flood',
    currency: 'GBP',
    holdsData: true,
    cells: { peril: 'Flood', sumInsured: '42000000.00', premium: '22150.50' },
  },
  {
    rowId: 'p-3',
    rowNumber: 3,
    label: 'Earthquake',
    currency: 'GBP',
    holdsData: true,
    cells: { peril: 'Earthquake', sumInsured: '42000000.00', premium: '3200.25' },
  },
];

export const AdditivePremiumNonAdditivePeril: Story = {
  name: 'Additive premium totals; per-peril sums insured get no total',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      initialRows={perils()}
      columns={perilColumns}
      title="Perils at Site 1"
      description="One row per peril for this site. Sums insured are per peril, so they aren't added up."
      emptyText="No perils yet."
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const rows = footerText(canvasElement);
    await expect(rows).toHaveLength(1);
    await expect(rows[0]).toContain('Total · GBP · 3 rows');
    await expect(rows[0]).toContain('GBP43,750.75');
    // The non-additive column never gets a footer figure (not GBP 126,000,000.00).
    await expect(rows[0]).not.toContain('126,000,000');
    await expect(rows[0]).not.toContain('42,000,000');
  },
};

const mixedColumns: EditableTableColumn[] = [
  { key: 'layer', label: 'Layer', type: 'text', required: true, width: 160 },
  { key: 'premium', label: 'Premium', type: 'currency', additive: true, width: 240 },
];

const mixedRows = (): EditableTableRow[] => [
  {
    rowId: 'm-1',
    rowNumber: 1,
    label: 'Primary',
    holdsData: true,
    cells: { layer: 'Primary', premium: { amount: '120000.00', currency: 'GBP' } },
  },
  {
    rowId: 'm-2',
    rowNumber: 2,
    label: 'First excess',
    holdsData: true,
    cells: { layer: 'First excess', premium: { amount: '45500.10', currency: 'USD' } },
  },
  {
    rowId: 'm-3',
    rowNumber: 3,
    label: 'Second excess',
    holdsData: true,
    cells: { layer: 'Second excess', premium: { amount: '30000.05', currency: 'GBP' } },
  },
];

export const MixedCurrencyColumnCellSource: Story = {
  name: 'Mixed-currency column (currency per cell): one subtotal per ISO code',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      initialRows={mixedRows()}
      columns={mixedColumns}
      currencySource="cell"
      currencyOptions={['GBP', 'USD', 'EUR', 'JPY']}
      title="Layer premiums"
      description="Each layer is placed in its own currency."
      emptyText="No layers yet."
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const rows = footerText(canvasElement);
    await expect(rows).toHaveLength(2);
    await expect(rows[0]).toContain('Total · GBP · 2 rows');
    await expect(rows[0]).toContain('GBP150,000.05');
    await expect(rows[1]).toContain('Total · USD · 1 row');
    await expect(rows[1]).toContain('USD45,500.10');
    // In `cell` mode the editor shows a currency picker; changing it commits both parts.
    await userEvent.click(
      canvas.getByRole('gridcell', { name: 'Premium, row 2, First excess: USD 45,500.10' }),
    );
    await userEvent.keyboard('{Enter}');
    const picker = await canvas.findByRole('combobox', {
      name: 'Currency, Premium, row 2, First excess',
    });
    await userEvent.selectOptions(picker, 'EUR');
    await userEvent.click(canvas.getByRole('textbox', { name: 'Premium, row 2, First excess' }));
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(commitLog(canvasElement)).toContain(
        'm-2.premium = {"amount":"45500.10","currency":"EUR"}',
      ),
    );
    await waitFor(() => expect(footerText(canvasElement)[1]).toContain('Total · EUR · 1 row'));
  },
};

/**
 * 11467 SF4: on a phone each additive column gets its own totals line that names the
 * column, per currency, never summed across currencies.
 */
const expectNarrowTotals = async (canvas: ReturnType<typeof within>) => {
  // Design Review 2032f60e: the column label on its own line, then one right-aligned,
  // non-breaking line per currency, so no amount group splits at 375.
  for (const [label, lines] of [
    ['Building value totals', ['USD 30,250,000.00 · 3 rows', 'JPY 1,240,000,000 · 1 row']],
    ['Contents value totals', ['USD 9,780,500.50 · 3 rows', 'JPY 310,000,000 · 1 row']],
    ['Business interruption totals', ['USD 6,700,000.00 · 3 rows', 'JPY 95,500,000 · 1 row']],
  ] as const) {
    const list = canvas.getByRole('list', { name: label });
    await expect(list).toBeVisible();
    const items = within(list).getAllByRole('listitem');
    await expect(items.map((li) => li.textContent)).toEqual([...lines]);
    for (const li of items) {
      await expect(getComputedStyle(li).whiteSpace).toBe('nowrap');
      await expect(getComputedStyle(li).textAlign).toBe('right');
      await expect(getComputedStyle(li).fontVariantNumeric).toContain('tabular-nums');
      // One line each: nothing wraps and nothing spills past the list.
      await expect(li.getClientRects().length).toBe(1);
      await expect(li.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
    }
  }
  await expect(canvas.queryByText(/^Totals ·/)).toBeNull();
};

export const Narrow375: Story = {
  name: 'Narrow container (375): rows become a list',
  decorators: themed('dark', 375),
  parameters: storyViewport(375),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('grid')).toBeNull();
    const toggle = canvas.getByRole('button', { name: /Row 1 Warehouse A USD 18,400,000\.00/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // Collapsed rows hide their fields (row 2 stays closed throughout).
    const row2 = canvas.getByRole('button', { name: /Row 2 Cold store/ });
    const row2Body = document.getElementById(row2.getAttribute('aria-controls') ?? '');
    // Measure layout: jest-dom's toBeVisible trusts the hidden attribute even when CSS shows it.
    await expect(row2Body?.getBoundingClientRect().height).toBe(0);
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const body = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
    await expect(body).not.toBeNull();
    const field = within(body as HTMLElement).getByLabelText('Year built');
    await expect(field).toHaveValue('1998');
    // Design Review 2032f60e nit: integers read right-aligned like money.
    await expect(getComputedStyle(field).textAlign).toBe('right');
    await expect(getComputedStyle(field).fontVariantNumeric).toContain('tabular-nums');
    await expect(toggle.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    // G2 (Design 11525 / Design Review 11604): money fields are grouped, right-aligned
    // tabular figures at rest; the raw draft shows only while typing, and regroups on blur.
    const money = within(body as HTMLElement).getByLabelText('Building value (required)');
    await expect(money).toHaveValue('18,400,000.00');
    await expect(getComputedStyle(money).textAlign).toBe('right');
    await expect(getComputedStyle(money).fontVariantNumeric).toContain('tabular-nums');
    await expect(within(body as HTMLElement).getByLabelText('Contents value')).toHaveValue(
      '6,150,000.00',
    );
    await userEvent.click(money);
    await expect(money).toHaveValue('18400000.00');
    (money as HTMLInputElement).blur();
    await waitFor(() => expect(money).toHaveValue('18,400,000.00'));
    await expectNarrowTotals(canvas);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
  },
};

export const Narrow375Light: Story = {
  name: 'Narrow container (375, light): each additive column names its totals',
  decorators: themed('light', 375),
  parameters: storyViewport(375),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('grid')).toBeNull();
    await expectNarrowTotals(canvas);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(375);
  },
};

/** AIN-461 a: the overflowing scroller is a named, marked region in edit mode (grid cells scroll it). */
export const ScrollRegionEditMode: Story = {
  name: 'Scroll region: named and marked while overflowing (edit mode)',
  decorators: themed('dark', 900),
  parameters: storyViewport(1280),
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const region = canvas.getByRole('region', { name: /Buildings schedule, scrollable table/ });
    await waitFor(() => expect(region).toHaveAttribute('data-xds-scroll-region', 'overflowing'));
    // In edit mode the grid cells take focus and scroll the region, so it adds no tab stop.
    await expect(region).not.toHaveAttribute('tabindex');
    await expect(canvas.getByRole('grid', { name: 'Buildings schedule' })).toBeInTheDocument();
  },
};
