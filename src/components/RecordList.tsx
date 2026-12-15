import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import styled, { css } from 'styled-components';
import { colors } from '../colors.js';
import { radii, spacing, typography } from '../tokens.js';
import { Button } from './Button.js';
import { MenuButton, type MenuButtonEntry } from './MenuButton.js';
import { Modal } from './Modal.js';
import { StatusToast } from './StatusToast.js';

/** Nesting depth of a record list. Level 1 is a top-level list; level 3 is the deepest allowed. */
export type RecordListDepth = 1 | 2 | 3;

/** Row status, shown as text (glyph + word), never colour alone. Counts include descendants. */
export type RecordListRowStatus =
  { kind: 'complete' } | { kind: 'issues'; count: number } | { kind: 'none' };

/** What the remove confirmation says about a row that holds data. */
export type RecordListRemoveSummary = {
  /** What the row holds, e.g. "12 values, 2 buildings, 3 protections". */
  holds: string;
  /** The key figure in its own currency, e.g. "TIV USD 39,050,000.00". */
  keyFigure?: string;
  /** What happens after removal, e.g. "Location 3 keeps its number." */
  after?: string;
};

export type RecordListRow = {
  /**
   * Stable row id (the shape's `_rowId`). Never derived from the index; reorder changes
   * order only, never ids or values.
   */
  rowId: string;
  /**
   * Stable item label, e.g. "Location 3" or "Loc 07". Assign it once, when the row is
   * created, and never renumber it after a move or removal (PM 11131 Q2): slips,
   * schedules of values and bordereaux cite these numbers. See `formatRecordItemLabel`.
   */
  label: string;
  /** Secondary identity, e.g. the address "14 Harbour Road, Portland ME". */
  sublabel?: string;
  /** Up to 3 pre-formatted values, aligned to `summaryColumns`. */
  summary?: React.ReactNode[];
  status?: RecordListRowStatus;
  /** True when the row holds any value: removing it asks for confirmation. Otherwise it's removed at once with Undo. */
  holdsData: boolean;
  removeSummary?: RecordListRemoveSummary;
};

export type RecordListSummaryColumn = {
  key: string;
  /** Column label, e.g. "TIV" or "Construction". */
  label: string;
  /** `end` for money and counts (tabular figures). Defaults to `start`. */
  align?: 'start' | 'end';
  /** Column width in px at wide container widths. Defaults to 160. */
  width?: number;
};

/** One entry of the validation summary: a path link plus a message that says how to fix it. */
export type RecordListError = {
  /** "Location 2 › Building 1 › Protection 2" */
  pathLabel: string;
  message: string;
  /** Row ids from this list down, then the field id; passed to `onErrorActivate`. */
  target: string[];
};

/** A row removed in an earlier version whose values are kept as detached values (AIN-249). */
export type RecordListDetached = {
  /** "Location 4 · 9 Quay Lane" */
  label: string;
  /** Version the values come from, e.g. "v3". */
  fromVersion: string;
  /** Version the row was removed in, e.g. "v4". */
  removedIn?: string;
  historyHref: string;
};

export type RecordListProps = {
  /** Stable id, e.g. the shape path `locations`. Prefixes every inner id. */
  id: string;
  /** "Locations" */
  title: string;
  /** Singular noun, lower case: "location" → "Add location", "Keep location". */
  itemNoun: string;
  /** Plural noun. Defaults to `itemNoun` + "s". */
  itemNounPlural?: string;
  /** 1, 2 or 3. Sets the heading level (depth + 2), the rail and the level tag. */
  depth?: RecordListDepth;
  /**
   * `hidden` drops the visible heading when the list sits under a heading of its own (a
   * FormSection or SectionHeader titled the same). `title` stays the list's accessible name
   * and the "{title}" in the error summary; the count line, notes, Add button and footers still
   * render. The heading is a visually hidden span, not a heading, so heading navigation does not
   * announce the title twice. Only honoured at depth 1; nested lists always show their heading.
   * Default `visible`.
   */
  headingVisibility?: 'visible' | 'hidden';
  /** Where a nested list sits, e.g. "Location 2 › Buildings". Shown at depth ≥ 2. */
  path?: string;
  /** Label of the parent row, e.g. "Location 2" → "Add building to Location 2". */
  parentLabel?: string;
  rows: RecordListRow[];
  summaryColumns?: RecordListSummaryColumn[];
  /** Controlled: ids of the open rows. */
  expandedRowIds: string[];
  onToggleRow: (rowId: string) => void;
  /** Renders a row's fields (and any nested record list). The body stays mounted while collapsed. */
  renderRow: (rowId: string) => React.ReactNode;
  minItems?: number;
  maxItems?: number;
  onAdd?: () => void;
  /** Called after the confirmation (rows that hold data) or at once (empty rows). */
  onRemove?: (rowId: string) => void;
  /** Offered as Undo after an empty row is removed. */
  onUndoRemove?: (rowId: string) => void;
  /** Move a row to a 0-based index. Without it there is no reorder. */
  onMove?: (rowId: string, toIndex: number) => void;
  /** Validation summary entries, shown after Save. */
  errors?: RecordListError[];
  /** A summary link was activated: expand the ancestors of `target` and focus the field. */
  onErrorActivate?: (target: string[]) => void;
  /** Shown beside Add when the list is below `minItems` after Save, e.g. "Add at least 1 location to save v4." */
  minItemsError?: string;
  detached?: RecordListDetached[];
  /** A totals line, e.g. per-currency TIV. Never sum across currencies. */
  totals?: React.ReactNode;
  readOnly?: boolean;
  /** Why the list is read-only and the way forward. */
  readOnlyReason?: string;
  disabled?: boolean;
  loading?: boolean;
  /** The specific next step when the list is empty. */
  emptyText?: React.ReactNode;
  /** Where the Undo toast renders. Defaults to `fixed`. */
  toastPosition?: 'fixed' | 'inline';
  className?: string;
};

const DEFAULT_COLUMN_WIDTH = 160;
const MAX_DEPTH = 3;
const MAX_SUMMARY_COLUMNS = 3;

const isDev = (): boolean => {
  try {
    return (
      (globalThis as { process?: { env?: { NODE_ENV?: string } } }).process?.env?.NODE_ENV !==
      'production'
    );
  } catch {
    return false;
  }
};

/**
 * Fills a stable item-label template, e.g. `formatRecordItemLabel('Location {seq}', { seq: 3 })`
 * → "Location 3", or `('Loc {locationNumber}', { locationNumber: '07' })` → "Loc 07".
 * `seq` should be a per-list counter assigned once at creation and persisted with `_rowId`,
 * never the row's index. Unknown placeholders are left as written.
 */
export function formatRecordItemLabel(
  template: string,
  values: Record<string, string | number | null | undefined>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key];
    return value === null || value === undefined || value === '' ? match : String(value);
  });
}

/** "3 of up to 50 · at least 1" (parts are left out when there is no limit). */
export function recordListCountText(count: number, minItems?: number, maxItems?: number): string {
  const head = maxItems !== undefined ? `${count} of up to ${maxItems}` : `${count}`;
  return minItems !== undefined && minItems > 0 ? `${head} · at least ${minItems}` : head;
}

const issueText = (count: number): string => `${count} ${count === 1 ? 'issue' : 'issues'}`;

const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/* ------------------------------------------------------------------ styles */

const Root = styled.div<{ $depth: RecordListDepth }>`
  font-family: ${typography.fontFamily};
  color: ${colors.text.primary};
  container-type: inline-size;
  min-width: 0;

  ${({ $depth }) =>
    $depth > 1 &&
    css`
      border-left: 2px ${$depth === 3 ? 'dotted' : 'solid'} ${colors.outline};
      padding-left: ${spacing.md}px;
    `}
`;

const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: ${spacing.xs}px ${spacing.md}px;
  margin-bottom: ${spacing.sm}px;
`;

const TitleBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const LevelLine = styled.p`
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  gap: ${spacing.sm}px;
  font-family: ${typography.labelFamily};
  font-size: ${typography.sizes.xs}px;
  letter-spacing: 0.04em;
  color: ${colors.onSurfaceVariant};
`;

const LevelTag = styled.span`
  text-transform: uppercase;
`;

const Heading = styled.h3<{ $hidden?: boolean }>`
  margin: 0;
  ${({ $hidden }) =>
    $hidden &&
    css`
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
      border: 0;
    `}
  font-size: ${typography.sizes.md}px;
  font-weight: ${typography.weights.semibold};
  line-height: 1.4;
`;

const Count = styled.p`
  margin: 0;
  font-size: ${typography.sizes.xs}px;
  color: ${colors.onSurfaceVariant};
  font-variant-numeric: tabular-nums;
`;

const Note = styled.p<{ $tone?: 'error' }>`
  margin: 0 0 ${spacing.sm}px;
  font-size: ${typography.sizes.sm}px;
  line-height: 1.5;
  color: ${({ $tone }) => ($tone === 'error' ? colors.error : colors.onSurfaceVariant)};
  font-weight: ${({ $tone }) =>
    $tone === 'error' ? typography.weights.semibold : typography.weights.regular};
`;

const ColumnHeads = styled.div`
  display: grid;
  gap: ${spacing.sm}px;
  padding: 0 ${spacing.sm}px ${spacing.xs}px;
  font-family: ${typography.labelFamily};
  font-size: ${typography.sizes.xs}px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: ${colors.onSurfaceVariant};

  @container (max-width: 639px) {
    display: none;
  }
`;

const List = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid ${colors.outlineVariant};
`;

const Item = styled.li<{ $grabbed: boolean }>`
  border-bottom: 1px solid ${colors.outlineVariant};
  background: ${colors.surface};

  ${({ $grabbed }) =>
    $grabbed &&
    css`
      outline: 2px dashed ${colors.primary};
      outline-offset: -2px;
    `}
`;

/* The strip: handle · disclosure (label + sublabel) · summary columns · status · menu. */
const Strip = styled.div`
  display: grid;
  align-items: center;
  gap: ${spacing.sm}px;
  min-height: 48px;
  padding: ${spacing.xs}px ${spacing.sm}px;

  /* Narrow containers: two rows. Row 1 is handle · label · menu; row 2 is the first
     summary column with the status beside it, under the label (design decision 13). */
  @container (max-width: 639px) {
    grid-template-columns: var(--xds-record-list-narrow-cols) !important;
    grid-template-areas: var(--xds-record-list-narrow-areas);
    row-gap: ${spacing.xs}px;

    & > [data-area='h'] {
      grid-area: h;
    }
    & > [data-area='d'] {
      grid-area: d;
    }
    /* Money is never truncated: it wraps at a narrow width instead. */
    & > [data-area='c'] {
      grid-area: c;
      text-align: left;
      white-space: normal;
      overflow: visible;
    }
    & > [data-area='s'] {
      grid-area: s;
      text-align: left;
    }
    & > [data-area='m'] {
      grid-area: m;
    }
  }
`;

const iconButton = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: ${radii.sm}px;
  background: transparent;
  color: ${colors.onSurfaceVariant};
  cursor: pointer;

  &:hover {
    background: ${colors.surfaceContainerHigh};
  }

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }

  @media (max-width: 768px) {
    width: 44px;
    height: 44px;
  }

  @media (forced-colors: active) {
    color: ButtonText;
  }
`;

const Handle = styled.button`
  ${iconButton}
  cursor: grab;

  &[aria-pressed='true'] {
    border-color: ${colors.primary};
    color: ${colors.text.primary};
  }
`;

const Disclosure = styled.button`
  display: inline-flex;
  align-items: center;
  gap: ${spacing.sm}px;
  min-width: 0;
  min-height: 32px;
  padding: ${spacing.xs}px;
  margin: -${spacing.xs}px;
  border: none;
  border-radius: ${radii.sm}px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:hover > span:first-child {
    background: ${colors.surfaceContainerHigh};
  }

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }

  @media (max-width: 768px) {
    min-height: 44px;
  }
`;

const Chevron = styled.span<{ $open: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border: 1px solid ${colors.outline};
  border-radius: ${radii.sm}px;
  color: ${colors.onSurfaceVariant};

  & > svg {
    transition: transform 0.2s ease;
    transform: rotate(${({ $open }) => ($open ? '0deg' : '-90deg')});
  }

  @media (prefers-reduced-motion: reduce) {
    & > svg {
      transition: none;
    }
  }
`;

const LabelStack = styled.span`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: ${spacing.sm}px;
  min-width: 0;
`;

const ItemLabel = styled.span`
  font-size: ${typography.sizes.sm}px;
  font-weight: ${typography.weights.semibold};
  white-space: nowrap;
`;

// The sublabel (a risk address) is the row's identity, so it wraps in full and is never
// truncated (AIN-462 g, Design 11850 / Design Review 11862): the state and postcode fix the cat
// zone. Below 640 px it takes its own line; at 640 px and wider it sits beside the label and wraps
// under it only when it doesn't fit.
const ItemSublabel = styled.span`
  font-size: ${typography.sizes.sm}px;
  color: ${colors.onSurfaceVariant};
  overflow-wrap: anywhere;
  min-width: 0;
  max-width: 100%;

  @container (max-width: 639px) {
    flex-basis: 100%;
  }
`;

// Stays inline (not the usual absolute visually-hidden box): a block-level box would add a space
// to the accessible name ("Location 2 , 9 Quay Lane"). clip-path hides the glyph; it keeps its
// few pixels of advance, inside the nowrap label.
const VisuallyHiddenSeparator = styled.span`
  display: inline;
  clip-path: inset(50%);
`;

const Cell = styled.span<{ $align: 'start' | 'end'; $narrowHidden?: boolean }>`
  min-width: 0;
  font-size: ${typography.sizes.sm}px;
  text-align: ${({ $align }) => ($align === 'end' ? 'right' : 'left')};
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  ${({ $narrowHidden }) =>
    $narrowHidden &&
    css`
      @container (max-width: 639px) {
        display: none;
      }
    `}
`;

const HiddenLabel = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
`;

const StatusText = styled.span<{ $tone?: 'error' }>`
  font-size: ${typography.sizes.xs}px;
  white-space: nowrap;
  text-align: right;
  font-weight: ${({ $tone }) =>
    $tone === 'error' ? typography.weights.semibold : typography.weights.regular};
  color: ${({ $tone }) => ($tone === 'error' ? colors.error : colors.onSurfaceVariant)};
`;

const Body = styled.div`
  padding: ${spacing.sm}px ${spacing.md}px ${spacing.md}px;
  padding-left: ${spacing.md + 32 + spacing.sm}px;

  &[hidden] {
    display: none;
  }

  @container (max-width: 639px) {
    padding-left: ${spacing.sm}px;
  }
`;

const Footer = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${spacing.sm}px ${spacing.md}px;
  padding-top: ${spacing.sm}px;

  & > button {
    @media (max-width: 768px) {
      min-height: 44px;
    }
  }
`;

const FooterNote = styled.span<{ $tone?: 'error' }>`
  font-size: ${typography.sizes.sm}px;
  line-height: 1.5;
  color: ${({ $tone }) => ($tone === 'error' ? colors.error : colors.onSurfaceVariant)};
  font-weight: ${({ $tone }) =>
    $tone === 'error' ? typography.weights.semibold : typography.weights.regular};
`;

const Totals = styled.div`
  margin-top: ${spacing.sm}px;
  font-size: ${typography.sizes.sm}px;
  font-variant-numeric: tabular-nums;
  color: ${colors.text.primary};
`;

const Summary = styled.div`
  margin-bottom: ${spacing.md}px;
  padding: ${spacing.sm}px ${spacing.md}px;
  border: 1px solid ${colors.error};
  border-left-width: 3px;
  border-radius: ${radii.sm}px;
  background: ${colors.surface};

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
`;

const SummaryHeading = styled.h4`
  margin: 0 0 ${spacing.xs}px;
  font-size: ${typography.sizes.sm}px;
  font-weight: ${typography.weights.semibold};
  color: ${colors.text.primary};
`;

const SummaryList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: ${spacing.xs}px;
  font-size: ${typography.sizes.sm}px;
  line-height: 1.5;
`;

const LinkButton = styled.button`
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-weight: ${typography.weights.semibold};
  color: ${colors.primary};
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
`;

const DetachedList = styled.ul`
  margin: ${spacing.sm}px 0 0;
  padding: 0;
  list-style: none;
  font-size: ${typography.sizes.sm}px;
  color: ${colors.onSurfaceVariant};

  & > li {
    display: flex;
    flex-wrap: wrap;
    gap: ${spacing.xs}px ${spacing.sm}px;
    padding: ${spacing.xs}px ${spacing.sm}px;
    border-bottom: 1px dashed ${colors.outlineVariant};
  }

  & a {
    color: ${colors.primary};
    font-weight: ${typography.weights.semibold};
  }

  & a:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
`;

const Skeleton = styled.div`
  height: 48px;
  border-bottom: 1px solid ${colors.outlineVariant};
  display: flex;
  align-items: center;
  padding: 0 ${spacing.sm}px;

  &::before {
    content: '';
    display: block;
    width: 40%;
    height: 12px;
    border-radius: ${radii.sm}px;
    background: ${colors.surfaceContainerHigh};
  }
`;

const Empty = styled.div`
  padding: ${spacing.md}px ${spacing.sm}px;
  font-size: ${typography.sizes.sm}px;
  line-height: 1.5;
  color: ${colors.onSurfaceVariant};
  border-bottom: 1px solid ${colors.outlineVariant};
`;

const ConfirmList = styled.dl`
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: ${spacing.xs}px ${spacing.md}px;
  margin: ${spacing.md}px 0 0;
  font-size: ${typography.sizes.sm}px;

  & dt {
    color: ${colors.onSurfaceVariant};
  }

  & dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
`;

const PositionSelect = styled.select`
  display: block;
  width: 100%;
  min-height: 40px;
  margin-top: ${spacing.xs}px;
  padding: 0 ${spacing.sm}px;
  border: 1px solid ${colors.outline};
  border-radius: ${radii.sm}px;
  background: ${colors.surface};
  color: ${colors.text.primary};
  font: inherit;

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
`;

const HandleIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
    <circle cx="9" cy="6" r="1.6" />
    <circle cx="15" cy="6" r="1.6" />
    <circle cx="9" cy="12" r="1.6" />
    <circle cx="15" cy="12" r="1.6" />
    <circle cx="9" cy="18" r="1.6" />
    <circle cx="15" cy="18" r="1.6" />
  </svg>
);

const ChevronIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const headingTags = { 1: 'h3', 2: 'h4', 3: 'h5' } as const;
const summaryHeadingTags = { 1: 'h4', 2: 'h5', 3: 'h6' } as const;

type Grab = { rowId: string; fromIndex: number };
type ConfirmState = { rowId: string } | null;
type MoveDialogState = { rowId: string; toIndex: number } | null;
type Toast = { rowId: string; message: string; key: number } | null;

/**
 * A repeatable form list (locations, buildings, protections) drawn as aligned "ledger
 * strips" that open in place. Presentational: the renderer owns rows, ids, labels,
 * validation and persistence, and passes formatted values and callbacks.
 *
 * - Item labels are stable and come from the caller; reorder and removal never renumber.
 * - Reorder never needs dragging (WCAG 2.5.7): the handle (Space, ↑/↓, Enter, Esc, announced
 *   politely), Alt+↑/↓ on the row, or the row menu (Move up / Move down / Move to position…).
 * - Removing a row that holds data opens a named alertdialog saying the values are kept as
 *   detached values, not deleted; focus starts on Keep and Remove is the visually quieter
 *   action. An empty row is removed at once with Undo.
 * - Nests to 3 levels with a rail, a "Level n of 3" tag, a path and a stepping heading level.
 */
export const RecordList: React.FC<RecordListProps> = ({
  id,
  title,
  itemNoun,
  itemNounPlural,
  depth = 1,
  headingVisibility = 'visible',
  path,
  parentLabel,
  rows,
  summaryColumns = [],
  expandedRowIds,
  onToggleRow,
  renderRow,
  minItems,
  maxItems,
  onAdd,
  onRemove,
  onUndoRemove,
  onMove,
  errors,
  onErrorActivate,
  minItemsError,
  detached,
  totals,
  readOnly = false,
  readOnlyReason,
  disabled = false,
  loading = false,
  emptyText,
  toastPosition = 'fixed',
  className,
}) => {
  const plural = itemNounPlural ?? `${itemNoun}s`;
  const safeDepth: RecordListDepth = depth > MAX_DEPTH ? MAX_DEPTH : depth;
  const columns = summaryColumns.slice(0, MAX_SUMMARY_COLUMNS);
  const editable = !readOnly && !disabled && !loading;
  const canReorder = editable && Boolean(onMove) && rows.length > 1;
  const canRemove = editable && Boolean(onRemove);
  const atMax = maxItems !== undefined && rows.length >= maxItems;
  const instanceId = useId();

  const headingId = `${id}-heading`;
  const countId = `${id}-count`;
  const reasonId = `${id}-readonly-reason`;
  const addReasonId = `${id}-add-reason`;
  const minErrorId = `${id}-min-error`;
  const reorderHelpId = `${id}-reorder-help`;
  const summaryId = `${id}-errors`;
  const rowDomId = (rowId: string) => `${id}-row-${rowId}`;
  const toggleId = (rowId: string) => `${rowDomId(rowId)}-toggle`;
  const handleId = (rowId: string) => `${rowDomId(rowId)}-handle`;
  const bodyId = (rowId: string) => `${rowDomId(rowId)}-body`;
  const addId = `${id}-add`;

  const [grab, setGrab] = useState<Grab | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [moveDialog, setMoveDialog] = useState<MoveDialogState>(null);
  const [toast, setToast] = useState<Toast>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const moveSelectRef = useRef<HTMLSelectElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const pendingFocusRef = useRef<string | null>(null);
  const addPendingRef = useRef<Set<string> | null>(null);
  const toastCounter = useRef(0);

  if (isDev()) {
    if (depth > MAX_DEPTH) {
      console.warn(
        `RecordList "${id}": depth ${depth} exceeds the limit of ${MAX_DEPTH}. The shape validator refuses it (depth_exceeded).`,
      );
    }
    if (summaryColumns.length > MAX_SUMMARY_COLUMNS) {
      console.warn(
        `RecordList "${id}": only the first ${MAX_SUMMARY_COLUMNS} summary columns are shown.`,
      );
    }
  }

  const duplicateLabels = rows
    .map((r) => r.label)
    .filter((label, i, all) => all.indexOf(label) !== i)
    .join(', ');
  useEffect(() => {
    if (duplicateLabels && isDev()) {
      console.warn(
        `RecordList "${id}": item labels must be unique and stable; duplicated: ${duplicateLabels}.`,
      );
    }
  }, [duplicateLabels, id]);

  const indexOf = useCallback((rowId: string) => rows.findIndex((r) => r.rowId === rowId), [rows]);
  const rowById = (rowId: string) => rows.find((r) => r.rowId === rowId);

  const positionText = (label: string, index: number) =>
    `${label} is at position ${index + 1} of ${rows.length}.`;

  const move = (rowId: string, toIndex: number) => {
    const row = rowById(rowId);
    if (!row || !onMove) return;
    const bounded = Math.max(0, Math.min(rows.length - 1, toIndex));
    if (bounded !== indexOf(rowId)) onMove(rowId, bounded);
    setAnnouncement(`${row.label} moved. ${positionText(row.label, bounded)}`);
  };

  // Keep focus on the moved row's control after React reorders the list items.
  const refocusRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    const target = refocusRef.current;
    if (!target) return;
    refocusRef.current = null;
    const el = document.getElementById(target);
    if (el && document.activeElement !== el) el.focus();
  });

  // Focus after removal (the previous row, else the next, else Add) and after Add (the new row).
  useEffect(() => {
    const target = pendingFocusRef.current;
    if (target) {
      pendingFocusRef.current = null;
      document.getElementById(target)?.focus();
    }
    const before = addPendingRef.current;
    if (before) {
      const added = rows.find((r) => !before.has(r.rowId));
      if (added) {
        addPendingRef.current = null;
        const body = document.getElementById(bodyId(added.rowId));
        const first =
          body && !body.hidden
            ? body.querySelector<HTMLElement>(
                'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])',
              )
            : null;
        (first ?? document.getElementById(toggleId(added.rowId)))?.focus();
      }
    }
  });

  const onHandleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, row: RecordListRow) => {
    const index = indexOf(row.rowId);
    if (!grab || grab.rowId !== row.rowId) {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        setGrab({ rowId: row.rowId, fromIndex: index });
        setAnnouncement(
          `${row.label} picked up. ${positionText(row.label, index)} Use the up and down arrow keys to move it, Enter to drop it, Escape to cancel.`,
        );
      }
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const to = index + (event.key === 'ArrowUp' ? -1 : 1);
      if (to < 0 || to >= rows.length) {
        setAnnouncement(
          `${row.label} is already ${to < 0 ? 'first' : 'last'}. ${positionText(row.label, index)}`,
        );
        return;
      }
      refocusRef.current = handleId(row.rowId);
      move(row.rowId, to);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setGrab(null);
      setAnnouncement(`${row.label} dropped. ${positionText(row.label, index)}`);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      const from = grab.fromIndex;
      setGrab(null);
      refocusRef.current = handleId(row.rowId);
      if (from !== index && onMove) onMove(row.rowId, from);
      setAnnouncement(`Move cancelled. ${row.label} is back at position ${from + 1}.`);
    } else if (event.key === 'Tab') {
      setGrab(null);
    }
  };

  const onStripKeyDown = (event: React.KeyboardEvent<HTMLDivElement>, row: RecordListRow) => {
    if (!canReorder || !event.altKey) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    const index = indexOf(row.rowId);
    const to = index + (event.key === 'ArrowUp' ? -1 : 1);
    if (to < 0 || to >= rows.length) return;
    event.preventDefault();
    const active = document.activeElement as HTMLElement | null;
    if (active?.id) refocusRef.current = active.id;
    move(row.rowId, to);
  };

  const menuTrigger = (rowId: string): HTMLElement | null =>
    document
      .getElementById(rowDomId(rowId))
      ?.querySelector<HTMLElement>('[aria-haspopup="menu"], [aria-haspopup="true"]') ?? null;

  const focusAfterRemoval = (rowId: string) => {
    const index = indexOf(rowId);
    const neighbour = rows[index - 1] ?? rows[index + 1];
    pendingFocusRef.current = neighbour ? toggleId(neighbour.rowId) : addId;
  };

  const requestRemove = (row: RecordListRow) => {
    if (!onRemove) return;
    if (row.holdsData) {
      returnFocusRef.current = menuTrigger(row.rowId);
      setConfirm({ rowId: row.rowId });
      return;
    }
    focusAfterRemoval(row.rowId);
    onRemove(row.rowId);
    toastCounter.current += 1;
    setToast({ rowId: row.rowId, message: `${row.label} removed.`, key: toastCounter.current });
  };

  const confirmRemove = () => {
    if (!confirm || !onRemove) return;
    const rowId = confirm.rowId;
    focusAfterRemoval(rowId);
    returnFocusRef.current = null;
    setConfirm(null);
    onRemove(rowId);
  };

  const menuItems = (row: RecordListRow, index: number): MenuButtonEntry[] => {
    const items: MenuButtonEntry[] = [];
    if (canReorder) {
      const first = index === 0;
      const last = index === rows.length - 1;
      items.push(
        {
          id: 'up',
          label: 'Move up',
          hint: first ? 'Already first.' : 'Alt+↑',
          disabled: first,
          onSelect: () => {
            refocusRef.current = null;
            move(row.rowId, index - 1);
          },
        },
        {
          id: 'down',
          label: 'Move down',
          hint: last ? 'Already last.' : 'Alt+↓',
          disabled: last,
          onSelect: () => move(row.rowId, index + 1),
        },
        {
          id: 'to',
          label: 'Move to position…',
          onSelect: () => {
            returnFocusRef.current = menuTrigger(row.rowId);
            setMoveDialog({ rowId: row.rowId, toIndex: index });
          },
        },
      );
    }
    if (canRemove) {
      if (items.length > 0) items.push({ type: 'separator', id: 'sep' });
      items.push({
        id: 'remove',
        label: `Remove ${row.label}${row.holdsData ? '…' : ''}`,
        hint: row.holdsData ? 'Asks to confirm. Values are kept as detached.' : undefined,
        onSelect: () => requestRemove(row),
      });
    }
    return items;
  };

  // Grid template shared by the column heads and every strip, so summary columns align.
  const handleCol = canReorder ? '32px ' : '';
  const menuCol = canReorder || canRemove ? ' 32px' : '';
  const columnCols = columns.map((c) => `${c.width ?? DEFAULT_COLUMN_WIDTH}px`).join(' ');
  const template = `${handleCol}minmax(0, 1fr)${columnCols ? ` ${columnCols}` : ''} 112px${menuCol}`;
  const narrowHandle = canReorder ? 'max-content ' : '';
  const narrowMenu = menuCol ? ' max-content' : '';
  const narrowCols = `${narrowHandle}minmax(0, 1fr) auto${narrowMenu}`;
  const rowOne = `${canReorder ? 'h ' : ''}d d${menuCol ? ' m' : ''}`;
  const pad = (area: string) => `${canReorder ? '. ' : ''}${area} ${area}${menuCol ? ' .' : ''}`;
  const narrowRows = [rowOne, ...(columns.length > 0 ? [pad('c')] : []), pad('s')];
  const narrowAreas = narrowRows.map((r) => `"${r}"`).join(' ');

  const headingHidden = headingVisibility === 'hidden' && safeDepth === 1;
  const Heading_ = headingHidden ? 'span' : headingTags[safeDepth];
  const SummaryHeading_ = summaryHeadingTags[safeDepth];

  const addLabel =
    rows.length === 0
      ? `Add first ${itemNoun}`
      : parentLabel
        ? `Add ${itemNoun} to ${parentLabel}`
        : `Add ${itemNoun}`;

  const addDescribedBy = [atMax ? addReasonId : null, minItemsError ? minErrorId : null]
    .filter(Boolean)
    .join(' ');

  const confirmRow = confirm ? rowById(confirm.rowId) : undefined;
  const moveRow = moveDialog ? rowById(moveDialog.rowId) : undefined;
  const confirmBodyId = `${id}-remove-consequence`;
  const moveSelectId = `${id}-move-position`;

  return (
    <Root
      $depth={safeDepth}
      id={id}
      role="group"
      aria-labelledby={headingId}
      aria-describedby={[countId, readOnly && readOnlyReason ? reasonId : null]
        .filter(Boolean)
        .join(' ')}
      aria-busy={loading || undefined}
      className={className}
      data-xds-depth={safeDepth}
      data-xds-readonly={readOnly ? 'true' : undefined}
    >
      <Header>
        <TitleBlock>
          {safeDepth > 1 && (
            <LevelLine>
              <LevelTag>
                Level {safeDepth} of {MAX_DEPTH}
              </LevelTag>
              {path && <span>{path}</span>}
            </LevelLine>
          )}
          <Heading as={Heading_} id={headingId} $hidden={headingHidden}>
            {title}
          </Heading>
        </TitleBlock>
        <Count id={countId}>{recordListCountText(rows.length, minItems, maxItems)}</Count>
      </Header>

      {readOnly && readOnlyReason && <Note id={reasonId}>{readOnlyReason}</Note>}

      {errors && errors.length > 0 && (
        <Summary id={summaryId} tabIndex={-1} aria-labelledby={`${summaryId}-heading`}>
          <SummaryHeading as={SummaryHeading_} id={`${summaryId}-heading`}>
            {capitalise(issueText(errors.length))} to fix in {title}
          </SummaryHeading>
          <SummaryList>
            {errors.map((error, i) => (
              <li key={`${error.target.join('/')}-${i}`}>
                <LinkButton type="button" onClick={() => onErrorActivate?.(error.target)}>
                  {error.pathLabel}
                </LinkButton>
                {': '}
                {error.message}
              </li>
            ))}
          </SummaryList>
        </Summary>
      )}

      {canReorder && (
        <HiddenLabel id={reorderHelpId}>
          Press Space to pick up, the up and down arrow keys to move, Enter to drop, Escape to
          cancel.
        </HiddenLabel>
      )}

      {columns.length > 0 && rows.length > 0 && !loading && (
        <ColumnHeads aria-hidden="true" style={{ gridTemplateColumns: template }}>
          {canReorder && <span />}
          <span>{capitalise(itemNoun)}</span>
          {columns.map((c) => (
            <span key={c.key} style={{ textAlign: c.align === 'end' ? 'right' : 'left' }}>
              {c.label}
            </span>
          ))}
          <span style={{ textAlign: 'right' }}>Status</span>
          {menuCol && <span />}
        </ColumnHeads>
      )}

      {loading ? (
        <List aria-label={`Loading ${plural}`}>
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <Skeleton />
            </li>
          ))}
        </List>
      ) : rows.length === 0 ? (
        <Empty>{emptyText ?? `No ${plural} yet.`}</Empty>
      ) : (
        <List aria-labelledby={headingId}>
          {rows.map((row, index) => {
            const open = expandedRowIds.includes(row.rowId);
            const grabbed = grab?.rowId === row.rowId;
            const status = row.status ?? { kind: 'none' };
            const statusId = `${rowDomId(row.rowId)}-status`;
            const items = editable ? menuItems(row, index) : [];
            return (
              <Item
                key={row.rowId}
                id={rowDomId(row.rowId)}
                $grabbed={grabbed}
                data-row-id={row.rowId}
              >
                <Strip
                  style={
                    {
                      gridTemplateColumns: template,
                      '--xds-record-list-narrow-cols': narrowCols,
                      '--xds-record-list-narrow-areas': narrowAreas,
                    } as React.CSSProperties
                  }
                  onKeyDown={(e) => onStripKeyDown(e, row)}
                >
                  {canReorder && (
                    <Handle
                      data-area="h"
                      type="button"
                      id={handleId(row.rowId)}
                      aria-label={`Reorder ${row.label}`}
                      aria-describedby={reorderHelpId}
                      aria-pressed={grabbed}
                      onKeyDown={(e) => onHandleKeyDown(e, row)}
                      onBlur={() => {
                        if (grabbed && refocusRef.current !== handleId(row.rowId)) {
                          window.setTimeout(() => {
                            if (document.activeElement?.id !== handleId(row.rowId)) setGrab(null);
                          }, 0);
                        }
                      }}
                    >
                      <HandleIcon />
                    </Handle>
                  )}
                  <Disclosure
                    data-area="d"
                    type="button"
                    id={toggleId(row.rowId)}
                    aria-expanded={open}
                    aria-controls={bodyId(row.rowId)}
                    aria-describedby={status.kind !== 'none' ? statusId : undefined}
                    onClick={() => onToggleRow(row.rowId)}
                  >
                    <Chevron $open={open} aria-hidden="true">
                      <ChevronIcon />
                    </Chevron>
                    <LabelStack>
                      <ItemLabel>
                        {row.label}
                        {/* Spoken pause between label and address in the button's name:
                            "Location 2, 9 Quay Lane…", not "Location 29 Quay Lane…". It sits
                            inside the label so the name has no stray space before the comma. */}
                        {row.sublabel && <VisuallyHiddenSeparator>,</VisuallyHiddenSeparator>}
                      </ItemLabel>
                      {row.sublabel && <ItemSublabel>{row.sublabel}</ItemSublabel>}
                    </LabelStack>
                  </Disclosure>
                  {columns.map((c, ci) => (
                    <Cell
                      key={c.key}
                      $align={c.align ?? 'start'}
                      $narrowHidden={ci > 0}
                      data-area={ci === 0 ? 'c' : undefined}
                    >
                      <HiddenLabel>{c.label}: </HiddenLabel>
                      {row.summary?.[ci] ?? '—'}
                    </Cell>
                  ))}
                  <StatusText
                    data-area="s"
                    id={status.kind !== 'none' ? statusId : undefined}
                    $tone={status.kind === 'issues' && status.count > 0 ? 'error' : undefined}
                  >
                    {status.kind === 'complete' && (
                      <>
                        <span aria-hidden="true">✓ </span>Complete
                      </>
                    )}
                    {status.kind === 'issues' && (
                      <>
                        <span aria-hidden="true">● </span>
                        {issueText(status.count)}
                      </>
                    )}
                  </StatusText>
                  {menuCol &&
                    (items.length > 0 ? (
                      <span data-area="m">
                        <MenuButton label={`Actions for ${row.label}`} items={items} size="sm" />
                      </span>
                    ) : (
                      <span data-area="m" />
                    ))}
                </Strip>
                <Body
                  id={bodyId(row.rowId)}
                  role="group"
                  aria-labelledby={toggleId(row.rowId)}
                  hidden={!open}
                >
                  {renderRow(row.rowId)}
                </Body>
              </Item>
            );
          })}
        </List>
      )}

      {detached && detached.length > 0 && (
        <DetachedList aria-label={`Detached ${plural}`}>
          {detached.map((d) => (
            <li key={`${d.label}-${d.fromVersion}`}>
              <span>
                Detached from {d.fromVersion} · {d.label}
                {d.removedIn ? ` (removed in ${d.removedIn})` : ''}
              </span>
              <a href={d.historyHref}>View in history</a>
            </li>
          ))}
        </DetachedList>
      )}

      {totals && <Totals>{totals}</Totals>}

      {!readOnly && onAdd && (
        <Footer>
          <Button
            type="button"
            id={addId}
            variant="outline"
            size="sm"
            disabled={disabled || loading}
            aria-disabled={atMax || undefined}
            aria-describedby={addDescribedBy || undefined}
            onClick={() => {
              if (atMax) return;
              addPendingRef.current = new Set(rows.map((r) => r.rowId));
              onAdd();
            }}
          >
            <span aria-hidden="true">+ </span>
            {addLabel}
          </Button>
          {atMax && (
            <FooterNote id={addReasonId}>
              This list holds up to {maxItems} {plural} (set in the shape). Remove one to add
              another.
            </FooterNote>
          )}
          {minItemsError && (
            <FooterNote id={minErrorId} $tone="error">
              {minItemsError}
            </FooterNote>
          )}
          {safeDepth === MAX_DEPTH && (
            <FooterNote>Deepest level: {plural} can&apos;t contain further lists.</FooterNote>
          )}
        </Footer>
      )}

      <HiddenLabel role="status" aria-live="polite" data-xds-record-list-live={instanceId}>
        {announcement}
      </HiddenLabel>

      <Modal
        open={Boolean(confirmRow)}
        role="alertdialog"
        title={
          confirmRow
            ? `Remove ${confirmRow.label}${confirmRow.sublabel ? ` · ${confirmRow.sublabel}` : ''}?`
            : undefined
        }
        describedBy={confirmBodyId}
        initialFocusRef={keepRef}
        returnFocusRef={returnFocusRef}
        onClose={() => setConfirm(null)}
        footer={
          <>
            <Button type="button" ref={keepRef} variant="primary" onClick={() => setConfirm(null)}>
              Keep {itemNoun}
            </Button>
            <Button type="button" variant="outline" tone="danger" onClick={confirmRemove}>
              Remove {confirmRow?.label}
            </Button>
          </>
        }
      >
        {confirmRow && (
          <div>
            <p id={confirmBodyId} style={{ margin: 0, lineHeight: 1.5 }}>
              Its values are kept with the next version as detached values, not deleted. The
              previous version still shows them, and you can restore them from version history.
            </p>
            {confirmRow.removeSummary && (
              <ConfirmList>
                <dt>Holds</dt>
                <dd>{confirmRow.removeSummary.holds}</dd>
                {confirmRow.removeSummary.keyFigure && (
                  <>
                    <dt>Key figure</dt>
                    <dd>{confirmRow.removeSummary.keyFigure}</dd>
                  </>
                )}
                {confirmRow.removeSummary.after && (
                  <>
                    <dt>After removal</dt>
                    <dd>{confirmRow.removeSummary.after}</dd>
                  </>
                )}
              </ConfirmList>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(moveRow)}
        title={moveRow ? `Move ${moveRow.label}` : undefined}
        initialFocusRef={moveSelectRef}
        returnFocusRef={returnFocusRef}
        onClose={() => setMoveDialog(null)}
        footer={
          <>
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                if (moveDialog) move(moveDialog.rowId, moveDialog.toIndex);
                setMoveDialog(null);
              }}
            >
              Move
            </Button>
            <Button type="button" variant="outline" onClick={() => setMoveDialog(null)}>
              Cancel
            </Button>
          </>
        }
      >
        {moveRow && moveDialog && (
          <label htmlFor={moveSelectId} style={{ fontSize: typography.sizes.sm }}>
            Position
            <PositionSelect
              id={moveSelectId}
              ref={moveSelectRef}
              value={moveDialog.toIndex}
              onChange={(e) => setMoveDialog({ ...moveDialog, toIndex: Number(e.target.value) })}
            >
              {rows.map((r, i) => (
                <option key={r.rowId} value={i}>
                  {i + 1} of {rows.length}
                  {r.rowId === moveRow.rowId ? ' (current)' : ''}
                </option>
              ))}
            </PositionSelect>
          </label>
        )}
      </Modal>

      <StatusToast
        message={toast?.message ?? null}
        messageId={toast?.key}
        position={toastPosition}
        action={
          toast && onUndoRemove
            ? {
                label: 'Undo',
                onAction: () => {
                  pendingFocusRef.current = toggleId(toast.rowId);
                  onUndoRemove(toast.rowId);
                },
              }
            : undefined
        }
        onDismiss={() => setToast(null)}
      />
    </Root>
  );
};

export default RecordList;
