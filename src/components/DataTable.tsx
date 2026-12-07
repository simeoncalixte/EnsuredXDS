import React, { useEffect, useId, useRef, useState } from 'react';
import styled, { css, keyframes } from 'styled-components';
import { colors, withAlpha } from '../colors.js';
import { radii, spacing, typography } from '../tokens.js';
import Checkbox from './Checkbox.js';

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
  /**
   * Renders this column's body cells as `th scope="row"`, so each cell in the row is announced
   * with it (e.g. the currency of a premium ledger row). Use for one leading column.
   */
  rowHeader?: boolean;
  /**
   * Number of columns this row's cell spans, starting at this column (e.g. 2, so the words
   * "No open submissions" cover both amount cells of a basis instead of a dash in each).
   * The spanned columns are not rendered for that row. Return `undefined` or 1 for no span.
   */
  colSpan?: (row: T) => number | undefined;
};

/**
 * A labelled group of adjacent columns (AIN-451), e.g. a premium basis. Renders a first header
 * row with `th scope="colgroup"` over its columns, and a matching `<colgroup span>`.
 */
export type DataTableColumnGroup = {
  key: string;
  header: React.ReactNode;
  /** Keys of the columns in this group. They must be adjacent in `columns` order. */
  columns: string[];
  /** Plain-text group name for the stacked layout ("group · column"). Defaults to `header` when it is a string. */
  label?: string;
  /** Footer under this group, rendered in `<tfoot>`, e.g. "Excludes 3 closed: 2 declined, 1 approved". */
  footer?: React.ReactNode;
  /**
   * Alignment of the group head and its footer, so they sit over the figures they label.
   * Defaults to `right` when every column in the group is right-aligned, else `left`.
   * The stacked layout always reads left to right.
   */
  align?: 'left' | 'right';
};

/**
 * Row tone. `muted` uses `onSurfaceVariant` text (≥ 4.5:1 in both themes), e.g. for archived rows.
 * `highlight` is a neutral emphasis (surface-container-high fill and an outline edge, never an
 * error, danger or warning hue), e.g. the row that just changed. It is visual only: pair it with a
 * `role="status"` line that says what changed.
 */
export type DataTableRowTone = 'default' | 'muted' | 'highlight';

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
  /**
   * Groups of adjacent columns with a shared header (AIN-451). Adds a grouped header row
   * (`th scope="colgroup"`), matching `<colgroup>` elements, and a `<tfoot>` row when any group
   * has a `footer`. Columns outside every group get an empty spacer cell in the grouped row.
   */
  columnGroups?: DataTableColumnGroup[];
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
  /**
   * Keeps the column heads visible while the table scrolls inside its nearest scroll
   * container, e.g. a Modal body holding a long ledger (AIN-552). Not applied in the stacked
   * layout, which has no head row. The table then does not scroll sideways by itself, so use
   * it where the table fits its container.
   */
  stickyHeader?: boolean;
  /** Distance in px from the top edge of the scroll container at which sticky heads stop. Use a positive value for a container that already has a sticky element at the top, and a negative one equal to the container's top padding (a Modal body) so rows do not show above the heads. Defaults to 0. */
  stickyOffset?: number;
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

/**
 * Row selection (AIN-568): a leading checkbox column for picking several rows, e.g. the lines to
 * bind on a multi-line quote. Controlled: nothing is preselected and the table never stores the
 * selection. A row that can't be selected shows a disabled, dashed checkbox and its reason as
 * visible text wired to the box with `aria-describedby`. Select-all picks eligible rows only.
 */
export type DataTableRowSelectionNotSelectable = { selectable: false; reason: string };

export type DataTableRowSelection<T = any> = {
  /** Ids of the selected rows. */
  selectedIds: string[];
  /** Called with the whole next selection. */
  onChange: (ids: string[]) => void;
  /** Stable id per row. */
  rowId: (row: T) => string;
  /** Return `{ selectable: false, reason }` for rows that can't be picked, e.g. an expired line. */
  isSelectable?: (row: T) => true | DataTableRowSelectionNotSelectable;
  /** Fieldset legend naming the group, e.g. "Lines to bind on quote v2". */
  legend: string;
  /** Select-all label stating the count, e.g. "Select all 3 eligible lines". */
  selectAllLabel?: string;
  /** Row identifier used in each checkbox's accessible name: "Select Property line". */
  rowLabel?: (row: T) => string;
  /** Read-only: the selection column and select-all are not rendered. */
  readOnly?: boolean;
};

export type DataTableGenericPropsWithExtensions<T = any> = DataTableGenericProps<T> & {
  /** Adds a checkbox column for selecting several rows, with select-all for eligible rows (AIN-568). */
  rowSelection?: DataTableRowSelection<T>;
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
const ScrollRegion = styled.div<{ $passThrough?: boolean }>`
  display: block;
  max-width: 100%;
  /* A sticky-header table must not become its own scroll container, or its heads would stick
     to this region instead of the Modal body (AIN-552). */
  overflow-x: ${(p) => (p.$passThrough ? 'visible' : 'auto')};
  border-radius: ${radii.sm}px;

  &:focus-visible {
    outline: 2px solid ${colors.secondary};
    outline-offset: 2px;
  }
`;

type ScrollRegionProps = React.PropsWithChildren<{
  passThrough?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
}>;

/**
 * The region is always named (when a name is available) and always contains the table. It joins
 * the tab order only while the table is wider than the region (or while the region itself has
 * focus), so keyboard users can reach and scroll it, and tables that fit add no extra tab stop.
 */
function TableScrollRegion({ children, passThrough, ...name }: ScrollRegionProps) {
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
      $passThrough={passThrough}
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

const GenericTable = styled(Table)<{
  $stacked: boolean | 'always';
  $sticky?: boolean;
  $stickyOffset?: number;
}>`
  ${({ $sticky, $stickyOffset = 0, $stacked }) =>
    $sticky
      ? css`
          /* AIN-552: heads stick to the nearest scroll container. A border (not a shadow) marks
             the edge, so collapsed borders are turned off: they do not travel with sticky cells. */
          border-collapse: separate;
          border-spacing: 0;
          ${
            $stacked === 'always'
              ? '@media not all'
              : $stacked
                ? '@media (min-width: 600px)'
                : '@media all'
          } {
            & > thead > tr > th {
              position: sticky;
              top: ${$stickyOffset}px;
              z-index: 1;
              background: ${colors.surface};
              border-bottom: 1px solid ${colors.outlineVariant};
            }
            /* With column groups the column heads stick under the group heads. */
            & > thead > tr[data-xds-group-row] ~ tr > th {
              top: calc(var(--xds-sticky-row1, 0px) + ${$stickyOffset}px);
            }
            /* A focused cell scrolls clear of the sticky head (WCAG 2.4.11). */
            & > tbody > tr {
              scroll-margin-top: calc(var(--xds-sticky-head, 0px) + ${$stickyOffset}px);
            }
            & > tbody a,
            & > tbody button,
            & > tbody input {
              scroll-margin-top: calc(var(--xds-sticky-head, 0px) + ${$stickyOffset}px);
            }
          }
          @media (forced-colors: active) {
            & > thead > tr > th {
              border-bottom: 1px solid CanvasText;
            }
          }
        `
      : ''}
  /* AIN-451 (Design Review 11684 must-fix 1): a 1 px rule on the inline start of every
     column group after the first, in every row, so two bases read as never summed. */
  & [data-xds-group-start] {
    border-inline-start: 1px solid ${colors.outlineVariant};
  }

  ${({ $stacked }) =>
    $stacked &&
    css`
      ${$stacked === 'always' ? '@media all' : STACK_QUERY} {
        &,
        & > caption,
        & > tbody,
        & > tbody > tr,
        & > tbody > tr > td,
        & > tbody > tr > th,
        & > tfoot,
        & > tfoot > tr,
        & > tfoot > tr > td {
          display: block;
          width: 100%;
          box-sizing: border-box;
          overflow-wrap: anywhere;
        }

        & > tbody > tr > td,
        & > tbody > tr > th {
          white-space: normal;
        }

        & > thead {
          ${visuallyHidden}
        }

        & > colgroup,
        & > tfoot > tr > td:empty {
          display: none;
        }

        & [data-xds-group-start] {
          border-inline-start: 0;
        }

        & > tbody > tr {
          padding: ${spacing.sm}px 0;
        }

        & > tbody > tr > td,
        & > tbody > tr > th,
        & > tfoot > tr > td {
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

        & > tbody > tr > td[data-xds-select-cell] {
          min-height: 44px;
        }

        & [data-xds-select-cell] label {
          min-height: 44px;
        }

        & [data-xds-pair-target] {
          min-height: 44px;
          min-width: 44px;
        }

        & [data-xds-pair-label] {
          display: inline;
        }

        & > tbody > tr > td[data-label]::before,
        & > tbody > tr > th[data-label]::before,
        & > tfoot > tr > td[data-label]::before {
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

const GenericRow = styled.tr<{ $muted: boolean; $paired?: boolean; $highlight?: boolean }>`
  border-top: 1px solid ${withAlpha(colors.neutral[400], 0.06)};
  /* A row in the current pair gets a subtle tint; the checked radio is the primary cue. */
  ${({ $paired }) => ($paired ? `background: ${withAlpha(colors.primary, 0.07)};` : '')}

  & > td,
  & > th {
    color: ${({ $muted }) => ($muted ? colors.onSurfaceVariant : colors.text.primary)};
  }

  ${({ $highlight }) =>
    $highlight
      ? css`
          background: ${colors.surfaceContainerHigh};

          & > :first-child {
            box-shadow: inset 3px 0 0 ${colors.outline};
          }
        `
      : ''}
`;

/** Body cell rendered as a row header (`th scope="row"`); looks like a data cell, in semibold. */
const RowHeaderCell = styled.th<{ $align?: Align }>`
  padding: 12px;
  text-align: ${(p) => p.$align ?? 'left'};
  font-weight: ${typography.weights.semibold};
`;

/** Grouped header cell (`th scope="colgroup"`) over a group of columns. */
const GroupHeaderCell = styled.th<{ $align: 'left' | 'right' }>`
  padding: ${spacing.sm}px 12px;
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.xs}px;
  font-weight: ${typography.weights.semibold};
  color: ${colors.onSurface};
  text-align: ${({ $align }) => $align};
  border-bottom: 1px solid ${colors.outlineVariant};
`;

/** Spacer over columns outside every group: a `td`, so it is never an empty header. */
const GroupSpacerCell = styled.td`
  padding: 0;
`;

const FooterCell = styled.td<{ $align: 'left' | 'right' }>`
  padding: ${spacing.sm}px 12px;
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.xs}px;
  color: ${colors.onSurfaceVariant};
  text-align: ${({ $align }) => $align};
  border-top: 1px solid ${colors.outlineVariant};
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

const SelectFieldset = styled.fieldset`
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
`;

const SelectLegend = styled.legend`
  ${visuallyHidden}
`;

const SelectAllBar = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.md}px;
  padding: ${spacing.xs}px ${spacing.sm}px;
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.sm}px;
  color: ${colors.onSurface};
  border-bottom: 1px solid ${colors.outlineVariant};
`;

const SelectCount = styled.span`
  margin-left: auto;
  font-size: ${typography.sizes.xs}px;
  color: ${colors.onSurfaceVariant};
  font-variant-numeric: tabular-nums;
`;

const SelectCell = styled.td`
  width: 1%;
  padding: ${spacing.xs}px ${spacing.sm}px;
  vertical-align: middle;
`;

const SelectHeader = styled.th`
  width: 1%;
  padding: 0;
`;

/** Disabled box: dashed outline so "can't select" is not carried by the greyed fill alone. */
const NotSelectable = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.sm}px;
  & > label {
    outline: 1px dashed ${colors.outline};
    outline-offset: 1px;
    padding: 0 ${spacing.xs}px;
    border-radius: ${radii.sm}px;
  }
`;

const SelectReason = styled.span`
  display: block;
  width: 220px;
  max-width: 100%;
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.xs}px;
  line-height: 1.3;
  color: ${colors.onSurfaceVariant};
  white-space: normal;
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

const groupLabel = (group: DataTableColumnGroup) =>
  group.label ?? (typeof group.header === 'string' ? group.header : undefined);

const isDevelopment = (): boolean => {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
};

/** A run of adjacent columns that share a group (or no group). */
type ColumnSegment = { group?: DataTableColumnGroup; span: number; start: number };

/**
 * Splits the columns into runs by group, in column order. A group whose columns are not
 * adjacent produces more than one run (and a dev warning), so the table stays valid.
 */
function columnSegments<T>(
  columns: DataTableColumn<T>[],
  groups: DataTableColumnGroup[],
): ColumnSegment[] {
  const groupOf = new Map<string, DataTableColumnGroup>();
  for (const group of groups) for (const key of group.columns) groupOf.set(key, group);
  const segments: ColumnSegment[] = [];
  columns.forEach((col, index) => {
    const group = groupOf.get(col.key);
    const last = segments[segments.length - 1];
    if (last && last.group === group) last.span += 1;
    else segments.push({ group, span: 1, start: index });
  });
  if (isDevelopment()) {
    const seen = new Set<string>();
    for (const segment of segments) {
      if (!segment.group) continue;
      if (seen.has(segment.group.key))
        console.warn(`DataTable: columns of group "${segment.group.key}" are not adjacent.`);
      seen.add(segment.group.key);
    }
  }
  return segments;
}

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
  stickyHeader = false,
  stickyOffset = 0,
  linkAs,
  regionLabel,
  columnGroups,
  pairSelection,
  rowSelection,
  rowDividerBefore,
}: DataTableGenericPropsWithExtensions<T>) {
  const captionId = useId();
  const pairName = useId();
  const legendId = `${pairName}-legend`;
  const pair = pairSelection;
  const sel = rowSelection && !rowSelection.readOnly ? rowSelection : undefined;
  const selName = `${pairName}-select`;
  // AIN-603: only ids of rows that are currently eligible count as selected; stale ids are dropped.
  const eligibleSelectIds = sel
    ? data.filter((row) => (sel.isSelectable?.(row) ?? true) === true).map((row) => sel.rowId(row))
    : [];
  const eligibleSelected = sel ? sel.selectedIds.filter((x) => eligibleSelectIds.includes(x)) : [];
  const columnCount = columns.length + (rowActions ? 1 : 0) + (pair ? 2 : 0) + (sel ? 1 : 0);
  const grouped = Boolean(columnGroups && columnGroups.length > 0);
  const segments = grouped ? columnSegments(columns, columnGroups as DataTableColumnGroup[]) : [];
  const groupByColumn = new Map<string, DataTableColumnGroup>();
  for (const segment of segments)
    if (segment.group)
      for (const key of segment.group.columns) groupByColumn.set(key, segment.group);
  // Stacked field label: "group · column" for grouped columns (AIN-451), else the column label.
  const stackedLabel = (col: DataTableColumn<T>, span = 1) => {
    const group = groupByColumn.get(col.key);
    const groupName = group ? groupLabel(group) : undefined;
    const name = columnLabel(col);
    if (!groupName) return name;
    // A cell spanning its whole group (e.g. "No open submissions") is labelled by the group.
    if (span > 1 && span >= group!.columns.length) return groupName;
    return name ? `${groupName} · ${name}` : groupName;
  };
  // Column indexes that start a group after the first group: they carry the group rule.
  const groupStarts = new Set<number>();
  let groupsSeen = 0;
  for (const segment of segments)
    if (segment.group) {
      if (groupsSeen > 0) groupStarts.add(segment.start);
      groupsSeen += 1;
    }
  const groupStartAttr = (index: number) =>
    groupStarts.has(index) ? { 'data-xds-group-start': '' } : {};
  const groupAlign = (group: DataTableColumnGroup): 'left' | 'right' => {
    if (group.align) return group.align;
    const keys = new Set(group.columns);
    const members = columns.filter((col) => keys.has(col.key));
    return members.length > 0 && members.every((col) => col.align === 'right') ? 'right' : 'left';
  };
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
        {sel ? (
          <SelectCell>
            <SkeletonDisc aria-hidden="true" data-xds-select-skeleton="" />
          </SelectCell>
        ) : null}
        {columns.map((col, index) => (
          <BodyCell key={col.key} $align={col.align} {...groupStartAttr(index)}>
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
    const renderSelectCell = (row: T) => {
      if (!sel) return null;
      const id = sel.rowId(row);
      const eligibility = sel.isSelectable?.(row) ?? true;
      const name = sel.rowLabel?.(row) ?? id;
      if (eligibility !== true) {
        const reasonId = `${selName}-${encodeURIComponent(id).replace(/[^A-Za-z0-9-]/g, (c) => `_${c.charCodeAt(0).toString(16)}`)}-reason`;
        return (
          <SelectCell {...role('cell')} data-xds-select-cell="unavailable">
            <NotSelectable>
              <Checkbox
                disabled
                checked={false}
                readOnly
                aria-label={`Select ${name}`}
                aria-describedby={reasonId}
              />
              <SelectReason id={reasonId} data-xds-select-reason="">
                {eligibility.reason}
              </SelectReason>
            </NotSelectable>
          </SelectCell>
        );
      }
      const checked = eligibleSelected.includes(id);
      return (
        <SelectCell {...role('cell')} data-xds-select-cell="">
          <Checkbox
            name={selName}
            value={id}
            checked={checked}
            aria-label={`Select ${name}`}
            onChange={() =>
              sel.onChange(
                checked ? eligibleSelected.filter((x) => x !== id) : [...eligibleSelected, id],
              )
            }
          />
        </SelectCell>
      );
    };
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
      const cells: React.ReactNode[] = [];
      for (let index = 0; index < columns.length;) {
        const col = columns[index];
        const requested = col.colSpan?.(row) ?? 1;
        const span = Math.max(1, Math.min(Math.floor(requested), columns.length - index));
        const label = stacked ? stackedLabel(col, span) : undefined;
        const shared = {
          key: col.key,
          $align: col.align,
          ...(span > 1 ? { colSpan: span } : {}),
          ...(label ? { 'data-label': label } : {}),
          ...groupStartAttr(index),
        };
        cells.push(
          col.rowHeader ? (
            <RowHeaderCell {...role('rowheader')} scope="row" {...shared}>
              {renderCell(col, row)}
            </RowHeaderCell>
          ) : (
            <BodyCell {...role('cell')} {...shared}>
              {renderCell(col, row)}
            </BodyCell>
          ),
        );
        index += span;
      }
      const dataRow = (
        <GenericRow
          {...role('row')}
          key={key}
          $muted={tone === 'muted'}
          $paired={paired}
          $highlight={tone === 'highlight'}
          data-xds-row-tone={tone}
          {...(pair ? { 'data-xds-pair': paired ? 'selected' : '' } : {})}
          {...(sel && eligibleSelected.includes(sel.rowId(row)) ? { 'data-xds-selected': '' } : {})}
        >
          {renderSelectCell(row)}
          {renderPairCells(row, rowIndex)}
          {cells}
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
  // Group footers describe loaded rows, so they are left out while loading or on error.
  const showFooter =
    grouped && !loading && !error && segments.some((segment) => segment.group?.footer != null);

  // Measured head height, so a focused body cell can scroll clear of the sticky head.
  const headRef = useRef<HTMLTableSectionElement>(null);
  const [headHeight, setHeadHeight] = useState(0);
  const [groupRowHeight, setGroupRowHeight] = useState(0);
  useEffect(() => {
    const element = headRef.current;
    if (!stickyHeader || !element) return undefined;
    const measure = () => {
      setHeadHeight(Math.round(element.getBoundingClientRect().height));
      const first = element.firstElementChild as HTMLElement | null;
      setGroupRowHeight(
        first?.hasAttribute('data-xds-group-row')
          ? Math.round(first.getBoundingClientRect().height)
          : 0,
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [stickyHeader, columns.length, grouped]);

  const table = (
    <GenericTable
      {...role('table')}
      $stacked={stacked}
      $sticky={stickyHeader}
      $stickyOffset={stickyOffset}
      style={
        stickyHeader
          ? ({
              '--xds-sticky-head': `${headHeight}px`,
              '--xds-sticky-row1': `${groupRowHeight}px`,
            } as React.CSSProperties)
          : undefined
      }
      aria-busy={skeleton ? true : undefined}
    >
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
      {grouped ? (
        <>
          {pair ? <colgroup span={2} /> : null}
          {segments.map((segment) => (
            <colgroup
              key={`${segment.group?.key ?? 'ungrouped'}-${segment.start}`}
              span={segment.span}
            />
          ))}
          {rowActions ? <colgroup span={1} /> : null}
        </>
      ) : null}
      <thead {...role('rowgroup')} ref={headRef}>
        {grouped ? (
          <HeaderRow {...role('row')} data-xds-group-row="">
            {sel ? <GroupSpacerCell /> : null}
            {pair ? <GroupSpacerCell colSpan={2} data-xds-pair-spacer="" /> : null}
            {segments.map((segment) =>
              segment.group ? (
                <GroupHeaderCell
                  {...role('columnheader')}
                  key={`${segment.group.key}-${segment.start}`}
                  scope="colgroup"
                  colSpan={segment.span}
                  $align={groupAlign(segment.group)}
                  {...groupStartAttr(segment.start)}
                >
                  {segment.group.header}
                </GroupHeaderCell>
              ) : (
                <GroupSpacerCell
                  key={`spacer-${segment.start}`}
                  colSpan={segment.span}
                  {...groupStartAttr(segment.start)}
                />
              ),
            )}
            {rowActions ? <GroupSpacerCell /> : null}
          </HeaderRow>
        ) : null}
        <HeaderRow {...role('row')}>
          {sel ? (
            <SelectHeader {...role('columnheader')} scope="col">
              <VisuallyHidden>Select</VisuallyHidden>
            </SelectHeader>
          ) : null}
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
          {columns.map((col, index) => {
            const glyph = sortGlyph(col.sort);
            return (
              <HeaderCell
                {...role('columnheader')}
                key={col.key}
                $align={col.align}
                scope="col"
                {...groupStartAttr(index)}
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
      {showFooter ? (
        <tfoot {...role('rowgroup')}>
          <tr {...role('row')}>
            {sel ? <GroupSpacerCell /> : null}
            {pair ? <GroupSpacerCell colSpan={2} data-xds-pair-spacer="" /> : null}
            {segments.map((segment) =>
              segment.group?.footer !== undefined && segment.group.footer !== null ? (
                <FooterCell
                  {...role('cell')}
                  key={`${segment.group.key}-${segment.start}`}
                  colSpan={segment.span}
                  $align={groupAlign(segment.group)}
                  {...groupStartAttr(segment.start)}
                  {...(stacked && groupLabel(segment.group)
                    ? { 'data-label': groupLabel(segment.group) }
                    : {})}
                >
                  {segment.group.footer}
                </FooterCell>
              ) : (
                <GroupSpacerCell
                  key={`spacer-${segment.start}`}
                  colSpan={segment.span}
                  {...groupStartAttr(segment.start)}
                />
              ),
            )}
            {rowActions ? <GroupSpacerCell /> : null}
          </tr>
        </tfoot>
      ) : null}
    </GenericTable>
  );

  // Row selection (AIN-568): the fieldset names the group, and the select-all bar sits outside the
  // table so it stays visible in the stacked layout, where the head row is visually hidden.
  const withSelection = (node: React.ReactNode) => {
    if (!sel) return node;
    const eligibleIds = eligibleSelectIds;
    const chosen = eligibleIds.filter((id) => eligibleSelected.includes(id));
    const all = eligibleIds.length > 0 && chosen.length === eligibleIds.length;
    const some = chosen.length > 0 && !all;
    return (
      <SelectFieldset>
        <SelectLegend>{sel.legend}</SelectLegend>
        <SelectAllBar>
          <Checkbox
            checked={all}
            ref={(el: HTMLInputElement | null) => {
              if (el) el.indeterminate = some;
            }}
            disabled={Boolean(skeleton || loading || error) || eligibleIds.length === 0}
            label={sel.selectAllLabel ?? `Select all ${eligibleIds.length} eligible rows`}
            onChange={() => sel.onChange(all ? [] : Array.from(new Set(eligibleIds)))}
          />
          <SelectCount aria-live="polite">{`${chosen.length} of ${eligibleIds.length} selected`}</SelectCount>
        </SelectAllBar>
        {node}
      </SelectFieldset>
    );
  };

  // A table that always stacks never scrolls sideways, so it needs no scroll region.
  if (stacked === 'always') return withSelection(table);

  // The region is named by the caption, or by `regionLabel` when there is no caption.
  return withSelection(
    <TableScrollRegion
      passThrough={stickyHeader}
      {...(caption ? { 'aria-labelledby': captionId } : { 'aria-label': regionLabel })}
    >
      {table}
    </TableScrollRegion>,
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
