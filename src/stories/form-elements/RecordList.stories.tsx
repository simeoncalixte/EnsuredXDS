import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import RecordList from '../../components/RecordList.js';
import type {
  RecordListDetached,
  RecordListError,
  RecordListProps,
  RecordListRow,
} from '../../components/RecordList.js';
import { FormField } from '../../components/FormField.js';
import { FormSection } from '../../components/FormSection.js';
import { SectionHeader } from '../../components/SectionHeader.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';
import { spacing, typography } from '../../tokens.js';
import { expectStoryViewport, storyViewport, storyViewports } from '../viewport.js';

/**
 * xds.record-list (AIN-256 part 4; design docs design/AIN-256 decisions 1–8 and 13–15,
 * PM 11131 Q2 stable item labels, Design Review 11120 should-fix 1 and 4). A statement of
 * values: Locations → Buildings → Protections. One fixture across stories, so the TIV
 * figures agree: Location 2 = Building 1 (USD 29,350,000.00) + Building 2 (USD 9,700,000.00).
 */
const meta: Meta<typeof RecordList> = {
  id: 'xds-record-list',
  title: 'Form Elements/RecordList',
  component: RecordList,
  parameters: { viewport: { viewports: storyViewports } },
};

export default meta;
type Story = StoryObj<typeof RecordList>;

function ThemeFrame({
  theme,
  maxWidth = 1120,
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

type Rec = {
  rowId: string;
  /** Stable per-list sequence, assigned once at creation. */
  seq: number;
  sublabel?: string;
  summary?: string[];
  /** Issues on this record itself (descendants are added on top). */
  issues?: number;
  holdsData: boolean;
  children?: Rec[];
};

const protections = (prefix: string, issueOnSecond = false): Rec[] => [
  {
    rowId: `${prefix}-p1`,
    seq: 1,
    sublabel: 'Sprinklers, wet pipe',
    summary: ['Full', 'NFPA 13'],
    holdsData: true,
  },
  {
    rowId: `${prefix}-p2`,
    seq: 2,
    sublabel: 'Central-station alarm',
    summary: ['Partial', '—'],
    issues: issueOnSecond ? 1 : 0,
    holdsData: true,
  },
];

const fixture = (): Rec[] => [
  {
    rowId: 'loc-a1',
    seq: 1,
    sublabel: '14 Harbour Road, Portland ME',
    summary: ['USD 64,200,000.00', 'Masonry non-combustible', 'Warehouse'],
    holdsData: true,
    children: [
      {
        rowId: 'loc-a1-b1',
        seq: 1,
        sublabel: 'Main warehouse',
        summary: ['USD 64,200,000.00', '1998'],
        holdsData: true,
        children: protections('loc-a1-b1'),
      },
    ],
  },
  {
    rowId: 'loc-b7',
    seq: 2,
    sublabel: '9 Quay Lane, Portsmouth NH',
    summary: ['USD 39,050,000.00', 'Joisted masonry', 'Cold store'],
    holdsData: true,
    children: [
      {
        rowId: 'loc-b7-b1',
        seq: 1,
        sublabel: 'Cold store',
        summary: ['USD 29,350,000.00', '2004'],
        holdsData: true,
        children: protections('loc-b7-b1', true),
      },
      {
        rowId: 'loc-b7-b2',
        seq: 2,
        sublabel: 'Office annex',
        summary: ['USD 9,700,000.00', '2011'],
        holdsData: true,
        children: [],
      },
    ],
  },
  {
    rowId: 'loc-c3',
    seq: 3,
    sublabel: '2-1 Shibaura, Minato-ku, Tokyo',
    summary: ['JPY 1,250,000,000', 'Fire resistive', 'Distribution centre'],
    holdsData: true,
    children: [],
  },
];

// AIN-462 g: a long risk address. The postcode is what fixes the cat zone, so it must stay visible.
const LONG_ADDRESS =
  'Unit 4B, Riverside Industrial Estate, 1200 North Waterfront Boulevard, Portland ME 04101';
const longAddressLocation: Rec = {
  rowId: 'loc-d4',
  seq: 4,
  sublabel: LONG_ADDRESS,
  summary: ['USD 12,500,000.00', 'Joisted masonry', 'Light manufacturing'],
  holdsData: true,
  children: [],
};

const nouns = ['location', 'building', 'protection'] as const;
const titles = ['Locations', 'Buildings', 'Protections'] as const;
const columnsByDepth = [
  [
    { key: 'tiv', label: 'TIV', align: 'end' as const, width: 168 },
    { key: 'construction', label: 'Construction', width: 184 },
    { key: 'occupancy', label: 'Occupancy', width: 152 },
  ],
  [
    { key: 'tiv', label: 'TIV', align: 'end' as const, width: 168 },
    { key: 'year', label: 'Year built', align: 'end' as const, width: 96 },
  ],
  [
    { key: 'coverage', label: 'Coverage', width: 96 },
    { key: 'standard', label: 'Standard', width: 112 },
  ],
];

const labelOf = (depth: number, rec: Rec) => `${titles[depth].slice(0, -1)} ${rec.seq}`;

const issuesOf = (rec: Rec): number =>
  (rec.issues ?? 0) + (rec.children ?? []).reduce((sum, c) => sum + issuesOf(c), 0);

const toRow = (depth: number, rec: Rec): RecordListRow => {
  const issues = issuesOf(rec);
  const childCount = rec.children?.length ?? 0;
  return {
    rowId: rec.rowId,
    label: labelOf(depth, rec),
    sublabel: rec.sublabel,
    summary: rec.summary,
    status: rec.holdsData
      ? issues > 0
        ? { kind: 'issues', count: issues }
        : { kind: 'complete' }
      : { kind: 'none' },
    holdsData: rec.holdsData,
    removeSummary: rec.holdsData
      ? {
          holds:
            depth === 0
              ? `Address, construction, occupancy and ${childCount} ${childCount === 1 ? 'building' : 'buildings'}`
              : 'Its field values',
          keyFigure: rec.summary?.[0]?.startsWith('USD') ? `TIV ${rec.summary[0]}` : undefined,
          after: `The other ${titles[depth].toLowerCase()} keep their numbers.`,
        }
      : undefined,
  };
};

const moveIn = (list: Rec[], rowId: string, to: number): Rec[] => {
  const from = list.findIndex((r) => r.rowId === rowId);
  if (from < 0) return list;
  const next = list.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

type HarnessProps = Partial<
  Pick<
    RecordListProps,
    | 'readOnly'
    | 'readOnlyReason'
    | 'loading'
    | 'minItems'
    | 'maxItems'
    | 'minItemsError'
    | 'headingVisibility'
  >
> & {
  initial?: Rec[];
  initialExpanded?: string[];
  errors?: RecordListError[];
  initialDetached?: RecordListDetached[];
  /** Limit nesting for simpler stories. */
  maxDepth?: 1 | 2 | 3;
  emptyText?: React.ReactNode;
};

/** Story-local renderer: owns rows, stable sequence counters, expansion and removal. */
function Harness({
  initial = fixture(),
  initialExpanded = [],
  errors,
  initialDetached = [],
  maxDepth = 3,
  emptyText,
  ...listProps
}: HarnessProps) {
  const [records, setRecords] = useState<Rec[]>(initial);
  const [expanded, setExpanded] = useState<string[]>(initialExpanded);
  const [removed, setRemoved] = useState<Record<string, { rec: Rec; index: number }>>({});
  const [detached, setDetached] = useState<RecordListDetached[]>(initialDetached);
  // Per-list high-water marks: a number is never reused, even after a removal.
  const [counters, setCounters] = useState<Record<string, number>>({});

  const toggle = (rowId: string) =>
    setExpanded((e) => (e.includes(rowId) ? e.filter((x) => x !== rowId) : [...e, rowId]));

  const updateList = (parentId: string | null, fn: (list: Rec[]) => Rec[]) =>
    setRecords((all) => {
      if (parentId === null) return fn(all);
      const walk = (list: Rec[]): Rec[] =>
        list.map((r) =>
          r.rowId === parentId
            ? { ...r, children: fn(r.children ?? []) }
            : { ...r, children: r.children ? walk(r.children) : r.children },
        );
      return walk(all);
    });

  const renderList = (
    depth: 0 | 1 | 2,
    list: Rec[],
    parentId: string | null,
    parentLabel?: string,
    trail: string[] = [],
  ) => {
    const path = trail.length > 0 ? `${trail.join(' › ')} › ${titles[depth]}` : undefined;
    const listId = parentId ? `${parentId}-${titles[depth].toLowerCase()}` : 'locations';
    const nextSeq = () => {
      const high = Math.max(counters[listId] ?? 0, ...list.map((r) => r.seq), 0);
      setCounters((c) => ({ ...c, [listId]: high + 1 }));
      return high + 1;
    };
    return (
      <RecordList
        {...(depth === 0 ? listProps : { readOnly: listProps.readOnly })}
        id={listId}
        title={titles[depth]}
        itemNoun={nouns[depth]}
        depth={(depth + 1) as 1 | 2 | 3}
        path={path}
        parentLabel={parentLabel}
        rows={list.map((r) => toRow(depth, r))}
        summaryColumns={columnsByDepth[depth]}
        expandedRowIds={expanded}
        onToggleRow={toggle}
        toastPosition="inline"
        emptyText={
          depth === 0
            ? (emptyText ??
              'No locations yet. Add the first insured location, starting with its street address.')
            : `No ${titles[depth].toLowerCase()} recorded for ${parentLabel}.`
        }
        errors={depth === 0 ? errors : undefined}
        onErrorActivate={(target) => {
          setExpanded((e) => [...new Set([...e, ...target.slice(0, -1)])]);
          window.setTimeout(() => document.getElementById(target[target.length - 1])?.focus(), 0);
        }}
        detached={depth === 0 ? detached : undefined}
        totals={
          depth === 0 && list.length > 0 ? (
            <span>
              TIV by currency: <strong>USD 103,250,000.00</strong> (2 locations) ·{' '}
              <strong>JPY 1,250,000,000</strong> (1 location)
            </span>
          ) : undefined
        }
        onAdd={() => {
          const seq = nextSeq();
          const rowId = `${listId}-new-${seq}`;
          updateList(parentId, (l) => [...l, { rowId, seq, holdsData: false, children: [] }]);
          setExpanded((e) => [...e, rowId]);
        }}
        onMove={(rowId, to) => updateList(parentId, (l) => moveIn(l, rowId, to))}
        onRemove={(rowId) => {
          const index = list.findIndex((r) => r.rowId === rowId);
          const rec = list[index];
          if (!rec) return;
          setRemoved((m) => ({ ...m, [rowId]: { rec, index } }));
          updateList(parentId, (l) => l.filter((r) => r.rowId !== rowId));
          if (rec.holdsData && depth === 0) {
            setDetached((d) => [
              ...d,
              {
                label: `${labelOf(depth, rec)} · ${rec.sublabel ?? ''}`,
                fromVersion: 'v3',
                removedIn: 'v4',
                historyHref: '#history',
              },
            ]);
          }
        }}
        onUndoRemove={(rowId) => {
          const entry = removed[rowId];
          if (!entry) return;
          updateList(parentId, (l) => {
            const next = l.slice();
            next.splice(entry.index, 0, entry.rec);
            return next;
          });
        }}
        renderRow={(rowId) => {
          const rec = list.find((r) => r.rowId === rowId);
          if (!rec) return null;
          const label = labelOf(depth, rec);
          return (
            <div style={{ display: 'grid', gap: spacing.md }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                  gap: spacing.md,
                  alignItems: 'start',
                }}
              >
                <FormField
                  id={`${rowId}-name`}
                  label={depth === 0 ? 'Street address (required)' : 'Name (required)'}
                  defaultValue={rec.sublabel ?? ''}
                  readOnly={listProps.readOnly}
                />
                <FormField
                  id={`${rowId}-detail`}
                  label={(['Construction', 'Year built', 'Coverage'] as const)[depth]}
                  defaultValue={rec.summary?.[1] ?? ''}
                  readOnly={listProps.readOnly}
                  error={
                    (rec.issues ?? 0) > 0
                      ? 'Select whether the alarm is monitored, or choose None.'
                      : undefined
                  }
                />
              </div>
              {depth < maxDepth - 1 &&
                renderList((depth + 1) as 1 | 2, rec.children ?? [], rowId, label, [
                  ...trail,
                  label,
                ])}
            </div>
          );
        }}
      />
    );
  };

  return renderList(0, records, null);
}

/* ------------------------------------------------------------------ helpers */

const rowLabels = (list: HTMLElement) =>
  Array.from(list.querySelectorAll<HTMLElement>(':scope > li > div > button[aria-expanded]')).map(
    // The label ends with a visually hidden "," separator (AIN-462), which isn't part of it.
    (b) => (b.querySelector('span:nth-child(2) > span')?.textContent ?? '').replace(/,$/, ''),
  );

const topList = (canvas: HTMLElement) =>
  canvas.querySelector<HTMLElement>('#locations > ul[aria-labelledby="locations-heading"]')!;

const liveText = (canvas: HTMLElement) =>
  canvas.querySelector('#locations > [data-xds-record-list-live]')?.textContent ?? '';

const expectNoHorizontalOverflow = () => {
  const doc = document.documentElement;
  expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
};

/* ------------------------------------------------------------------ stories */

export const Default: Story = {
  name: 'Default (collapsed schedule)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness minItems={1} maxItems={50} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Locations' });
    await expect(canvas.getByRole('heading', { name: 'Locations', level: 3 })).toBeVisible();
    await expect(within(group).getByText('3 of up to 50 · at least 1')).toBeVisible();
    await expect(rowLabels(topList(canvasElement))).toEqual([
      'Location 1',
      'Location 2',
      'Location 3',
    ]);
    // Status is text: glyph + word (top-level rows only; nested bodies stay mounted while hidden).
    const statusOf = (rowId: string) =>
      canvasElement.querySelector(`#locations-row-${rowId}-status`)?.textContent;
    await expect(statusOf('loc-a1')).toBe('✓ Complete');
    await expect(statusOf('loc-b7')).toBe('● 1 issue');
    await expect(statusOf('loc-c3')).toBe('✓ Complete');
    // Summary columns align: every strip uses the same grid template as the heads.
    const strips = Array.from(
      topList(canvasElement).querySelectorAll(':scope > li > div:first-child'),
    );
    const templates = new Set(strips.map((s) => getComputedStyle(s).gridTemplateColumns));
    await expect(templates.size).toBe(1);
    // Open a row in place.
    const toggle = canvas.getByRole('button', { name: /^Location 1/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(canvasElement.querySelector('#loc-a1-name')).toBeVisible();
  },
};

export const Light: Story = {
  name: 'Light',
  decorators: themed('light'),
  parameters: storyViewport(1280),
  render: () => <Harness minItems={1} maxItems={50} initialExpanded={['loc-b7']} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Buildings', level: 4 })).toBeVisible();
    await expect(canvas.getByText('Location 2 › Buildings')).toBeVisible();
  },
};

export const ThreeLevelNested: Story = {
  name: 'Three-level nested (Locations › Buildings › Protections)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness minItems={1} maxItems={50} initialExpanded={['loc-b7', 'loc-b7-b1', 'loc-b7-b1-p2']} />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Locations', level: 3 })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: 'Buildings', level: 4 })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: 'Protections', level: 5 })).toBeVisible();
    const buildings = within(canvasElement.querySelector<HTMLElement>('#loc-b7-buildings')!);
    const protections = within(canvasElement.querySelector<HTMLElement>('#loc-b7-b1-protections')!);
    await expect(buildings.getAllByText('Level 2 of 3')[0]).toBeVisible();
    await expect(protections.getByText('Level 3 of 3')).toBeVisible();
    await expect(protections.getByText('Location 2 › Building 1 › Protections')).toBeVisible();
    await expect(
      protections.getByText("Deepest level: protections can't contain further lists."),
    ).toBeVisible();
    // Rails: solid at level 2, dotted at level 3.
    const level2 = canvasElement.querySelector<HTMLElement>('#loc-b7-buildings')!;
    const level3 = canvasElement.querySelector<HTMLElement>('#loc-b7-b1-protections')!;
    await expect(getComputedStyle(level2).borderLeftStyle).toBe('solid');
    await expect(getComputedStyle(level3).borderLeftStyle).toBe('dotted');
    // The issue on Protection 2 counts up through Building 1 and Location 2.
    const loc2 = canvasElement.querySelector<HTMLElement>('#locations-row-loc-b7-toggle')!;
    await expect(loc2).toHaveAccessibleDescription('1 issue');
    await expect(canvas.getByRole('button', { name: 'Add building to Location 2' })).toBeVisible();
  },
};

export const Empty: Story = {
  name: 'Empty (first use) → add',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness initial={[]} minItems={1} maxItems={50} maxDepth={1} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText(/No locations yet\. Add the first insured location/),
    ).toBeVisible();
    await expect(canvas.getByText('0 of up to 50 · at least 1')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Add first location' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: /^Location 1/ })).toBeVisible());
    // The new row opens with focus on its first field.
    await waitFor(() => expect(document.activeElement?.id).toBe('locations-new-1-name'));
    await expect(canvas.getByText('1 of up to 50 · at least 1')).toBeVisible();
  },
};

export const BelowMin: Story = {
  name: 'Below minItems after Save',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      initial={[]}
      minItems={1}
      maxItems={50}
      maxDepth={1}
      minItemsError="Add at least 1 location to save v4."
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const add = canvas.getByRole('button', { name: 'Add first location' });
    await expect(add).toHaveAccessibleDescription('Add at least 1 location to save v4.');
    await expect(canvas.getByText('Add at least 1 location to save v4.')).toBeVisible();
  },
};

export const AtMax: Story = {
  name: 'At maxItems (Add disabled with reason)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness minItems={1} maxItems={3} maxDepth={1} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(canvas.getByText('3 of up to 3 · at least 1')).toBeVisible();
    const add = canvas.getByRole('button', { name: 'Add location' });
    await expect(add).toHaveAttribute('aria-disabled', 'true');
    const reason =
      'This list holds up to 3 locations (set in the shape). Remove one to add another.';
    await expect(add).toHaveAccessibleDescription(reason);
    await userEvent.click(add);
    await expect(rowLabels(topList(canvasElement))).toHaveLength(3);
  },
};

export const ReadOnly: Story = {
  name: 'Read-only (submitted version)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      readOnly
      readOnlyReason="Read-only: v3 was submitted on 24 Nov 2026. Start a new draft to change it."
      minItems={1}
      maxItems={50}
      initialExpanded={['loc-a1']}
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Locations' });
    await expect(group).toHaveAccessibleDescription(
      '3 of up to 50 · at least 1 Read-only: v3 was submitted on 24 Nov 2026. Start a new draft to change it.',
    );
    await expect(canvas.queryByRole('button', { name: /^Reorder/ })).toBeNull();
    await expect(canvas.queryByRole('button', { name: /^Actions for/ })).toBeNull();
    await expect(canvas.queryByRole('button', { name: /Add/ })).toBeNull();
    // Rows still expand.
    await expect(canvas.getByRole('button', { name: /^Location 1/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  },
};

export const Loading: Story = {
  name: 'Loading (shape first, values after)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness loading minItems={1} maxItems={50} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Locations' });
    await expect(group).toHaveAttribute('aria-busy', 'true');
    await expect(canvas.getByRole('list', { name: 'Loading locations' })).toBeVisible();
    await expect(canvas.queryByText('14 Harbour Road, Portland ME')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Add location' })).toBeDisabled();
  },
};

export const KeyboardReorder: Story = {
  name: 'Keyboard reorder (handle: Space, ↑, Enter; Esc restores)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness minItems={1} maxItems={50} maxDepth={1} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const handle = canvas.getByRole('button', { name: 'Reorder Location 3' });
    handle.focus();
    await userEvent.keyboard(' ');
    await expect(handle).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(liveText(canvasElement)).toMatch(/Location 3 picked up/));
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() =>
      expect(rowLabels(topList(canvasElement))).toEqual(['Location 1', 'Location 3', 'Location 2']),
    );
    await expect(liveText(canvasElement)).toBe(
      'Location 3 moved. Location 3 is at position 2 of 3.',
    );
    await expect(document.activeElement).toBe(
      canvas.getByRole('button', { name: 'Reorder Location 3' }),
    );
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('button', { name: 'Reorder Location 3' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(liveText(canvasElement)).toBe(
      'Location 3 dropped. Location 3 is at position 2 of 3.',
    );
    // Esc restores the starting position. Labels never change: order only.
    const first = canvas.getByRole('button', { name: 'Reorder Location 1' });
    first.focus();
    await userEvent.keyboard(' ');
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() =>
      expect(rowLabels(topList(canvasElement))).toEqual(['Location 3', 'Location 1', 'Location 2']),
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(rowLabels(topList(canvasElement))).toEqual(['Location 1', 'Location 3', 'Location 2']),
    );
    await expect(liveText(canvasElement)).toBe('Move cancelled. Location 1 is back at position 1.');
  },
};

export const MenuMove: Story = {
  name: 'Row menu: Move up / down / to position…',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness minItems={1} maxItems={50} maxDepth={1} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Location 1' }));
    const up = await canvas.findByRole('menuitem', { name: 'Move up' });
    await expect(up).toHaveAttribute('aria-disabled', 'true');
    await expect(up).toHaveAccessibleDescription('Already first.');
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Move down' }));
    await waitFor(() =>
      expect(rowLabels(topList(canvasElement))).toEqual(['Location 2', 'Location 1', 'Location 3']),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Location 2' }));
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Move to position…' }));
    const dialog = await canvas.findByRole('dialog', { name: 'Move Location 2' });
    const select = within(dialog).getByLabelText('Position');
    await waitFor(() => expect(document.activeElement).toBe(select));
    await userEvent.selectOptions(select, '2');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Move' }));
    await waitFor(() =>
      expect(rowLabels(topList(canvasElement))).toEqual(['Location 1', 'Location 3', 'Location 2']),
    );
    // Alt+↓ on a row moves it too.
    canvas.getByRole('button', { name: /^Location 1/ }).focus();
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    await waitFor(() =>
      expect(rowLabels(topList(canvasElement))).toEqual(['Location 3', 'Location 1', 'Location 2']),
    );
  },
};

export const RemoveWithData: Story = {
  name: 'Remove a row with data (confirm; kept as detached)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => <Harness minItems={1} maxItems={50} maxDepth={1} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole('button', { name: 'Actions for Location 2' });
    await userEvent.click(trigger);
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Remove Location 2…' }));
    const dialog = await canvas.findByRole('alertdialog', {
      name: 'Remove Location 2 · 9 Quay Lane, Portsmouth NH?',
    });
    await expect(dialog).toHaveAccessibleDescription(
      /kept with the next version as detached values, not deleted/,
    );
    const keep = within(dialog).getByRole('button', { name: 'Keep location' });
    await waitFor(() => expect(document.activeElement).toBe(keep));
    await expect(within(dialog).getByText('TIV USD 39,050,000.00')).toBeVisible();
    // Should-fix 4: Remove is the visually quieter action (outline, not a filled button).
    const remove = within(dialog).getByRole('button', { name: 'Remove Location 2' });
    await expect(getComputedStyle(remove).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    await userEvent.click(keep);
    await waitFor(() => expect(canvas.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await expect(rowLabels(topList(canvasElement))).toHaveLength(3);

    await userEvent.click(trigger);
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Remove Location 2…' }));
    const again = await canvas.findByRole('alertdialog');
    await userEvent.click(within(again).getByRole('button', { name: 'Remove Location 2' }));
    // Stable labels: Location 3 keeps its number.
    await waitFor(() =>
      expect(rowLabels(topList(canvasElement))).toEqual(['Location 1', 'Location 3']),
    );
    await expect(
      canvas.getByText(
        'Detached from v3 · Location 2 · 9 Quay Lane, Portsmouth NH (removed in v4)',
      ),
    ).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'View in history' })).toBeVisible();
    // Focus moves to the previous row.
    await waitFor(() =>
      expect(document.activeElement).toBe(canvas.getByRole('button', { name: /^Location 1/ })),
    );
  },
};

export const RemoveEmptyUndo: Story = {
  name: 'Remove an empty row (Undo)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      minItems={1}
      maxItems={50}
      maxDepth={1}
      initial={[...fixture(), { rowId: 'loc-new-4', seq: 4, holdsData: false, children: [] }]}
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Actions for Location 4' }));
    await userEvent.click(await canvas.findByRole('menuitem', { name: 'Remove Location 4' }));
    await expect(canvas.queryByRole('alertdialog')).toBeNull();
    await waitFor(() => expect(rowLabels(topList(canvasElement))).toHaveLength(3));
    await expect(canvas.getByText('Location 4 removed.')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Undo' }));
    await waitFor(() =>
      expect(rowLabels(topList(canvasElement))).toEqual([
        'Location 1',
        'Location 2',
        'Location 3',
        'Location 4',
      ]),
    );
  },
};

export const ErrorSummaryNavigates: Story = {
  name: 'Validation summary link opens ancestors and focuses the field',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <Harness
      minItems={1}
      maxItems={50}
      errors={[
        {
          pathLabel: 'Location 2 › Building 1 › Protection 2',
          message: 'Select whether the alarm is monitored, or choose None.',
          target: ['loc-b7', 'loc-b7-b1', 'loc-b7-b1-p2', 'loc-b7-b1-p2-detail'],
        },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('heading', { name: '1 issue to fix in Locations', level: 4 }),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'Location 2 › Building 1 › Protection 2' }),
    );
    await waitFor(() => expect(document.activeElement?.id).toBe('loc-b7-b1-p2-detail'));
    for (const toggle of [
      '#locations-row-loc-b7-toggle',
      '#loc-b7-buildings-row-loc-b7-b1-toggle',
      '#loc-b7-b1-protections-row-loc-b7-b1-p2-toggle',
    ]) {
      await expect(canvasElement.querySelector(toggle)).toHaveAttribute('aria-expanded', 'true');
    }
    await expect(document.activeElement).toBeVisible();
  },
};

export const Narrow375: Story = {
  name: 'Narrow (375)',
  decorators: themed('dark', 375),
  parameters: storyViewport(375),
  render: () => (
    <Harness
      minItems={1}
      maxItems={50}
      initial={[...fixture(), longAddressLocation]}
      initialExpanded={['loc-a1']}
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    expectNoHorizontalOverflow();
    // AIN-462 g: the address is the row's identity, so it wraps in full and is never cut.
    // The name has a spoken separator between the label and the address.
    await expect(
      canvas.getByRole('button', { name: 'Location 2, 9 Quay Lane, Portsmouth NH' }),
    ).toBeVisible();
    const longAddress = canvas.getByText(LONG_ADDRESS);
    await expect(longAddress).toBeVisible();
    await expect(longAddress.scrollWidth).toBeLessThanOrEqual(longAddress.clientWidth);
    await expect(getComputedStyle(longAddress).textOverflow).not.toBe('ellipsis');
    for (const address of ['14 Harbour Road, Portland ME', '9 Quay Lane, Portsmouth NH']) {
      const el = canvas.getByText(address);
      await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
    }
    await expect(canvas.getByRole('button', { name: `Location 4, ${LONG_ADDRESS}` })).toBeVisible();
    // One summary column (TIV) stays; the others are hidden at narrow container widths.
    const tiv = canvas.getAllByText('USD 64,200,000.00')[0];
    await expect(tiv).toBeVisible();
    // Money is never truncated with an ellipsis.
    await expect(tiv.scrollWidth).toBeLessThanOrEqual(tiv.clientWidth);
    // Status sits under the money, not beside it.
    const status = canvasElement.querySelector<HTMLElement>('#locations-row-loc-a1-status')!;
    await expect(status.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      tiv.getBoundingClientRect().bottom - 1,
    );
    await expect(canvas.queryByText('Masonry non-combustible')).not.toBeVisible();
    // 44 px targets at ≤ 768.
    const handle = canvas.getByRole('button', { name: 'Reorder Location 1' });
    await expect(handle.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await expect(
      canvas.getByRole('button', { name: 'Add location' }).getBoundingClientRect().height,
    ).toBeGreaterThanOrEqual(44);
  },
};

/**
 * AIN-835: `headingVisibility="hidden"` for a list that sits under a heading of its own.
 * The title stays the list's accessible name; the count line stays visible.
 */
export const EmbeddedInFormSection: Story = {
  name: 'Embedded heading hidden (FormSection, 1280)',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <FormSection
      id="locations"
      title="Locations"
      headingLevel={2}
      collapsed={false}
      onToggle={() => {}}
    >
      <Harness minItems={1} maxItems={50} headingVisibility="hidden" />
    </FormSection>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const canvas = within(canvasElement);
    // Exactly one heading reads "Locations", and it is the FormSection's.
    const headings = canvas.getAllByRole('heading', { name: 'Locations' });
    await expect(headings).toHaveLength(1);
    await expect(headings[0].tagName).toBe('H2');
    // The list is still named "Locations", and the count line stays visible.
    const group = canvas.getByRole('group', { name: 'Locations', description: /of up to 50/ });
    await expect(within(group).getByText('3 of up to 50 · at least 1')).toBeVisible();
    await expect(within(group).getByRole('list', { name: 'Locations' })).toBeVisible();
    await expect(within(group).getByRole('button', { name: /Add location/ })).toBeVisible();
  },
};

export const EmbeddedInSectionHeaderNarrow375: Story = {
  name: 'Embedded heading hidden (SectionHeader panel, 375)',
  decorators: themed('dark', 375),
  parameters: storyViewport(375),
  render: () => (
    <section aria-label="Locations panel">
      <SectionHeader title="Locations" subtitle="Insured premises and their buildings" />
      <Harness minItems={1} maxItems={50} headingVisibility="hidden" />
    </section>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const canvas = within(canvasElement);
    expectNoHorizontalOverflow();
    await expect(canvas.getAllByText('Locations')).toHaveLength(2); // SectionHeader title + hidden list name
    const group = canvas.getByRole('group', { name: 'Locations' });
    await expect(within(group).getByText('3 of up to 50 · at least 1')).toBeVisible();
    await expect(within(group).getByRole('list', { name: 'Locations' })).toBeVisible();
    // Hidden name is not a heading, so heading navigation hears "Locations" once.
    await expect(within(group).queryByRole('heading', { name: 'Locations' })).toBeNull();
  },
};
