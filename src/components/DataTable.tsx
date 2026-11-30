import React, { useEffect, useId, useRef, useState } from 'react';
import styled, { css, keyframes } from 'styled-components';
import { colors, withAlpha } from '../colors.js';
import { radii, spacing, typography } from '../tokens.js';

/**
 * Legacy fixed-shape row used by the original DataTable API.
 * Preserved verbatim so existing callers keep compiling.
 */
export type Row = {
  id: string;
  tranche: string;
  value: string;
  status: string;
  statusVariant?: 'secondary' | 'primary' | 'error';
};

type Align = 'left' | 'right' | 'center';

/**
 * Generic column descriptor for the additive DataTable API.
 */
export type DataTableColumn<T = any> = {
  key: string;
  header: React.ReactNode;
  align?: Align;
  render?: (row: T) => React.ReactNode;
  /**
   * Current sort direction of this column. Sets `aria-sort` on the `th` and shows a
   * ▼/▲ glyph. Without `onSort` the header stays non-interactive (a fixed order).
   */
  sort?: 'ascending' | 'descending';
  /** Makes the header a `<button>` inside the `th`. Set only when the user can change the sort. */
  onSort?: () => void;
  /**
   * Second line under the cell value, e.g. a submission or policy reference. Rendered in
   * the mono label face and muted colour.
   */
  secondary?: (row: T) => React.ReactNode;
  /**
   * Makes this cell's primary value the row's single link. Return `undefined` for no link.
   * The whole row is never a click target.
   */
  href?: (row: T) => string | undefined;
  /** Accessible name for the link when the visible text is not enough (e.g. a missing insured name). */
  linkLabel?: (row: T) => string | undefined;
  /** Plain-text column name used as the field label in the stacked (< 600 px) layout. Defaults to `header` when it is a string. */
  label?: string;
  /** Width of the skeleton bar for this column while loading, e.g. "60%". Defaults to "70%". */
  skeletonWidth?: string;
};

/** Row tone. `muted` uses `onSurfaceVariant` text (≥ 4.5:1 in both themes), e.g. for archived rows. */
export type DataTableRowTone = 'default' | 'muted';

/** Props for the legacy fixed-Row API (backward compatible). */
export type DataTableLegacyProps = {
  rows: Row[];
  /** Accessible name of the horizontal scroll region. Defaults to "Contracts". */
  regionLabel?: string;
};

/** Props for the generic columns/data API. */
export type DataTableGenericProps<T = any> = {
  columns: DataTableColumn<T>[];
  data: T[];
  loading?: boolean;
  error?: string;
  emptyText?: string;
  rowActions?: (row: T) => React.ReactNode;
  /** Table caption, e.g. "Submissions, sorted by last updated, newest first". */
  caption?: string;
  /** Hides the caption visually while keeping it for screen readers. */
  captionHidden?: boolean;
  /**
   * Callback ref to the caption, e.g. `(el) => (captionRef.current = el)`. When set, the
   * caption gets `tabIndex={-1}` so the app can move focus to it after a page loads.
   */
  captionRef?: (element: HTMLTableCaptionElement | null) => void;
  /** Tone per row. `muted` rows keep their text and links; pair with a visible label such as an Archived badge. */
  rowTone?: (row: T) => DataTableRowTone;
  /** Stable React key per row, e.g. the record id. Defaults to the row index; pass an id when rows change between keyset pages. */
  rowKey?: (row: T, index: number) => string;
  /**
   * While `loading`, show this many skeleton rows at the column widths instead of the
   * "Loading..." line. The table gets `aria-busy` and a hidden `loadingLabel`.
   */
  skeletonRows?: number;
  /** Loading text: the visible line, or the hidden label with `skeletonRows`. Defaults to "Loading...". */
  loadingLabel?: string;
  /** Stack below 600 px, or use `always` inside narrow panels at any viewport. */
  stacked?: boolean | 'always';
  /** Component used for links instead of `<a>`, e.g. a router link. It receives `href`, and `to` with the same value. */
  linkAs?: React.ComponentType<any>;
  /**
   * Accessible name of the horizontal scroll region when there is no `caption`. With a
   * caption, the region is named by the caption (`aria-labelledby`) and this is ignored.
   */
  regionLabel?: string;
};

/** A row that can't be picked in a pair selection, with the reason screen reader users hear. */
export type DataTablePairNotSelectable = { selectable: false; reason: string };

/** The current From/To pair. Either side may be unset; both may name the same row. */
export type DataTablePairValue = { fromId?: string; toId?: string };

/**
 * Pair selection (AIN-393): two leading columns, "From" and "To", each a native radio group that
 * shares one `name`, so a column is one tab stop and the arrow keys move within it. Used to pick an
 * older and a newer version (submission, quote or shape versions) to compare. Controlled: the table
 * never stores the pair, and it allows the same row in both columns (the consumer explains why
 * Compare is disabled).
 */
export type DataTablePairSelection<T = any> = {
  /** Id of the row checked in the From column. */
  fromId?: string;
  /** Id of the row checked in the To column. */
  toId?: string;
  /** Called with the whole next pair when either radio changes. */
  onChange: (next: DataTablePairValue) => void;
  /** Row identifier used in each radio's accessible name: "Compare from v2", "Compare to v5". */
  rowLabel: (row: T) => string;
  /** Stable id per row. Defaults to `rowKey`, then to `row.id`. */
  rowId?: (row: T) => string;
  /** Return `{ selectable: false, reason }` for rows that can't be compared, e.g. an abandoned version. */
  isSelectable?: (row: T) => true | DataTablePairNotSelectable;
  /** From column header. Defaults to "From". */
  fromLabel?: string;
  /** To column header. Defaults to "To". */
  toLabel?: string;
  /** Visually hidden instruction linked to every radio, e.g. "Choose two versions to compare". */
  legend?: string;
};

export type DataTableGenericPropsWithExtensions<T = any> = DataTableGenericProps<T> & {
  /** Adds From/To radio columns for picking two rows to compare (AIN-393). */
  pairSelection?: DataTablePairSelection<T>;
  /**
   * Group-break row drawn before a data row when this returns content, e.g. "Form changed:
   * template v1 → v2". It is a real row whose single cell spans every column, so row and column
   * counts stay correct; it is never selectable and never a tab stop.
   */
  rowDividerBefore?: (row: T, index: number) => React.ReactNode;
};

export type DataTableProps<T = any> = DataTableLegacyProps | DataTableGenericPropsWithExtensions<T>;

// Positioned so visually hidden descendants (the "Actions" header label, the caption's loading
// text and the stacked-mode thead) are contained by the table. Without this, their containing
// block can sit outside a consumer's non-positioned `overflow-x: auto` wrapper and widen the
// page (AIN-361; same fix class as AIN-353).
const Table = styled.table`
  position: relative;
  width: 100%;
  border-collapse: collapse;
  font-family: ui-monospace, Menlo, monospace;
`;

/**
 * Horizontal scroll region around a non-stacked table (AIN-372, WCAG 1.4.10 / 2.1.1). A wide
 * table scrolls inside this region instead of widening the page, and keyboard users can focus
 * the region to scroll it with the arrow keys.
 */
const ScrollRegion = styled.div`
  display: block;
  max-width: 100%;
  overflow-x: auto;
  border-radius: ${radii.sm}px;

  &:focus-visible {
    outline: 2px solid ${colors.secondary};
    outline-offset: 2px;
  }
`;

type ScrollRegionProps = React.PropsWithChildren<{
  'aria-label'?: string;
  'aria-labelledby'?: string;
}>;

/**
 * The region is always named (when a name is available) and always contains the table. It joins
 * the tab order only while the table is wider than the region (or while the region itself has
 * focus), so keyboard users can reach and scroll it, and tables that fit add no extra tab stop.
 */
function TableScrollRegion({ children, ...name }: ScrollRegionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const measure = () => setOverflowing(element.scrollWidth > element.clientWidth);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const table = element.firstElementChild;
    if (table) observer.observe(table);
    return () => observer.disconnect();
  }, []);
  // If the region has focus when it stops overflowing (a rotate or a resize), it keeps its tab
  // stop until it loses focus, so focus never drops silently to <body>.
  const [focused, setFocused] = useState(false);
  const focusable = overflowing || focused;
  const hasName = Boolean(name['aria-label'] || name['aria-labelledby']);
  return (
    <ScrollRegion
      ref={ref}
      {...(hasName ? { role: 'region', ...name } : {})}
      {...(focusable ? { tabIndex: 0 } : {})}
      onFocus={(event) => {
        if (event.target === event.currentTarget) setFocused(true);
      }}
      onBlur={(event) => {
        if (event.target === event.currentTarget) setFocused(false);
      }}
      data-xds-scroll-region={overflowing ? 'overflowing' : ''}
    >
      {children}
    </ScrollRegion>
  );
}

const HeaderRow = styled.tr`
  background: ${withAlpha(colors.onSurface, 0.02)};
`;

const HeaderCell = styled.th<{ $align?: Align }>`
  padding: 12px;
  font-size: 10px;
  text-transform: uppercase;
  color: ${colors.onSurfaceVariant};
  text-align: ${(p) => p.$align ?? 'left'};
`;

const BodyRow = styled.tr`
  border-top: 1px solid ${withAlpha(colors.neutral[400], 0.06)};
  cursor: pointer;
`;

const BodyCell = styled.td<{ $align?: Align; $variant?: 'primary' | 'muted' }>`
  padding: 12px;
  text-align: ${(p) => p.$align ?? 'left'};
  /* Right-aligned cells hold amounts and rates: never wrap them mid-value (AIN-372 AC3). */
  ${(p) => (p.$align === 'right' ? 'white-space: nowrap;' : '')}
  color: ${(p) => (p.$variant === 'muted' ? colors.onSurfaceVariant : colors.text.primary)};
`;

const StatusBadge = styled.span<{ $statusVariant?: 'secondary' | 'primary' | 'error' }>`
  padding: 6px 8px;
  border-radius: ${radii.md}px;
  font-size: 10px;
  font-weight: 700;
  background: ${(p) =>
    p.$statusVariant === 'secondary'
      ? withAlpha(colors.primary, 0.08)
      : p.$statusVariant === 'error'
        ? withAlpha(colors.error, 0.08)
        : withAlpha(colors.neutral[500], 0.06)};
  color: ${(p) =>
    p.$statusVariant === 'error'
      ? colors.error
      : p.$statusVariant === 'secondary'
        ? colors.primary
        : colors.onSurfaceVariant};
`;

const StateCell = styled.td<{ $tone?: 'error' | 'muted' }>`
  padding: 12px;
  text-align: center;
  font-size: 12px;
  color: ${(p) => (p.$tone === 'error' ? colors.error : colors.onSurfaceVariant)};
`;

const ActionsCell = styled.td`
  padding: 12px;
  text-align: right;
`;

const ActionsHeader = styled.th`
  padding: 12px;
  font-size: 10px;
  text-transform: uppercase;
  color: ${colors.onSurfaceVariant};
  text-align: right;
`;

const pulse = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.55; }
`;

const visuallyHidden = css`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;

const VisuallyHidden = styled.span`
  ${visuallyHidden}
`;

const STACK_QUERY = '@media (max-width: 599.98px)';

const GenericTable = styled(Table)<{ $stacked: boolean | 'always' }>`
  ${({ $stacked }) =>
    $stacked &&
    css`
      ${$stacked === 'always' ? '@media all' : STACK_QUERY} {
        &,
        & > caption,
        & > tbody,
        & > tbody > tr,
        & > tbody > tr > td {
          display: block;
          width: 100%;
          box-sizing: border-box;
          overflow-wrap: anywhere;
        }

        & > tbody > tr > td {
          white-space: normal;
        }

        & > thead {
          ${visuallyHidden}
        }

        & > tbody > tr {
          padding: ${spacing.sm}px 0;
        }

        & > tbody > tr > td {
          padding: ${spacing.xs}px ${spacing.md}px;
          text-align: left;
        }

        /* Pair selection (AIN-393 D1): From and To share the card's first line, each label and
           radio one 44 × 44 target, ${spacing.sm}px apart. Labels are visible only here. */
        & > tbody > tr > td[data-xds-pair-cell] {
          display: inline-flex;
          width: auto;
          padding: 0 0 0 ${spacing.md}px;
          vertical-align: top;
        }

        & > tbody > tr > td[data-xds-pair-cell='to'] {
          padding-left: ${spacing.sm}px;
        }

        & [data-xds-pair-target] {
          min-height: 44px;
          min-width: 44px;
        }

        & [data-xds-pair-label] {
          display: inline;
        }

        & > tbody > tr > td[data-label]::before {
          content: attr(data-label);
          display: block;
          font-family: ${typography.fontFamily};
          font-size: ${typography.sizes.xs}px;
          color: ${colors.onSurfaceVariant};
        }
      }
    `}
`;

const Caption = styled.caption<{ $hidden: boolean }>`
  padding: ${spacing.sm}px ${spacing.md}px;
  text-align: left;
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.sm}px;
  color: ${colors.onSurfaceVariant};

  &:focus-visible {
    outline: 2px solid ${colors.secondary};
    outline-offset: 2px;
  }

  ${({ $hidden }) => ($hidden ? visuallyHidden : '')}
`;

const GenericRow = styled.tr<{ $muted: boolean; $paired?: boolean }>`
  border-top: 1px solid ${withAlpha(colors.neutral[400], 0.06)};
  /* A row in the current pair gets a subtle tint; the checked radio is the primary cue. */
  ${({ $paired }) => ($paired ? `background: ${withAlpha(colors.primary, 0.07)};` : '')}

  & > td {
    color: ${({ $muted }) => ($muted ? colors.onSurfaceVariant : colors.text.primary)};
  }
`;

const SortButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.xs}px;
  min-height: 24px;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  text-transform: inherit;
  color: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${colors.secondary};
    outline-offset: 2px;
  }

  @media (pointer: coarse), (max-width: 1023.98px) {
    min-height: 44px;
  }
`;

const SortGlyph = styled.span`
  margin-left: ${spacing.xs}px;
`;

const CellLink = styled.a`
  color: inherit;
  font-weight: ${typography.weights.semibold};
  text-decoration: underline;
  text-underline-offset: 2px;

  &:focus-visible {
    outline: 2px solid ${colors.secondary};
    outline-offset: 2px;
    border-radius: ${radii.sm}px;
  }
`;

const SecondaryLine = styled.span`
  display: block;
  margin-top: ${spacing.xs}px;
  font-family: ${typography.labelFamily};
  font-size: ${typography.sizes.xs}px;
  color: ${colors.onSurfaceVariant};
`;

const SkeletonBar = styled.span<{ $width: string }>`
  display: block;
  width: ${({ $width }) => $width};
  height: ${typography.sizes.sm}px;
  border-radius: ${radii.sm}px;
  background: ${colors.surfaceContainerHigh};
  animation: ${pulse} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

/** Group-break row (rowDividerBefore). Plain text, never interactive. */
const DividerCell = styled.td`
  padding: ${spacing.sm}px 12px;
`;

/** Mono caps label followed by a dashed rule that fills the rest of the row (AIN-393 D3). */
const DividerLine = styled.span`
  display: flex;
  align-items: center;
  gap: ${spacing.sm}px;
  font-family: ${typography.labelFamily};
  font-size: ${typography.sizes.xs}px;
  font-weight: ${typography.weights.regular};
  text-transform: uppercase;
  color: ${colors.onSurfaceVariant};

  &::after {
    content: '';
    flex: 1 1 auto;
    min-width: ${spacing.md}px;
    border-top: 1px dashed ${colors.outlineVariant};
  }
`;

const PairCell = styled.td`
  width: 1%;
  padding: ${spacing.xs}px ${spacing.sm}px;
  text-align: center;
  white-space: nowrap;
`;

const PairHeader = styled.th`
  width: 1%;
  padding: 12px ${spacing.sm}px;
  font-size: 10px;
  text-transform: uppercase;
  color: ${colors.onSurfaceVariant};
  text-align: center;
`;

/** Wraps the native radio so the pointer target is ≥ 24 px (WCAG 2.5.8), 44 px on touch and ≤ 1023 px. */
const RadioTarget = styled.label`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing.xs}px;
  min-width: 24px;
  min-height: 24px;
  cursor: pointer;

  & > input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: ${colors.primary};
    cursor: pointer;
  }

  & > input:focus-visible {
    outline: 2px solid ${colors.secondary};
    outline-offset: 2px;
  }

  @media (pointer: coarse), (max-width: 1023.98px) {
    min-width: 44px;
    min-height: 44px;
  }
`;

/** Same box as RadioTarget for a non-selectable row, so stacked cards keep one rhythm. */
const MarkerTarget = styled.span`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${spacing.xs}px;
  min-width: 24px;
  min-height: 24px;

  @media (pointer: coarse), (max-width: 1023.98px) {
    min-width: 44px;
    min-height: 44px;
  }
`;

/** Visible "From" / "To" text beside the radio, shown only in the stacked layout. */
const PairInlineLabel = styled.span`
  display: none;
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.xs}px;
  color: ${colors.onSurfaceVariant};
`;

/** Non-selectable marker: dashed, decorative, hidden from assistive technology. Never used for loading. */
const PairMarker = styled.span`
  display: inline-block;
  box-sizing: border-box;
  width: 16px;
  height: 16px;
  border: 1px dashed ${colors.outline};
  border-radius: 50%;
  vertical-align: middle;
`;

/** Loading placeholder for a radio (AIN-393 D2): a solid skeleton disc in the cell-skeleton tone. */
const SkeletonDisc = styled.span`
  display: inline-block;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  vertical-align: middle;
  background: ${colors.surfaceContainerHigh};
  animation: ${pulse} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const columnLabel = <T,>(col: DataTableColumn<T>) =>
  col.label ?? (typeof col.header === 'string' ? col.header : undefined);

const sortGlyph = (sort: DataTableColumn['sort']) =>
  sort === 'ascending' ? '▲' : sort === 'descending' ? '▼' : null;

function isGeneric<T>(props: DataTableProps<T>): props is DataTableGenericPropsWithExtensions<T> {
  return Array.isArray((props as DataTableGenericProps<T>).columns);
}

const isEmptyNode = (node: React.ReactNode) =>
  node === undefined || node === null || node === false || node === '';

/**
 * Legacy fixed-Row rendering. Visual output is identical to the previous
 * inline-styled implementation.
 */
const LegacyDataTable: React.FC<DataTableLegacyProps> = ({ rows, regionLabel = 'Contracts' }) => {
  return (
    <TableScrollRegion aria-label={regionLabel}>
      <Table>
        <thead>
          <HeaderRow>
            <HeaderCell>Contract ID</HeaderCell>
            <HeaderCell>Tranche</HeaderCell>
            <HeaderCell $align="right">Value (USD)</HeaderCell>
            <HeaderCell $align="center">Status</HeaderCell>
          </HeaderRow>
        </thead>
        <tbody>
          {rows.map((r) => (
            <BodyRow key={r.id}>
              <BodyCell>{r.id}</BodyCell>
              <BodyCell $variant="muted">{r.tranche}</BodyCell>
              <BodyCell $align="right">{r.value}</BodyCell>
              <BodyCell $align="center">
                <StatusBadge $statusVariant={r.statusVariant}>{r.status}</StatusBadge>
              </BodyCell>
            </BodyRow>
          ))}
        </tbody>
      </Table>
    </TableScrollRegion>
  );
};

/**
 * Generic columns/data rendering with loading (text or skeleton), error, empty,
 * sortable headers, link and two-line cells, row tones, caption and an optional
 * stacked layout below 600 px.
 */
function GenericDataTable<T>({
  columns,
  data,
  loading,
  error,
  emptyText = 'No data',
  rowActions,
  caption,
  captionHidden = false,
  captionRef,
  rowTone,
  rowKey,
  skeletonRows,
  loadingLabel = 'Loading...',
  stacked = false,
  linkAs,
  regionLabel,
  pairSelection,
  rowDividerBefore,
}: DataTableGenericPropsWithExtensions<T>) {
  const captionId = useId();
  const pairName = useId();
  const legendId = `${pairName}-legend`;
  const pair = pairSelection;
  const columnCount = columns.length + (rowActions ? 1 : 0) + (pair ? 2 : 0);
  const skeleton = Boolean(loading && skeletonRows && skeletonRows > 0);
  // The stacked layout changes table display, which drops table semantics in some
  // browsers, so explicit roles keep rows and cells announced.
  const role = (name: string) => (stacked ? { role: name } : {});

  const renderCell = (col: DataTableColumn<T>, row: T) => {
    const value = col.render ? col.render(row) : ((row as any)[col.key] as React.ReactNode);
    const href = col.href?.(row);
    const label = col.linkLabel?.(row);
    const primary =
      href !== undefined ? (
        <CellLink
          as={linkAs}
          href={href}
          {...(linkAs ? { to: href } : {})}
          {...(label ? { 'aria-label': label } : {})}
        >
          {value}
        </CellLink>
      ) : (
        value
      );
    const secondary = col.secondary?.(row);
    return secondary === undefined || secondary === null || secondary === '' ? (
      primary
    ) : (
      <>
        <span>{primary}</span>
        <SecondaryLine>{secondary}</SecondaryLine>
      </>
    );
  };

  let body: React.ReactNode;
  if (skeleton) {
    body = Array.from({ length: skeletonRows as number }, (_, rowIndex) => (
      <GenericRow key={rowIndex} $muted={false} aria-hidden="true">
        {pair ? (
          <>
            <PairCell>
              <SkeletonDisc aria-hidden="true" data-xds-pair-skeleton="" />
            </PairCell>
            <PairCell>
              <SkeletonDisc aria-hidden="true" data-xds-pair-skeleton="" />
            </PairCell>
          </>
        ) : null}
        {columns.map((col) => (
          <BodyCell key={col.key} $align={col.align}>
            <SkeletonBar $width={col.skeletonWidth ?? '70%'} />
          </BodyCell>
        ))}
        {rowActions ? <ActionsCell /> : null}
      </GenericRow>
    ));
  } else if (loading) {
    body = (
      <tr>
        <StateCell colSpan={columnCount} role="status" aria-busy="true">
          {loadingLabel}
        </StateCell>
      </tr>
    );
  } else if (error) {
    body = (
      <tr>
        <StateCell colSpan={columnCount} $tone="error" role="alert">
          {error}
        </StateCell>
      </tr>
    );
  } else if (data.length === 0) {
    body = (
      <tr>
        <StateCell colSpan={columnCount}>{emptyText}</StateCell>
      </tr>
    );
  } else {
    const pairId = (row: T, rowIndex: number) =>
      pair?.rowId
        ? pair.rowId(row)
        : rowKey
          ? rowKey(row, rowIndex)
          : String((row as { id?: unknown }).id ?? rowIndex);
    const renderPairCells = (row: T, rowIndex: number) => {
      if (!pair) return null;
      const id = pairId(row, rowIndex);
      const selectable = pair.isSelectable?.(row) ?? true;
      const label = pair.rowLabel(row);
      const fromHeader = pair.fromLabel ?? 'From';
      const toHeader = pair.toLabel ?? 'To';
      // The inline label is decorative: the radio's accessible name ("Compare from v2") contains it.
      const inlineLabel = (text: React.ReactNode) =>
        stacked ? (
          <PairInlineLabel aria-hidden="true" data-xds-pair-label="">
            {text}
          </PairInlineLabel>
        ) : null;
      if (selectable !== true) {
        return (
          <>
            <PairCell {...role('cell')} data-xds-pair-cell="from">
              <MarkerTarget aria-hidden="true" data-xds-pair-target="">
                {inlineLabel(fromHeader)}
                <PairMarker />
              </MarkerTarget>
              <VisuallyHidden>{`${label}: ${selectable.reason}`}</VisuallyHidden>
            </PairCell>
            <PairCell {...role('cell')} data-xds-pair-cell="to">
              <MarkerTarget aria-hidden="true" data-xds-pair-target="">
                {inlineLabel(toHeader)}
                <PairMarker />
              </MarkerTarget>
            </PairCell>
          </>
        );
      }
      const radio = (side: 'from' | 'to') => {
        const checked = side === 'from' ? pair.fromId === id : pair.toId === id;
        return (
          <RadioTarget data-xds-pair-target="">
            {inlineLabel(side === 'from' ? fromHeader : toHeader)}
            <input
              type="radio"
              name={`${pairName}-${side}`}
              value={id}
              checked={checked}
              aria-label={`Compare ${side} ${label}`}
              {...(pair.legend ? { 'aria-describedby': legendId } : {})}
              onChange={() =>
                pair.onChange(
                  side === 'from'
                    ? { fromId: id, toId: pair.toId }
                    : { fromId: pair.fromId, toId: id },
                )
              }
            />
          </RadioTarget>
        );
      };
      return (
        <>
          <PairCell {...role('cell')} data-xds-pair-cell="from">
            {radio('from')}
          </PairCell>
          <PairCell {...role('cell')} data-xds-pair-cell="to">
            {radio('to')}
          </PairCell>
        </>
      );
    };
    body = data.map((row, rowIndex) => {
      const tone = rowTone?.(row) ?? 'default';
      const key = rowKey ? rowKey(row, rowIndex) : String(rowIndex);
      const divider = rowDividerBefore?.(row, rowIndex);
      const id = pair ? pairId(row, rowIndex) : undefined;
      const paired = Boolean(pair && (pair.fromId === id || pair.toId === id));
      const dataRow = (
        <GenericRow
          {...role('row')}
          key={key}
          $muted={tone === 'muted'}
          $paired={paired}
          data-xds-row-tone={tone}
          {...(pair ? { 'data-xds-pair': paired ? 'selected' : '' } : {})}
        >
          {renderPairCells(row, rowIndex)}
          {columns.map((col) => (
            <BodyCell
              {...role('cell')}
              key={col.key}
              $align={col.align}
              {...(stacked && columnLabel(col) ? { 'data-label': columnLabel(col) } : {})}
            >
              {renderCell(col, row)}
            </BodyCell>
          ))}
          {rowActions ? <ActionsCell {...role('cell')}>{rowActions(row)}</ActionsCell> : null}
        </GenericRow>
      );
      if (isEmptyNode(divider)) return dataRow;
      return (
        <React.Fragment key={key}>
          <tr {...role('row')} data-xds-row-divider="">
            <DividerCell {...role('cell')} colSpan={columnCount}>
              <DividerLine>{divider}</DividerLine>
            </DividerCell>
          </tr>
          {dataRow}
        </React.Fragment>
      );
    });
  }

  // The pair legend lives inside the (positioned) table, so it can't widen a consumer's scroller.
  const legend = pair?.legend ? <VisuallyHidden id={legendId}>{pair.legend}</VisuallyHidden> : null;
  const table = (
    <GenericTable {...role('table')} $stacked={stacked} aria-busy={skeleton ? true : undefined}>
      {caption ? (
        <Caption
          id={captionId}
          $hidden={captionHidden}
          ref={captionRef}
          {...(captionRef ? { tabIndex: -1 } : {})}
        >
          {caption}
          {skeleton ? <VisuallyHidden>{`, ${loadingLabel}`}</VisuallyHidden> : null}
          {legend}
        </Caption>
      ) : skeleton || legend ? (
        <Caption $hidden>
          {skeleton ? loadingLabel : null}
          {legend}
        </Caption>
      ) : null}
      <thead {...role('rowgroup')}>
        <HeaderRow {...role('row')}>
          {pair ? (
            <>
              <PairHeader {...role('columnheader')} scope="col">
                {pair.fromLabel ?? 'From'}
              </PairHeader>
              <PairHeader {...role('columnheader')} scope="col">
                {pair.toLabel ?? 'To'}
              </PairHeader>
            </>
          ) : null}
          {columns.map((col) => {
            const glyph = sortGlyph(col.sort);
            return (
              <HeaderCell
                {...role('columnheader')}
                key={col.key}
                $align={col.align}
                scope="col"
                {...(col.sort ? { 'aria-sort': col.sort } : {})}
              >
                {col.onSort ? (
                  <SortButton type="button" onClick={col.onSort}>
                    {col.header}
                    {glyph ? <span aria-hidden="true">{glyph}</span> : null}
                  </SortButton>
                ) : (
                  <>
                    {col.header}
                    {glyph ? <SortGlyph aria-hidden="true">{glyph}</SortGlyph> : null}
                  </>
                )}
              </HeaderCell>
            );
          })}
          {rowActions ? (
            <ActionsHeader {...role('columnheader')} scope="col">
              <VisuallyHidden>Actions</VisuallyHidden>
            </ActionsHeader>
          ) : null}
        </HeaderRow>
      </thead>
      <tbody {...role('rowgroup')}>{body}</tbody>
    </GenericTable>
  );

  // A table that always stacks never scrolls sideways, so it needs no scroll region.
  if (stacked === 'always') return table;

  // The region is named by the caption, or by `regionLabel` when there is no caption.
  return (
    <TableScrollRegion
      {...(caption ? { 'aria-labelledby': captionId } : { 'aria-label': regionLabel })}
    >
      {table}
    </TableScrollRegion>
  );
}

/**
 * DataTable supports two APIs:
 *  - Legacy fixed-Row API: `<DataTable rows={Row[]} />`
 *  - Generic API: `<DataTable columns={...} data={...} loading error emptyText rowActions />`
 *
 * The active API is chosen by which prop is provided (`columns` => generic).
 */
export function DataTable<T = any>(props: DataTableProps<T>) {
  if (isGeneric(props)) {
    return <GenericDataTable<T> {...props} />;
  }
  return <LegacyDataTable {...props} />;
}

export default DataTable;
