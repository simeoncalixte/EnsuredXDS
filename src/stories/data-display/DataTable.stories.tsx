import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { within, userEvent, expect, waitFor } from '@storybook/test';
import DataTable, {
  type DataTableColumn,
  type DataTableGenericProps,
} from '../../components/DataTable.js';
import Badge from '../../components/Badge.js';
import Modal from '../../components/Modal.js';
import { formatDateOnly } from '../../formatDateOnly.js';
import { cssVariables, xdsThemes, type XdsThemeName } from '../../palette.js';
import { colors } from '../../colors.js';
import { spacing } from '../../tokens.js';
import { expectStoryViewport, storyViewport, storyViewports } from '../viewport.js';

const meta: Meta<typeof DataTable> = {
  id: 'xds-datatable',
  title: 'Data Display/DataTable',
  component: DataTable,
  parameters: { viewport: { viewports: storyViewports } },
};

export default meta;
type Story = StoryObj<typeof DataTable>;

/** Legacy fixed-Row API — preserved for backward compatibility. */
export const LegacyRows: Story = {
  render: () => (
    <DataTable
      rows={[
        {
          id: '#SY-8821',
          tranche: 'Senior Secure',
          value: '1,240,000.00',
          status: 'ACTIVE',
          statusVariant: 'secondary',
        },
        {
          id: '#SY-4491',
          tranche: 'Mezzanine B',
          value: '450,200.00',
          status: 'PENDING',
          statusVariant: 'primary',
        },
        {
          id: '#SY-1022',
          tranche: 'Junior Equity',
          value: '88,000.50',
          status: 'HALTED',
          statusVariant: 'error',
        },
      ]}
    />
  ),
};

type DealRow = { deal: string; tranche: string; amount: string };

const genericColumns: DataTableColumn<DealRow>[] = [
  { key: 'deal', header: 'Deal' },
  { key: 'tranche', header: 'Tranche' },
  { key: 'amount', header: 'Amount', align: 'right' },
];

const genericData: DealRow[] = [
  { deal: 'Atlas Re', tranche: 'Senior', amount: '2,000,000' },
  { deal: 'Boreas Cat', tranche: 'Mezz', amount: '750,000' },
];

/** Generic columns/data API with row actions. */
export const Generic: Story = {
  render: () => (
    <DataTable<DealRow>
      regionLabel="Available deals"
      columns={genericColumns}
      data={genericData}
      rowActions={(row) => <button type="button">View {row.deal}</button>}
    />
  ),
  play: async ({ canvasElement }) => {
    if (window.innerWidth >= 600) return;
    const region = within(canvasElement).getByRole('region', { name: 'Available deals' });
    await waitFor(() => expect(region).toHaveAttribute('data-xds-scroll-region', 'overflowing'));
    await expect(region).toHaveAttribute('tabindex', '0');
    region.focus();
    await expect(region).toHaveFocus();
    await userEvent.tab();
    await expect(
      within(canvasElement).getByRole('button', { name: 'View Atlas Re' }),
    ).toHaveFocus();
  },
};

/** Loading state. */
export const Loading: Story = {
  render: () => <DataTable<DealRow> columns={genericColumns} data={[]} loading />,
};

/** Error state. */
export const ErrorState: Story = {
  render: () => (
    <DataTable<DealRow> columns={genericColumns} data={[]} error="Failed to load deals" />
  ),
};

/** Empty state. */
export const Empty: Story = {
  render: () => (
    <DataTable<DealRow> columns={genericColumns} data={[]} emptyText="No deals found" />
  ),
};

/**
 * Interaction test: a row action button toggles a selected-row label.
 * Uses local state in the story so the interaction is observable.
 */
export const Interactive: Story = {
  render: function Render() {
    const Wrapper: React.FC = () => {
      const [selected, setSelected] = useState<string | null>(null);
      return (
        <div>
          <div data-testid="selected">{selected ? `Selected: ${selected}` : 'None selected'}</div>
          <DataTable<DealRow>
            regionLabel="Selectable deals"
            columns={genericColumns}
            data={genericData}
            rowActions={(row) => (
              <button type="button" onClick={() => setSelected(row.deal)}>
                Select {row.deal}
              </button>
            )}
          />
        </div>
      );
    };
    return <Wrapper />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByTestId('selected')).toHaveTextContent('None selected');
    if (window.innerWidth < 600) {
      const region = canvas.getByRole('region', { name: 'Selectable deals' });
      await waitFor(() => expect(region).toHaveAttribute('data-xds-scroll-region', 'overflowing'));
      await expect(region).toHaveAttribute('tabindex', '0');
      region.focus();
      await expect(region).toHaveFocus();
      await userEvent.tab();
      await expect(canvas.getByRole('button', { name: 'Select Atlas Re' })).toHaveFocus();
    }

    const button = canvas.getByRole('button', { name: 'Select Boreas Cat' });
    await userEvent.click(button);

    expect(canvas.getByTestId('selected')).toHaveTextContent('Selected: Boreas Cat');
  },
};

/* ---------------------------------------------------------------------------
 * AIN-281 scope item 1: submissions list (Design AIN-280 §2, §4, §5, §6).
 * Illustrative fixtures only, not live data.
 * ------------------------------------------------------------------------- */

type SubmissionRow = {
  id: string;
  reference: string;
  insured: string | null;
  lineOfBusiness: string | null;
  effectiveDate: string | null;
  status: string;
  statusTone: 'neutral' | 'info' | 'primary' | 'success' | 'danger' | 'surface';
  updated: string;
  updatedIso: string;
  updatedBy: string;
  archived?: boolean;
};

const submissions: SubmissionRow[] = [
  {
    id: '10482',
    reference: 'SUB-10482',
    insured: 'Harborview Logistics LLC',
    lineOfBusiness: 'Commercial property',
    effectiveDate: '2027-01-01',
    status: 'Quoted',
    statusTone: 'primary',
    updated: '23 Nov 2026, 10:42 EST',
    updatedIso: '2026-11-23T15:42:00Z',
    updatedBy: 'by A. Okafor',
  },
  {
    id: '10490',
    reference: 'SUB-10490',
    insured: null,
    lineOfBusiness: 'Cargo',
    effectiveDate: null,
    status: 'Draft',
    statusTone: 'neutral',
    updated: '22 Nov 2026, 16:05 EST',
    updatedIso: '2026-11-22T21:05:00Z',
    updatedBy: 'by you',
  },
  {
    id: '10477',
    reference: 'SUB-10477',
    insured: 'Northwind Foods',
    lineOfBusiness: 'General liability',
    effectiveDate: '2027-02-15',
    status: 'Bound',
    statusTone: 'success',
    updated: '20 Nov 2026, 09:12 EST',
    updatedIso: '2026-11-20T14:12:00Z',
    updatedBy: 'by J. Ruiz',
    archived: true,
  },
];

const EMPTY = '—';

const submissionColumns: DataTableColumn<SubmissionRow>[] = [
  {
    key: 'insured',
    header: 'Insured',
    render: (row) => row.insured ?? EMPTY,
    href: (row) => `#/underwriting/submissions/${row.id}`,
    linkLabel: (row) => (row.insured ? undefined : `Submission ${row.reference}, insured not set`),
    secondary: (row) => row.reference,
    skeletonWidth: '80%',
  },
  {
    key: 'lineOfBusiness',
    header: 'Line of business',
    render: (row) => row.lineOfBusiness ?? EMPTY,
  },
  {
    key: 'effectiveDate',
    header: 'Effective',
    render: (row) => {
      const formatted = formatDateOnly(row.effectiveDate);
      return formatted && row.effectiveDate ? (
        <time dateTime={row.effectiveDate}>{formatted}</time>
      ) : (
        EMPTY
      );
    },
    skeletonWidth: '50%',
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
        <Badge variant={row.statusTone}>{row.status}</Badge>
        {row.archived ? <Badge variant="surface">Archived</Badge> : null}
      </span>
    ),
    skeletonWidth: '40%',
  },
  {
    key: 'updated',
    header: 'Last updated',
    sort: 'descending',
    render: (row) => <time dateTime={row.updatedIso}>{row.updated}</time>,
    secondary: (row) => row.updatedBy,
  },
];

function ThemeFrame({ theme, children }: React.PropsWithChildren<{ theme: XdsThemeName }>) {
  return (
    <div
      data-theme={theme}
      style={{
        ...(cssVariables(xdsThemes[theme]) as React.CSSProperties),
        background: colors.background,
        color: colors.text.primary,
        padding: 24,
        boxSizing: 'border-box',
        maxWidth: '100%',
      }}
    >
      {children}
    </div>
  );
}

const themed = (theme: XdsThemeName) => [
  (StoryFn: React.ComponentType) => (
    <ThemeFrame theme={theme}>
      <StoryFn />
    </ThemeFrame>
  ),
];

const SubmissionsTable = (
  props: Partial<DataTableGenericProps<SubmissionRow>> & { includeArchived?: boolean },
) => {
  const { includeArchived = true, ...rest } = props;
  return (
    <DataTable<SubmissionRow>
      columns={submissionColumns}
      data={includeArchived ? submissions : submissions.filter((row) => !row.archived)}
      caption={`Submissions, sorted by last updated, newest first${includeArchived ? ', including archived' : ''}`}
      rowKey={(row) => row.id}
      rowTone={(row) => (row.archived ? 'muted' : 'default')}
      stacked
      {...rest}
    />
  );
};

/**
 * Submissions list: fixed sort (non-interactive `th` with `aria-sort`), insured link
 * cell with a reference line, a muted archived row, and a caption.
 */
export const Submissions: Story = {
  decorators: themed('dark'),
  render: () => <SubmissionsTable />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table', {
      name: 'Submissions, sorted by last updated, newest first, including archived',
    });
    const sorted = within(table).getByRole('columnheader', { name: /Last updated/ });
    await expect(sorted).toHaveAttribute('aria-sort', 'descending');
    // A fixed order is shown, not offered: no button in the header.
    await expect(within(sorted).queryByRole('button')).toBeNull();
    for (const header of within(table).getAllByRole('columnheader')) {
      if (header !== sorted) await expect(header).not.toHaveAttribute('aria-sort');
    }

    // One link per row; a missing insured gets a descriptive accessible name.
    const links = within(table).getAllByRole('link');
    await expect(links).toHaveLength(3);
    await expect(
      within(table).getByRole('link', { name: 'Submission SUB-10490, insured not set' }),
    ).toHaveAttribute('href', '#/underwriting/submissions/10490');
    await expect(within(table).getByText('SUB-10482')).toBeVisible();
    await expect(within(table).getByText('01 Jan 2027')).toBeVisible();

    // Keyboard: tab order runs link to link, one stop per row.
    await userEvent.tab();
    await expect(links[0]).toHaveFocus();
    await userEvent.tab();
    await expect(links[1]).toHaveFocus();
    await userEvent.tab();
    await expect(links[2]).toHaveFocus();

    // Archived row is muted and labelled with text, never colour alone.
    const archivedRow = links[2].closest('tr') as HTMLElement;
    await expect(archivedRow).toHaveAttribute('data-xds-row-tone', 'muted');
    await expect(within(archivedRow).getByText('Archived')).toBeVisible();
  },
};

/** Light theme. */
export const SubmissionsLight: Story = {
  ...Submissions,
  decorators: themed('light'),
};

/** Sortable header: only when `onSort` is set does the header render a button. */
export const SortableHeader: Story = {
  decorators: themed('dark'),
  render: function Render() {
    const [sort, setSort] = useState<'ascending' | 'descending'>('descending');
    const columns = submissionColumns.map((col) =>
      col.key === 'updated'
        ? {
            ...col,
            sort,
            onSort: () => setSort((s) => (s === 'descending' ? 'ascending' : 'descending')),
          }
        : col,
    );
    return (
      <DataTable<SubmissionRow>
        columns={columns}
        data={submissions}
        caption="Submissions"
        captionHidden
        rowKey={(row) => row.id}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole('columnheader', { name: /Last updated/ });
    const button = within(header).getByRole('button', { name: /Last updated/ });
    await expect(header).toHaveAttribute('aria-sort', 'descending');
    button.focus();
    await userEvent.keyboard('{Enter}');
    await expect(header).toHaveAttribute('aria-sort', 'ascending');
    await expect(button).toHaveFocus();
    // The caption is still announced when hidden.
    await expect(canvas.getByRole('table', { name: 'Submissions' })).toBeInTheDocument();
  },
};

/** Table-shaped loading skeleton: 8 rows at the column widths, `aria-busy`. */
export const Skeleton: Story = {
  decorators: themed('dark'),
  render: () => (
    <SubmissionsTable data={[]} loading skeletonRows={8} loadingLabel="Loading submissions" />
  ),
  play: async ({ canvasElement }) => {
    const table = canvasElement.querySelector('table') as HTMLTableElement;
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.querySelectorAll('tbody tr')).toHaveLength(8);
    await expect(within(table).queryAllByRole('link')).toHaveLength(0);
    await expect(table.querySelector('caption')).toHaveTextContent('Loading submissions');
  },
};

/** Focus moves to the caption after a page loads (Design AIN-280 R2.1-3, R2.4-2). */
export const CaptionFocus: Story = {
  decorators: themed('dark'),
  render: function Render() {
    const captionRef = React.useRef<HTMLTableCaptionElement>(null);
    const [loaded, setLoaded] = useState(false);
    return (
      <div>
        <button
          type="button"
          onClick={() => {
            setLoaded(true);
            captionRef.current?.focus();
          }}
        >
          Next page
        </button>
        <DataTable<SubmissionRow>
          columns={submissionColumns}
          data={submissions}
          caption={`Submissions${loaded ? ', next page loaded' : ''}, sorted by last updated, newest first`}
          captionRef={(element) => {
            captionRef.current = element;
          }}
          rowKey={(row) => row.id}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Next page' }));
    const caption = canvasElement.querySelector('caption') as HTMLElement;
    await expect(caption).toHaveAttribute('tabindex', '-1');
    await expect(caption).toHaveFocus();
    await expect(caption).toHaveTextContent('next page loaded');
  },
};

type Width = 375 | 768 | 1440;

const responsive = (theme: XdsThemeName, width: Width): Story => ({
  name: `Submissions · ${theme} · ${width} px`,
  decorators: themed(theme),
  parameters: storyViewport(width),
  render: () => <SubmissionsTable />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    const table = canvasElement.querySelector('table') as HTMLTableElement;
    const firstCell = table.querySelector('tbody td') as HTMLElement;
    // Stacked cards below 600 px; a real table from 600 px.
    await expect(getComputedStyle(firstCell).display).toBe(width < 600 ? 'block' : 'table-cell');
    // Neither layout may widen the page.
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    await expect(within(table).getAllByRole('link')).toHaveLength(3);
    if (width < 600) await expect(firstCell).toHaveAttribute('data-label', 'Insured');
  },
});

export const Dark375 = responsive('dark', 375);
export const Dark768 = responsive('dark', 768);
export const Dark1440 = responsive('dark', 1440);
export const Light375 = responsive('light', 375);
export const Light768 = responsive('light', 768);
export const Light1440 = responsive('light', 1440);

export const NarrowPanelAtAnyViewport: Story = {
  render: () => (
    <div style={{ width: 320, maxWidth: '100%' }}>
      <SubmissionsTable stacked="always" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const table = c.getByRole('table');
    await expect(table.getBoundingClientRect().width).toBeLessThanOrEqual(320);
    await expect(table.scrollWidth).toBeLessThanOrEqual(320);
    const link = c.getAllByRole('link')[0];
    link.focus();
    await expect(link).toHaveFocus();
    await expect(
      c.getAllByRole('cell').every((cell) => getComputedStyle(cell).display === 'block'),
    ).toBe(true);
  },
};

/**
 * AIN-361: a table with `rowActions` inside a consumer's narrow `overflow-x: auto` wrapper that is
 * **not** positioned. The visually hidden "Actions" header label must stay inside the table, so the
 * wrapper scrolls and the document never grows wider than the viewport.
 */
const NarrowScrollerWithRowActions = () => (
  <div data-testid="scroller" style={{ overflowX: 'auto', width: 240, maxWidth: '100%' }}>
    <div style={{ width: 1600 }}>
      <DataTable<DealRow>
        columns={genericColumns}
        data={genericData}
        rowActions={(row) => <button type="button">View {row.deal}</button>}
      />
    </div>
  </div>
);

const rowActionsInScroller = (width: 1280 | 375): Story => ({
  name: `Row actions in a non-positioned scroller · ${width} px`,
  parameters: {
    ...storyViewport(width),
    // AIN-452 AC4: this harness reproduces a consumer's own unmarked scroller on purpose (AIN-361).
    // The scroller isn't an XDS component, so the clip check's scroll-region rule doesn't apply.
    allowClip:
      'Deliberate consumer-owned overflow-x:auto wrapper (AIN-361 regression harness); not an XDS scroll region',
  },
  render: () => <NarrowScrollerWithRowActions />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    const c = within(canvasElement);
    // AC2: the actions column keeps its accessible name.
    await expect(c.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    // The wrapper really is narrower than the table, so it scrolls.
    const scroller = c.getByTestId('scroller');
    await expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    // AC1: the hidden label doesn't escape the wrapper and widen the document.
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
});

export const RowActionsInScroller1280 = rowActionsInScroller(1280);
export const RowActionsInScroller375 = rowActionsInScroller(375);

/* ---------------------------------------------------------------------------
 * AIN-372: non-stacked tables at phone width. A table that is wider than the
 * viewport scrolls inside a named region (role="region", named by the caption)
 * that joins the tab order (tabindex="0") while it overflows, instead of widening the page (WCAG
 * 1.4.10). Headers, aria-sort and caption focus are unchanged, and amounts in
 * right-aligned cells never wrap mid-value. Illustrative fixtures only.
 * ------------------------------------------------------------------------- */

type LedgerRow = {
  id: string;
  treaty: string;
  layer: string;
  cededPremium: string;
  retention: string;
  limit: string;
};

const ledgerRows: LedgerRow[] = [
  {
    id: 'TR-2027-014',
    treaty: 'Property cat XoL',
    layer: '2nd layer',
    cededPremium: 'USD 1,240,000.00',
    retention: 'USD 25,000,000.00',
    limit: 'USD 50,000,000.00',
  },
  {
    id: 'TR-2027-021',
    treaty: 'Casualty quota share',
    layer: '30% cession',
    cededPremium: 'USD 450,200.00',
    retention: 'USD 0.00',
    limit: 'USD 10,000,000.00',
  },
];

const ledgerColumns: DataTableColumn<LedgerRow>[] = [
  { key: 'id', header: 'Treaty ID' },
  { key: 'treaty', header: 'Treaty' },
  { key: 'layer', header: 'Layer' },
  { key: 'cededPremium', header: 'Ceded premium', align: 'right' },
  { key: 'retention', header: 'Retention', align: 'right' },
  { key: 'limit', header: 'Limit', align: 'right' },
];

type ScrollWidth = 390 | 1280;

const NonStackedTables = () => {
  const [sort, setSort] = useState<'ascending' | 'descending'>('descending');
  const columns = submissionColumns.map((col) =>
    col.key === 'updated'
      ? {
          ...col,
          sort,
          onSort: () => setSort((s) => (s === 'descending' ? 'ascending' : 'descending')),
        }
      : col,
  );
  return (
    <div style={{ display: 'grid', gap: 24 }}>
      <DataTable<SubmissionRow>
        columns={columns}
        data={submissions}
        caption="Submissions, sorted by last updated"
        rowKey={(row) => row.id}
      />
      <DataTable<LedgerRow>
        columns={ledgerColumns}
        data={ledgerRows}
        caption="Treaty ledger, amounts in USD"
        rowKey={(row) => row.id}
      />
    </div>
  );
};

const nonStacked = (theme: XdsThemeName, width: ScrollWidth): Story => ({
  name: `Non-stacked scroll region · ${theme} · ${width} px`,
  decorators: themed(theme),
  parameters: storyViewport(width),
  render: () => <NonStackedTables />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    const c = within(canvasElement);
    const submissionsRegion = c.getByRole('region', {
      name: 'Submissions, sorted by last updated',
    });
    const ledgerRegion = c.getByRole('region', { name: 'Treaty ledger, amounts in USD' });
    for (const region of [submissionsRegion, ledgerRegion]) {
      await expect(within(region).getByRole('table')).toBeInTheDocument();
      // At phone width the table is wider than its region, so the region scrolls.
      if (width < 600) await expect(region.scrollWidth).toBeGreaterThan(region.clientWidth);
      // AC2: a region that scrolls is in the tab order; one that fits adds no tab stop.
      if (region.scrollWidth > region.clientWidth) {
        await waitFor(() => expect(region).toHaveAttribute('tabindex', '0'));
      } else {
        await expect(region).not.toHaveAttribute('tabindex');
      }
    }
    // AC2: the page itself never scrolls sideways.
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
    // AC1: headers, aria-sort and the sort button still work.
    const header = within(submissionsRegion).getByRole('columnheader', { name: /Last updated/ });
    await expect(header).toHaveAttribute('aria-sort', 'descending');
    await userEvent.click(within(header).getByRole('button', { name: /Last updated/ }));
    await expect(header).toHaveAttribute('aria-sort', 'ascending');
    // Keyboard: at phone width Tab reaches the region, then the controls inside it.
    if (width < 600) {
      (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
      await userEvent.tab();
      await expect(submissionsRegion).toHaveFocus();
      await userEvent.tab();
      await expect(
        within(submissionsRegion).getByRole('button', { name: /Last updated/ }),
      ).toHaveFocus();
    }
    // AC3: amounts sit on one line, never wrapped mid-value.
    const amount = within(ledgerRegion).getByText('USD 25,000,000.00');
    await expect(getComputedStyle(amount).whiteSpace).toBe('nowrap');
    const range = canvasElement.ownerDocument.createRange();
    range.selectNodeContents(amount);
    await expect(range.getClientRects()).toHaveLength(1);
  },
});

export const NonStackedDark390 = nonStacked('dark', 390);
export const NonStackedLight390 = nonStacked('light', 390);
export const NonStackedDark1280 = nonStacked('dark', 1280);
export const NonStackedLight1280 = nonStacked('light', 1280);

const legacyAt = (width: ScrollWidth): Story => ({
  ...LegacyRows,
  name: `Legacy rows in scroll region · ${width} px`,
  parameters: storyViewport(width),
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    const c = within(canvasElement);
    const region = c.getByRole('region', { name: 'Contracts' });
    if (width < 600) {
      await expect(region.scrollWidth).toBeGreaterThan(region.clientWidth);
      await waitFor(() => expect(region).toHaveAttribute('tabindex', '0'));
    }
    const doc = canvasElement.ownerDocument.documentElement;
    await expect(doc.scrollWidth).toBeLessThanOrEqual(doc.clientWidth);
  },
});

export const LegacyRows390 = legacyAt(390);
export const LegacyRows1280 = legacyAt(1280);

/**
 * AIN-372 review check 1: when the focused region stops overflowing (a rotate or a resize of
 * its container), it keeps its tab stop until it loses focus, so focus never drops silently to
 * <body>. After blur, a region that fits has no tab stop again.
 */
export const RegionKeepsFocusWhenOverflowEnds: Story = {
  name: 'Scroll region keeps focus when overflow ends · 390 px',
  parameters: storyViewport(390),
  render: () => (
    <div data-testid="resizable-container" style={{ width: 360 }}>
      <DataTable<LedgerRow>
        columns={ledgerColumns}
        data={ledgerRows}
        caption="Treaty ledger, amounts in USD"
        rowKey={(row) => row.id}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(390);
    const c = within(canvasElement);
    const region = c.getByRole('region', { name: 'Treaty ledger, amounts in USD' });
    await waitFor(() => expect(region).toHaveAttribute('tabindex', '0'));
    region.focus();
    await expect(region).toHaveFocus();
    // Widen the container (as a rotate to landscape would) so the table fits.
    const container = c.getByTestId('resizable-container');
    container.style.width = '1600px';
    await waitFor(() => expect(region).toHaveAttribute('data-xds-scroll-region', ''));
    await expect(region.scrollWidth).toBeLessThanOrEqual(region.clientWidth);
    // Still focused and still in the tab order: focus did not fall to <body>.
    await expect(region).toHaveFocus();
    await expect(region).toHaveAttribute('tabindex', '0');
    // Once focus leaves, a region that fits drops its tab stop.
    region.blur();
    await waitFor(() => expect(region).not.toHaveAttribute('tabindex'));
    container.style.width = '360px';
    await waitFor(() => expect(region).toHaveAttribute('tabindex', '0'));
  },
};

/* ---------------------------------------------------------------------------
 * AIN-393: pair selection (From / To radio columns) and group-break rows, for
 * comparing two submission versions (AIN-254 version history). Each column is
 * one native radio group sharing a `name`: one tab stop per column, arrow keys
 * move within it. Non-selectable rows (an abandoned version) show a dashed,
 * aria-hidden marker and a visually hidden reason. Illustrative fixtures only.
 * ------------------------------------------------------------------------- */

type VersionRow = {
  id: string;
  version: string;
  savedBy: string;
  savedAt: string;
  change: string;
  template: string;
  abandoned?: boolean;
};

const versions: VersionRow[] = [
  {
    id: 'v6',
    version: 'v6',
    savedBy: 'A. Okafor (underwriter)',
    savedAt: '28 Nov 2026',
    change: 'Deductible 25,000 → 50,000 USD',
    template: 'Property v2',
  },
  {
    id: 'v5',
    version: 'v5',
    savedBy: 'AI proposal, accepted by A. Okafor',
    savedAt: '27 Nov 2026',
    change: 'Added Location 2 › Building 1',
    template: 'Property v2',
  },
  {
    id: 'v4',
    version: 'v4',
    savedBy: 'J. Reyes (broker)',
    savedAt: '26 Nov 2026',
    change: 'Re-keyed onto template v2',
    template: 'Property v2',
  },
  {
    id: 'v3',
    version: 'v3',
    savedBy: 'J. Reyes (broker)',
    savedAt: '25 Nov 2026',
    change: 'Draft abandoned',
    template: 'Property v1',
    abandoned: true,
  },
  {
    id: 'v2',
    version: 'v2',
    savedBy: 'J. Reyes (broker)',
    savedAt: '24 Nov 2026',
    change: 'Building limit 2,000,000 USD',
    template: 'Property v1',
  },
  {
    id: 'v1',
    version: 'v1',
    savedBy: 'J. Reyes (broker)',
    savedAt: '23 Nov 2026',
    change: 'Submitted',
    template: 'Property v1',
  },
];

const versionColumns: DataTableColumn<VersionRow>[] = [
  { key: 'version', header: 'Version' },
  { key: 'savedBy', header: 'Saved by' },
  { key: 'savedAt', header: 'Saved' },
  { key: 'change', header: 'What changed' },
];

/** The template changed between v3 and v4, so a seam row sits before v4 (rows are newest first). */
const formSeam = (row: VersionRow) =>
  row.id === 'v4' ? 'Form changed: template Property v1 → Property v2' : null;

const PairTable = ({
  initial = {},
  divider = true,
  loading = false,
  grouped = false,
  stacked = false as boolean | 'always',
}: {
  grouped?: boolean;
  initial?: { fromId?: string; toId?: string };
  divider?: boolean;
  loading?: boolean;
  stacked?: boolean | 'always';
}) => {
  const [pair, setPair] = useState(initial);
  const same = pair.fromId !== undefined && pair.fromId === pair.toId;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <button type="button">Before the table</button>
      <DataTable<VersionRow>
        columns={versionColumns}
        columnGroups={
          grouped
            ? [
                {
                  key: 'history',
                  header: 'Version history',
                  columns: ['version', 'savedBy'],
                  footer: 'Saved versions',
                },
                {
                  key: 'change',
                  header: 'Change details',
                  columns: ['savedAt', 'change'],
                  footer: 'Newest first',
                },
              ]
            : undefined
        }
        data={versions}
        caption="Submission SUB-10482 versions, newest first"
        rowKey={(row) => row.id}
        rowTone={(row) => (row.abandoned ? 'muted' : 'default')}
        loading={loading}
        skeletonRows={loading ? 4 : undefined}
        stacked={stacked}
        rowDividerBefore={divider ? formSeam : undefined}
        pairSelection={{
          ...pair,
          onChange: setPair,
          rowLabel: (row) => row.version,
          isSelectable: (row) =>
            row.abandoned ? { selectable: false, reason: 'abandoned draft, not comparable' } : true,
          legend: 'Choose two versions to compare',
        }}
      />
      <p data-testid="pair">
        From: {pair.fromId ?? 'none'} · To: {pair.toId ?? 'none'}
        {same ? ' · Pick two different versions to compare.' : ''}
      </p>
      <button type="button">After the table</button>
    </div>
  );
};

const radios = (root: HTMLElement, side: 'from' | 'to') =>
  Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"]')).filter((input) =>
    input.getAttribute('aria-label')?.startsWith(`Compare ${side} `),
  );

/** None selected. Covers names, one tab stop per column, and arrow keys skipping the divider and v3. */
export const PairSelectionNone: Story = {
  name: 'Pair selection · none selected · 1280 px',
  parameters: storyViewport(1280),
  render: () => <PairTable />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await expect(c.getByRole('columnheader', { name: 'From' })).toBeInTheDocument();
    await expect(c.getByRole('columnheader', { name: 'To' })).toBeInTheDocument();
    // Accessible names include the row identifier; v3 is abandoned and has no radios.
    const from = radios(canvasElement, 'from');
    const to = radios(canvasElement, 'to');
    await expect(from.map((r) => r.getAttribute('aria-label'))).toEqual([
      'Compare from v6',
      'Compare from v5',
      'Compare from v4',
      'Compare from v2',
      'Compare from v1',
    ]);
    await expect(to).toHaveLength(5);
    await expect(new Set(from.map((r) => r.name)).size).toBe(1);
    await expect(new Set(to.map((r) => r.name)).size).toBe(1);
    await expect(from[0].name).not.toBe(to[0].name);
    // The legend is a real id inside the table.
    const describedBy = from[0].getAttribute('aria-describedby') as string;
    await expect(canvasElement.ownerDocument.getElementById(describedBy)).toHaveTextContent(
      'Choose two versions to compare',
    );
    // One tab stop per column comes from the browser's native radio-group handling (one shared
    // name per column, no tabindex overrides). user-event's tab() doesn't model radio groups, so
    // real Tab order is checked with a native keyboard in the AIN-393 evidence run.
    await expect([...from, ...to].some((r) => r.hasAttribute('tabindex'))).toBe(false);
    // Arrow keys move within the From column: v6 → v5 → v4 → (skips the divider and v3) → v2.
    await userEvent.click(from[0]);
    await expect(c.getByTestId('pair')).toHaveTextContent('From: v6 · To: none');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    await expect(from[3]).toHaveFocus();
    await expect(from[3]).toBeChecked();
    await expect(c.getByTestId('pair')).toHaveTextContent('From: v2 · To: none');
    // The To column is untouched by arrow keys in From.
    await expect(to.every((r) => !r.checked)).toBe(true);
  },
};

/** Integration regression: pair columns, grouped headings/footers and a form seam coexist. */
export const PairSelectionColumnGroups: Story = {
  render: () => <PairTable grouped stacked />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const table = c.getByRole('table');
    await expect(table.querySelector('colgroup')).toHaveAttribute('span', '2');
    const groupHeader = c.getByText('Version history', { selector: 'th' });
    await expect(groupHeader).toHaveAttribute('colspan', '2');
    await expect(c.getByText('Saved versions', { selector: 'td' })).toHaveAttribute('colspan', '2');
    await expect(
      c.getByText('Form changed: template Property v1 → Property v2').closest('td'),
    ).toHaveAttribute('colspan', '6');
    await userEvent.click(c.getByRole('radio', { name: 'Compare from v2' }));
    await userEvent.click(c.getByRole('radio', { name: 'Compare to v6' }));
    await expect(c.getByTestId('pair')).toHaveTextContent('From: v2 · To: v6');
    await expect(c.getByRole('radio', { name: 'Compare from v2' })).toBeChecked();
    await expect(c.getByRole('radio', { name: 'Compare to v6' })).toBeChecked();
  },
};

/** From only. */
export const PairSelectionFromOnly: Story = {
  name: 'Pair selection · From only · 1280 px',
  parameters: storyViewport(1280),
  render: () => <PairTable initial={{ fromId: 'v2' }} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await expect(c.getByRole('radio', { name: 'Compare from v2' })).toBeChecked();
    await expect(radios(canvasElement, 'to').every((r) => !r.checked)).toBe(true);
    await expect(canvasElement.querySelectorAll('tr[data-xds-pair="selected"]')).toHaveLength(1);
  },
};

/** Both selected, with the form-change seam row. Covers the divider's shape and the tint. */
export const PairSelectionBoth: Story = {
  name: 'Pair selection · both selected, form seam · 1280 px',
  parameters: storyViewport(1280),
  render: () => <PairTable initial={{ fromId: 'v2', toId: 'v5' }} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await expect(c.getByRole('radio', { name: 'Compare from v2' })).toBeChecked();
    await expect(c.getByRole('radio', { name: 'Compare to v5' })).toBeChecked();
    const selected = canvasElement.querySelectorAll('tr[data-xds-pair="selected"]');
    await expect(selected).toHaveLength(2);
    await expect(getComputedStyle(selected[0]).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    // The divider is one row with one cell spanning every column (2 pair + 4 data columns).
    const dividers = canvasElement.querySelectorAll<HTMLTableRowElement>(
      'tr[data-xds-row-divider]',
    );
    await expect(dividers).toHaveLength(1);
    const cell = dividers[0].cells[0];
    await expect(dividers[0].cells).toHaveLength(1);
    await expect(cell.colSpan).toBe(6);
    await expect(cell).toHaveTextContent('Form changed: template Property v1 → Property v2');
    await expect(dividers[0].querySelector('input, button, a, [tabindex]')).toBeNull();
    // The divider sits directly before v4.
    await expect(dividers[0].nextElementSibling).toHaveTextContent('v4');
    // Header and data rows still have 6 cells each.
    const headerCells = canvasElement.querySelectorAll('thead th');
    await expect(headerCells).toHaveLength(6);
  },
};

/** The same row in both columns is allowed; the consumer says why Compare is unavailable. */
export const PairSelectionSameRow: Story = {
  name: 'Pair selection · same row in both columns · 1280 px',
  parameters: storyViewport(1280),
  render: () => <PairTable initial={{ fromId: 'v4', toId: 'v4' }} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await expect(c.getByRole('radio', { name: 'Compare from v4' })).toBeChecked();
    await expect(c.getByRole('radio', { name: 'Compare to v4' })).toBeChecked();
    await expect(c.getByTestId('pair')).toHaveTextContent(
      'Pick two different versions to compare.',
    );
  },
};

/** Non-selectable row: dashed aria-hidden markers, a hidden reason, and no radios. */
export const PairSelectionNotSelectable: Story = {
  name: 'Pair selection · non-selectable row · 1280 px',
  parameters: storyViewport(1280),
  render: () => <PairTable initial={{ fromId: 'v2', toId: 'v5' }} divider={false} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    const row = c.getByRole('cell', { name: 'v3' }).closest('tr') as HTMLTableRowElement;
    await expect(row.querySelector('input')).toBeNull();
    await expect(row.querySelectorAll('[aria-hidden="true"]')).toHaveLength(2);
    await expect(row.cells[0]).toHaveTextContent('v3: abandoned draft, not comparable');
    // The row stays readable (muted tone, not hidden).
    await expect(row).toHaveAttribute('data-xds-row-tone', 'muted');
    await expect(canvasElement.querySelectorAll('tr[data-xds-row-divider]')).toHaveLength(0);
  },
};

/** Loading: the skeleton draws solid skeleton discs, never the dashed "not selectable" ring (Design 11522 D2). */
export const PairSelectionLoading: Story = {
  name: 'Pair selection · loading skeleton · 1280 px',
  parameters: storyViewport(1280),
  render: () => <PairTable loading />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const table = canvasElement.querySelector('table') as HTMLTableElement;
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.querySelectorAll('input')).toHaveLength(0);
    const firstRow = table.querySelector('tbody tr') as HTMLTableRowElement;
    await expect(firstRow.cells).toHaveLength(6);
    // Each pair cell holds one skeleton disc: filled, with no dashed border.
    const discs = firstRow.querySelectorAll<HTMLElement>('[data-xds-pair-skeleton]');
    await expect(discs).toHaveLength(2);
    for (const disc of Array.from(discs)) {
      await expect(disc).toHaveAttribute('aria-hidden', 'true');
      await expect(getComputedStyle(disc).borderTopStyle).not.toBe('dashed');
      await expect(getComputedStyle(disc).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    }
  },
};

const pairStacked = (theme: XdsThemeName, width: 375 | 768 | 1280): Story => ({
  name: `Pair selection · ${theme} · ${width} px`,
  decorators: themed(theme),
  parameters: storyViewport(width),
  render: () => <PairTable initial={{ fromId: 'v2', toId: 'v5' }} stacked />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    const from = radios(canvasElement, 'from');
    // Targets: ≥ 24 px at desktop, 44 px at ≤ 1023 px or on touch.
    const target = (from[0].parentElement as HTMLElement).getBoundingClientRect();
    const min = width <= 1023 ? 44 : 24;
    await expect(target.width).toBeGreaterThanOrEqual(min);
    await expect(target.height).toBeGreaterThanOrEqual(min);
    // Stacked below 600 px; never widens the page.
    // The first data cell (the pair cells sit inline on the card's first line when stacked).
    const firstCell = canvasElement.querySelector(
      'tbody td:not([data-xds-pair-cell])',
    ) as HTMLElement;
    await expect(getComputedStyle(firstCell).display).toBe(width < 600 ? 'block' : 'table-cell');
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    if (width < 600) {
      // Design 11522 D1: "From ○   To ○" share the card's first line. Each label + radio is
      // one 44 × 44 target, at least 8 px apart, and the version cell follows underneath.
      const to = radios(canvasElement, 'to');
      for (let i = 0; i < from.length; i += 1) {
        const a = (
          from[i].closest('[data-xds-pair-target]') as HTMLElement
        ).getBoundingClientRect();
        const b = (to[i].closest('[data-xds-pair-target]') as HTMLElement).getBoundingClientRect();
        await expect(Math.abs(a.top - b.top)).toBeLessThan(1);
        await expect(b.left - a.right).toBeGreaterThanOrEqual(8);
        await expect(a.height).toBeGreaterThanOrEqual(44);
        await expect(b.width).toBeGreaterThanOrEqual(44);
        const versionCell = (from[i].closest('tr') as HTMLTableRowElement).cells[2];
        await expect(versionCell.getBoundingClientRect().top).toBeGreaterThanOrEqual(a.bottom - 1);
      }
      // Visible labels, decorative to AT; the accessible names are unchanged.
      const label = from[0].closest('label')?.querySelector('[data-xds-pair-label]') as HTMLElement;
      await expect(label).toHaveTextContent('From');
      await expect(label).toHaveAttribute('aria-hidden', 'true');
      await expect(getComputedStyle(label).display).not.toBe('none');
      await expect(from[0]).toHaveAccessibleName('Compare from v6');
      // The abandoned v3 card keeps the same first line, with dashed markers.
      const v3 = within(canvasElement)
        .getByRole('cell', { name: 'v3' })
        .closest('tr') as HTMLTableRowElement;
      const markers = v3.querySelectorAll<HTMLElement>('[data-xds-pair-target]');
      await expect(markers).toHaveLength(2);
      const m0 = markers[0].getBoundingClientRect();
      const m1 = markers[1].getBoundingClientRect();
      await expect(Math.abs(m0.top - m1.top)).toBeLessThan(1);
      await expect(m0.height).toBeGreaterThanOrEqual(44);
    }
  },
});

export const PairSelectionLight375 = pairStacked('light', 375);
export const PairSelectionLight768 = pairStacked('light', 768);
export const PairSelectionDark1280 = pairStacked('dark', 1280);
export const PairSelectionDark375 = pairStacked('dark', 375);

/* ---------------------------------------------------------------------------
 * AIN-451 (for AIN-345): open pipeline premium ledger. One row per currency
 * (`th scope="row"`), two basis column groups (`th scope="colgroup"` plus
 * `<colgroup>`), group footers in `<tfoot>`, a cell that spans a whole basis
 * with words instead of a dash, and a neutral `highlight` row tone for the row
 * that just changed. Amounts are exact decimal strings formatted upstream, never
 * float maths. Illustrative fixtures only, not live data.
 * ------------------------------------------------------------------------- */

type PremiumLedgerRow = {
  currency: string;
  submittedCount?: number;
  submittedPremium?: string;
  pricedCount?: number;
  pricedPremium?: string;
  changed?: boolean;
};

const premiumLedgerRows: PremiumLedgerRow[] = [
  {
    currency: 'USD',
    submittedCount: 4,
    submittedPremium: '1,240,000.00',
    pricedCount: 3,
    pricedPremium: '986,512.40',
  },
  {
    currency: 'EUR',
    submittedCount: 2,
    submittedPremium: '310,250.00',
    pricedCount: 1,
    pricedPremium: '148,900.75',
    changed: true,
  },
  { currency: 'GBP', submittedCount: 1, submittedPremium: '75,000.00' },
];

const NO_OPEN = 'No open submissions';

const premiumLedgerColumns: DataTableColumn<PremiumLedgerRow>[] = [
  { key: 'currency', header: 'Currency', rowHeader: true, skeletonWidth: '40%' },
  {
    key: 'submittedCount',
    header: 'Submissions',
    align: 'right',
    render: (row) => (row.submittedCount === undefined ? NO_OPEN : row.submittedCount),
    colSpan: (row) => (row.submittedCount === undefined ? 2 : undefined),
    skeletonWidth: '30%',
  },
  {
    key: 'submittedPremium',
    header: 'Premium',
    align: 'right',
    render: (row) => row.submittedPremium,
  },
  {
    key: 'pricedCount',
    header: 'Submissions',
    align: 'right',
    render: (row) => (row.pricedCount === undefined ? NO_OPEN : row.pricedCount),
    colSpan: (row) => (row.pricedCount === undefined ? 2 : undefined),
    skeletonWidth: '30%',
  },
  {
    key: 'pricedPremium',
    header: 'Premium',
    align: 'right',
    render: (row) => row.pricedPremium,
  },
];

const premiumLedgerGroups = [
  {
    key: 'submitted',
    header: "Not priced yet · broker's submitted figure",
    label: 'Not priced yet',
    columns: ['submittedCount', 'submittedPremium'],
    footer: 'Excludes 2 closed: 1 declined, 1 approved',
  },
  {
    key: 'priced',
    header: 'Priced · our latest pricing version',
    label: 'Priced',
    columns: ['pricedCount', 'pricedPremium'],
    footer: 'Excludes 1 closed: 1 declined',
  },
];

const PremiumLedger = ({
  statusLine = true,
  ...props
}: Partial<DataTableGenericProps<PremiumLedgerRow>> & { statusLine?: boolean }) => (
  <div>
    {statusLine ? (
      <p role="status" style={{ margin: '0 0 8px', fontSize: 14 }}>
        EUR updated: SUB-10477 was declined and left the pipeline premium.
      </p>
    ) : null}
    <DataTable<PremiumLedgerRow>
      columns={premiumLedgerColumns}
      columnGroups={premiumLedgerGroups}
      data={premiumLedgerRows}
      caption="Open pipeline premium by currency and basis"
      rowKey={(row) => row.currency}
      rowTone={(row) => (row.changed ? 'highlight' : 'default')}
      stacked
      {...props}
    />
  </div>
);

/** The `th scope="colgroup"` header that covers each column of the table, from its `<colgroup>`s. */
function groupHeadersByColumn(table: HTMLTableElement): (HTMLElement | null)[] {
  const groupRow = table.querySelector('thead > tr') as HTMLTableRowElement;
  const byColumn: (HTMLElement | null)[] = [];
  for (const cell of Array.from(groupRow.cells)) {
    const header = cell.tagName === 'TH' && cell.getAttribute('scope') === 'colgroup' ? cell : null;
    for (let i = 0; i < cell.colSpan; i++) byColumn.push(header);
  }
  return byColumn;
}

async function expectLedgerStructure(table: HTMLTableElement) {
  // <colgroup> spans match the grouped header row: currency, basis 1, basis 2.
  const colgroups = Array.from(table.querySelectorAll(':scope > colgroup'));
  await expect(colgroups.map((c) => (c as HTMLTableColElement).span)).toEqual([1, 2, 2]);
  const groupHeaders = table.querySelectorAll('thead th[scope="colgroup"]');
  await expect(groupHeaders).toHaveLength(2);
  await expect(groupHeaders[0]).toHaveTextContent("Not priced yet · broker's submitted figure");
  await expect(groupHeaders[1]).toHaveTextContent('Priced · our latest pricing version');
  // No empty header cells: the spacer over the currency column is a td.
  for (const th of Array.from(table.querySelectorAll('th'))) {
    await expect((th.textContent ?? '').trim().length).toBeGreaterThan(0);
  }
  // Currency is the row header.
  const rowHeaders = Array.from(table.querySelectorAll('tbody th[scope="row"]'));
  await expect(rowHeaders.map((th) => th.textContent)).toEqual(['USD', 'EUR', 'GBP']);
  // Each data cell resolves to exactly one group header (spanned cells too).
  const byColumn = groupHeadersByColumn(table);
  for (const row of Array.from(table.querySelectorAll('tbody tr')) as HTMLTableRowElement[]) {
    let column = 0;
    for (const cell of Array.from(row.cells)) {
      if (cell.tagName === 'TD') {
        const covered = new Set(byColumn.slice(column, column + cell.colSpan));
        await expect(covered.size).toBe(1);
        await expect([...covered][0]).not.toBeNull();
      }
      column += cell.colSpan;
    }
    await expect(column).toBe(5);
  }
  // GBP has nothing priced: words across both cells of the basis, never a dash.
  const gbp = rowHeaders[2].closest('tr') as HTMLTableRowElement;
  const spanned = gbp.cells[gbp.cells.length - 1];
  await expect(spanned).toHaveAttribute('colspan', '2');
  await expect(spanned).toHaveTextContent(NO_OPEN);
  await expect(gbp).not.toHaveTextContent('—');
  // The changed row is highlighted, and a status line says what changed.
  const eur = rowHeaders[1].closest('tr') as HTMLElement;
  await expect(eur).toHaveAttribute('data-xds-row-tone', 'highlight');
  await expect(within(table.ownerDocument.body).getByRole('status')).toHaveTextContent(
    'EUR updated',
  );
  // Group footers sit in <tfoot>, one per basis.
  const footers = Array.from(table.querySelectorAll('tfoot td')).filter(
    (td) => (td.textContent ?? '').trim() !== '',
  );
  await expect(footers.map((td) => td.textContent)).toEqual([
    'Excludes 2 closed: 1 declined, 1 approved',
    'Excludes 1 closed: 1 declined',
  ]);
}

/**
 * Design Review 11684 must-fix 1: the first cell of every group after the first carries a
 * 1 px rule on its inline start, in every row (group head, column heads, body, footer,
 * skeleton). In the stacked layout the rule is off. Returns the number of rows checked.
 */
async function expectGroupRule(
  table: HTMLTableElement,
  boundaryColumn: number,
  stackedNow: boolean,
) {
  const rows = Array.from(
    table.querySelectorAll('thead tr, tbody tr, tfoot tr'),
  ) as HTMLTableRowElement[];
  let checked = 0;
  for (const row of rows) {
    if (row.cells.length === 1) continue; // full-width state row (empty text, loading line)
    let column = 0;
    for (const cell of Array.from(row.cells)) {
      if (column === boundaryColumn) {
        await expect(cell).toHaveAttribute('data-xds-group-start');
        await expect(getComputedStyle(cell).borderInlineStartWidth).toBe(
          stackedNow ? '0px' : '1px',
        );
        checked += 1;
      } else {
        await expect(cell).not.toHaveAttribute('data-xds-group-start');
      }
      column += cell.colSpan;
    }
  }
  return checked;
}

/**
 * Design Review 11684 must-fix 2: group heads and footers align with their figures. When
 * stacked, the head row is visually hidden and the visible footers read left to right.
 */
async function expectGroupAlign(table: HTMLTableElement, stackedNow: boolean) {
  const footers = Array.from(table.querySelectorAll('tfoot td')).filter((td) =>
    (td.textContent ?? '').trim(),
  );
  await expect(footers.length).toBeGreaterThan(0);
  for (const cell of footers)
    await expect(getComputedStyle(cell).textAlign).toBe(stackedNow ? 'left' : 'right');
  if (stackedNow) return;
  for (const head of Array.from(table.querySelectorAll('thead th[scope="colgroup"]')))
    await expect(getComputedStyle(head).textAlign).toBe('right');
}

const premiumLedgerAt = (theme: XdsThemeName, width: 1280 | 375): Story => ({
  name: `Premium ledger (grouped) · ${theme} · ${width} px`,
  decorators: themed(theme),
  parameters: storyViewport(width),
  render: () => <PremiumLedger />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    const table = within(canvasElement).getByRole('table', {
      name: 'Open pipeline premium by currency and basis',
    }) as HTMLTableElement;
    await expectLedgerStructure(table);
    const firstAmount = table.querySelector('tbody td') as HTMLElement;
    await expect(getComputedStyle(firstAmount).display).toBe(width < 600 ? 'block' : 'table-cell');
    if (width < 600) {
      // Stacked: each field is labelled "group · column"; a whole-basis span by its group.
      await expect(firstAmount).toHaveAttribute('data-label', 'Not priced yet · Submissions');
      const gbp = table.querySelectorAll('tbody tr')[2] as HTMLTableRowElement;
      await expect(gbp.cells[gbp.cells.length - 1]).toHaveAttribute('data-label', 'Priced');
    }
    // Rule at column 3 (first Priced column) in 2 head rows, 3 body rows and the footer.
    await expect(await expectGroupRule(table, 3, width < 600)).toBe(6);
    // Every grouped column is right-aligned, so heads and footers default to right;
    // the stacked layout reads left to right.
    await expectGroupAlign(table, width < 600);
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  },
});

export const PremiumLedgerDark1280 = premiumLedgerAt('dark', 1280);
export const PremiumLedgerLight1280 = premiumLedgerAt('light', 1280);
export const PremiumLedgerDark375 = premiumLedgerAt('dark', 375);
export const PremiumLedgerLight375 = premiumLedgerAt('light', 375);

/** Loading: skeleton rows with `aria-busy`; group footers are left out until rows load. */
export const PremiumLedgerLoading: Story = {
  name: 'Premium ledger (grouped) · loading',
  decorators: themed('dark'),
  parameters: storyViewport(1280),
  render: () => (
    <PremiumLedger
      data={[]}
      loading
      skeletonRows={3}
      loadingLabel="Loading pipeline premium"
      statusLine={false}
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const table = canvasElement.querySelector('table') as HTMLTableElement;
    await expect(table).toHaveAttribute('aria-busy', 'true');
    await expect(table.querySelectorAll('tbody tr')).toHaveLength(3);
    await expect(table.querySelectorAll('thead th[scope="colgroup"]')).toHaveLength(2);
    await expect(table.querySelector('tfoot')).toBeNull();
    // No "what changed" line while loading (Design Review 11684 nit).
    await expect(canvasElement.querySelector('[role="status"]')).toBeNull();
    // The group rule runs through the skeleton rows too: 2 head rows + 3 skeleton rows.
    await expect(await expectGroupRule(table, 3, false)).toBe(5);
  },
};

/** Empty: the grouped headers stay, and the empty text spans every column. */
export const PremiumLedgerEmpty: Story = {
  name: 'Premium ledger (grouped) · empty',
  decorators: themed('light'),
  parameters: storyViewport(1280),
  render: () => (
    <PremiumLedger data={[]} emptyText="No open submissions in any currency" statusLine={false} />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const table = canvasElement.querySelector('table') as HTMLTableElement;
    const cell = table.querySelector('tbody td') as HTMLTableCellElement;
    await expect(cell).toHaveTextContent('No open submissions in any currency');
    await expect(cell.colSpan).toBe(5);
    await expect(table.querySelectorAll('thead th[scope="colgroup"]')).toHaveLength(2);
    // No "what changed" line when nothing is open (Design Review 11684 nit).
    await expect(canvasElement.querySelector('[role="status"]')).toBeNull();
  },
};

/* ---------------------------------------------------------------------------
 * AIN-451 (Design Review 11684 must-fix 2): the approved AIN-345 composition.
 * One right-aligned cell per basis: the amount with its ISO code, and the count
 * on a second line. Absent cells use the AIN-345 README wording. The group head
 * and footer default to right-aligned because every column in each group is.
 * Illustrative fixtures only; amounts are exact strings formatted upstream.
 * ------------------------------------------------------------------------- */

type BasisCell = { premium: string; count: number };
type ComposedLedgerRow = { currency: string; submitted?: BasisCell; priced?: BasisCell };

const composedLedgerRows: ComposedLedgerRow[] = [
  {
    currency: 'USD',
    priced: { premium: 'USD 12,750,000.00', count: 2 },
  },
  {
    currency: 'EUR',
    submitted: { premium: 'EUR 1,240,000.00', count: 1 },
  },
  {
    currency: 'GBP',
    submitted: { premium: 'GBP 310,250.00', count: 1 },
    priced: { premium: 'GBP 986,512.40', count: 3 },
  },
];

const submissionCount = (n: number) => `${n} ${n === 1 ? 'submission' : 'submissions'}`;

const composedLedgerColumns: DataTableColumn<ComposedLedgerRow>[] = [
  { key: 'currency', header: 'Currency', rowHeader: true, skeletonWidth: '40%' },
  {
    key: 'submitted',
    header: 'Premium',
    align: 'right',
    render: (row) => row.submitted?.premium ?? `No ${row.currency} awaiting pricing`,
    secondary: (row) => (row.submitted ? submissionCount(row.submitted.count) : undefined),
  },
  {
    key: 'priced',
    header: 'Premium',
    align: 'right',
    render: (row) => row.priced?.premium ?? `No ${row.currency} priced yet`,
    secondary: (row) => (row.priced ? submissionCount(row.priced.count) : undefined),
  },
];

const composedLedgerGroups = [
  {
    key: 'submitted',
    header: "Not priced yet · broker's submitted figure",
    label: 'Not priced yet',
    columns: ['submitted'],
    footer: 'Excludes 1 closed: 1 approved',
  },
  {
    key: 'priced',
    header: 'Priced · our latest pricing version',
    label: 'Priced',
    columns: ['priced'],
    footer: 'Excludes 1 closed: 1 declined',
  },
];

const composedLedgerAt = (theme: XdsThemeName, width: 1280 | 375): Story => ({
  name: `Premium ledger (AIN-345 composition) · ${theme} · ${width} px`,
  decorators: themed(theme),
  parameters: storyViewport(width),
  render: () => (
    <DataTable<ComposedLedgerRow>
      columns={composedLedgerColumns}
      columnGroups={composedLedgerGroups}
      data={composedLedgerRows}
      caption="Open pipeline premium by currency and basis"
      rowKey={(row) => row.currency}
      stacked
    />
  ),
  play: async ({ canvasElement }) => {
    expectStoryViewport(width);
    const table = within(canvasElement).getByRole('table', {
      name: 'Open pipeline premium by currency and basis',
    }) as HTMLTableElement;
    const colgroups = Array.from(table.querySelectorAll(':scope > colgroup'));
    await expect(colgroups.map((c) => (c as HTMLTableColElement).span)).toEqual([1, 1, 1]);
    // Absent cells use the README wording, never a dash or a zero.
    await expect(table).toHaveTextContent('No USD awaiting pricing');
    await expect(table).toHaveTextContent('No EUR priced yet');
    await expect(table).not.toHaveTextContent('—');
    // Rule before the Priced basis in both head rows, 3 body rows and the footer.
    await expect(await expectGroupRule(table, 2, width < 600)).toBe(6);
    await expectGroupAlign(table, width < 600);
    if (width >= 600) {
      // Each group head ends at its amounts' right edge (Gestalt proximity).
      const head = table.querySelectorAll('thead th[scope="colgroup"]')[1] as HTMLElement;
      const amount = table.querySelector('tbody tr td:last-child') as HTMLElement;
      const gap = Math.abs(
        head.getBoundingClientRect().right - amount.getBoundingClientRect().right,
      );
      await expect(gap).toBeLessThanOrEqual(1);
    }
    await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  },
});

export const PremiumLedgerCompositionDark1280 = composedLedgerAt('dark', 1280);
export const PremiumLedgerCompositionLight1280 = composedLedgerAt('light', 1280);
export const PremiumLedgerCompositionDark375 = composedLedgerAt('dark', 375);
export const PremiumLedgerCompositionLight375 = composedLedgerAt('light', 375);

type ClearedValueRow = { field: string; value: string };

const clearedValueColumns: DataTableColumn<ClearedValueRow>[] = [
  { key: 'field', header: 'Field', rowHeader: true, href: (row) => `#${row.field}` },
  { key: 'value', header: 'Your value (cleared)' },
];

const clearedValueRows: ClearedValueRow[] = Array.from({ length: 30 }, (_, index) => ({
  field: `Field ${String(index + 1).padStart(2, '0')}`,
  value: `Entered value ${index + 1}`,
}));

/**
 * AIN-552: a long ledger scrolling inside a Modal body keeps its column heads visible. The
 * heads stick to the Modal body (the nearest scroll container), not to the window.
 */
const stickyHeaderInModalAt = (width: 1280 | 375) => ({
  name: `Sticky header in modal ${width}`,
  parameters: storyViewport(width),
  render: () => (
    <Modal open title="Discard these values?" onClose={() => undefined} width="560px">
      <DataTable<ClearedValueRow>
        columns={clearedValueColumns}
        data={clearedValueRows}
        caption="Values that will be cleared"
        rowKey={(row) => row.field}
        stickyHeader
        stickyOffset={-(spacing.xl - 8)}
        stacked={false}
      />
    </Modal>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    expectStoryViewport(width);
    const table = within(document.body).getByRole('table', {
      name: 'Values that will be cleared',
    }) as HTMLTableElement;
    const head = table.querySelector('thead th') as HTMLElement;
    const links = Array.from(table.querySelectorAll('tbody a')) as HTMLElement[];
    const last = links[links.length - 1] as HTMLElement;
    last.focus();
    last.scrollIntoView({ block: 'nearest' });
    await waitFor(() => {
      // The head is still inside the visible top edge of the scroll container, and the
      // focused row is not hidden behind it (WCAG 2.4.11).
      const headBox = head.getBoundingClientRect();
      const lastBox = last.getBoundingClientRect();
      void canvasElement;
      expect(headBox.bottom).toBeGreaterThan(0);
      expect(lastBox.top).toBeGreaterThanOrEqual(headBox.bottom - 1);
    });
  },
});

export const StickyHeaderInModal1280: Story = stickyHeaderInModalAt(1280);
export const StickyHeaderInModal375: Story = stickyHeaderInModalAt(375);

/* ───────── Row selection (AIN-568): lines to bind on a multi-line quote ───────── */

type QuoteLine = { id: string; line: string; limit: string; premium: string; status: string };
const quoteLines: QuoteLine[] = [
  {
    id: 'L1',
    line: 'Property',
    limit: 'USD 25,000,000',
    premium: 'USD 412,500.00',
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
const quoteColumns: DataTableColumn<QuoteLine>[] = [
  { key: 'line', header: 'Line', rowHeader: true, render: (r) => r.line },
  { key: 'limit', header: 'Limit', align: 'right', render: (r) => r.limit },
  { key: 'premium', header: 'Premium', align: 'right', render: (r) => r.premium },
  { key: 'status', header: 'Status', render: (r) => r.status },
];

function RowSelectionTable(props: {
  initial?: string[];
  loading?: boolean;
  readOnly?: boolean;
  stacked?: boolean | 'always';
}) {
  const [ids, setIds] = useState<string[]>(props.initial ?? []);
  return (
    <DataTable<QuoteLine>
      columns={quoteColumns}
      data={quoteLines}
      rowKey={(r) => r.id}
      caption="Lines on quote v2"
      loading={Boolean(props.loading)}
      skeletonRows={props.loading ? 4 : undefined}
      stacked={props.stacked}
      rowSelection={{
        selectedIds: ids,
        onChange: setIds,
        rowId: (r) => r.id,
        rowLabel: (r) => r.line,
        legend: 'Lines to bind on quote v2',
        selectAllLabel: 'Select all 3 eligible lines',
        readOnly: props.readOnly,
        isSelectable: (r) =>
          r.status === 'Expired'
            ? { selectable: false, reason: 'Quote expired 30 Nov 2026; request a re-quote' }
            : true,
      }}
    />
  );
}

export const RowSelectionNone: Story = {
  name: 'Row selection · none selected · 1280 px',
  parameters: storyViewport(1280),
  render: () => <RowSelectionTable />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    await expect(c.queryAllByRole('checkbox', { checked: true })).toHaveLength(0);
    await expect(c.getByText('0 of 3 selected')).toBeInTheDocument();
  },
};

export const RowSelectionKeyboardAndReason: Story = {
  name: 'Row selection · keyboard, select-all, disabled reason · 1280 px',
  parameters: storyViewport(1280),
  render: () => <RowSelectionTable />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    const first = c.getByRole('checkbox', { name: 'Select Property' });
    first.focus();
    await userEvent.keyboard(' ');
    await expect(first).toBeChecked();
    await expect(c.getByText('1 of 3 selected')).toBeInTheDocument();
    const all = c.getByRole('checkbox', {
      name: 'Select all 3 eligible lines',
    }) as HTMLInputElement;
    await expect(all.indeterminate).toBe(true);
    await userEvent.click(all);
    await expect(all).toBeChecked();
    await expect(c.getByText('3 of 3 selected')).toBeInTheDocument();
    // The expired line is never selected, and its reason is read out with the box.
    const expired = c.getByRole('checkbox', { name: 'Select Political violence' });
    await expect(expired).toBeDisabled();
    await expect(expired).not.toBeChecked();
    await expect(expired).toHaveAccessibleDescription(
      'Quote expired 30 Nov 2026; request a re-quote',
    );
    await userEvent.click(all);
    await expect(c.getByText('0 of 3 selected')).toBeInTheDocument();
  },
};

function StaleSelectionTable() {
  // L4 (expired) and a vanished id are still in selectedIds: neither may render or be emitted.
  const [ids, setIds] = useState<string[]>(['L4', 'GONE', 'L1']);
  const [emitted, setEmitted] = useState<string[]>([]);
  const data = quoteLines.map((r) => (r.id === 'L4' ? { ...r, id: 'L 4/x' } : r));
  return (
    <>
      <DataTable<QuoteLine>
        columns={quoteColumns}
        data={data}
        rowKey={(r) => r.id}
        caption="Lines on quote v2"
        rowSelection={{
          selectedIds: ['L 4/x', ...ids],
          onChange: (next) => {
            setIds(next);
            setEmitted(next);
          },
          rowId: (r) => r.id,
          rowLabel: (r) => r.line,
          legend: 'Lines to bind on quote v2',
          selectAllLabel: 'Select all 3 eligible lines',
          isSelectable: (r) =>
            r.status === 'Expired'
              ? { selectable: false, reason: 'Quote expired 30 Nov 2026; request a re-quote' }
              : true,
        }}
      />
      <output data-testid="emitted">{emitted.join('|')}</output>
    </>
  );
}

export const RowSelectionStaleIneligibleId: Story = {
  name: 'Row selection · stale ineligible ids dropped, id with spaces · 1280 px',
  parameters: storyViewport(1280),
  render: () => <StaleSelectionTable />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    const c = within(canvasElement);
    const expired = c.getByRole('checkbox', { name: 'Select Political violence' });
    await expect(expired).not.toBeChecked();
    await expect(expired).toBeDisabled();
    // Space and slash in the row id must not break the aria-describedby IDREF.
    await expect(expired).toHaveAccessibleDescription(
      'Quote expired 30 Nov 2026; request a re-quote',
    );
    await expect(c.getByText('1 of 3 selected')).toBeInTheDocument();
    await userEvent.click(c.getByRole('checkbox', { name: 'Select Marine cargo' }));
    await expect(c.getByTestId('emitted')).toHaveTextContent('L1|L2');
    await userEvent.click(c.getByRole('checkbox', { name: 'Select all 3 eligible lines' }));
    await expect(c.getByTestId('emitted')).toHaveTextContent('L1|L2|L3');
  },
};

export const RowSelectionLoading: Story = {
  name: 'Row selection · loading · 1280 px',
  parameters: storyViewport(1280),
  render: () => <RowSelectionTable loading />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    await expect(canvasElement.querySelectorAll('tbody input')).toHaveLength(0);
    await expect(
      canvasElement.querySelectorAll('[data-xds-select-skeleton]').length,
    ).toBeGreaterThan(0);
  },
};

export const RowSelectionReadOnly: Story = {
  name: 'Row selection · read-only hides the column · 1280 px',
  parameters: storyViewport(1280),
  render: () => <RowSelectionTable readOnly initial={['L1']} />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(1280);
    await expect(canvasElement.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
  },
};

export const RowSelectionStacked375: Story = {
  name: 'Row selection · stacked · 375 px',
  parameters: storyViewport(375),
  render: () => <RowSelectionTable stacked />,
  play: async ({ canvasElement }) => {
    expectStoryViewport(375);
    const c = within(canvasElement);
    // Select-all stays visible even though the head row is visually hidden when stacked.
    const all = c.getByRole('checkbox', { name: 'Select all 3 eligible lines' });
    await expect(all).toBeVisible();
    const box = c.getByRole('checkbox', { name: 'Select Marine cargo' });
    await userEvent.click(box);
    await expect(box).toBeChecked();
    await expect(box.closest('label')!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  },
};
