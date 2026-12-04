import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import styled, { css } from 'styled-components';
import { colors, withAlpha } from '../colors.js';
import { radii, spacing, typography } from '../tokens.js';
import { Button } from './Button.js';
import { MenuButton, type MenuButtonEntry } from './MenuButton.js';
import { Modal } from './Modal.js';
import { StatusToast } from './StatusToast.js';
import { useScrollRegion } from '../scrollRegion.js';

/**
 * xds.editable-table (AIN-256 part 5). A one-tab-stop editing grid for many short,
 * same-typed rows (schedule of values, loss runs). Design: docs design/AIN-256
 * decisions 9, 10, 13–15; Design Review 11120 should-fix 2 and 3; PM 11324 and 10944 #4.
 *
 * Money never passes through a JS number: currency, number, integer and percentage
 * values are decimal strings in and out, and totals use exact decimal arithmetic.
 */

export type EditableTableColumnType =
  'text' | 'integer' | 'number' | 'percentage' | 'currency' | 'select' | 'boolean' | 'date';

export type EditableTableColumn = {
  key: string;
  /** Column label in the user's terms, e.g. "Building value". Never a field type. */
  label: string;
  type: EditableTableColumnType;
  required?: boolean;
  /** A unit shown under the label, e.g. "12 months". */
  unit?: string;
  options?: Array<{ value: string; label: string }>;
  /** Width in px. */
  width?: number;
  /**
   * Show a footer total for this column (PM 11324). Default false: a non-additive
   * column, such as per-peril sums insured, never gets a total. Currency columns get
   * one subtotal per ISO currency and never a cross-currency figure.
   */
  additive?: boolean;
  /** The simple XDS field the shape maps this column to (informational). */
  componentRef?: { id: string; version: number };
};

/** A money cell: an exact decimal string plus an ISO 4217 code. */
export type CurrencyCell = { amount: string | null; currency: string };

/**
 * Where a currency cell's ISO code comes from (Design Review 11120 should-fix 3).
 * - `row` (default): `row.currency`, set once per row; cells hold the amount only.
 * - `{ field }`: the value of another column in the same row, e.g. `{ field: 'currency' }`.
 * - `cell`: each cell holds its own `{ amount, currency }` and shows a currency picker.
 */
export type EditableTableCurrencySource = 'row' | 'cell' | { field: string };

export type EditableTableRow = {
  /** Stable row id (the shape's `_rowId`). Never derived from the index. */
  rowId: string;
  /**
   * The number shown in the row-number column and used in names ("row 2"). Pass a stable
   * number assigned at creation; it defaults to the row's position.
   */
  rowNumber?: number | string;
  /** Identity used in the confirmation and in cell names, e.g. "Cold store". */
  label?: string;
  /** The row's ISO currency when `currencySource` is `row`. */
  currency?: string;
  /** Committed values by column key. */
  cells: Record<string, unknown>;
  /** True when the row holds any value: removing it asks for confirmation. */
  holdsData: boolean;
  /** What the confirmation says it holds, e.g. "7 values (Building value USD 9,700,000.00)". */
  removeSummary?: string;
};

export type EditableTableCellError = { rowId: string; key: string; message: string };

export type EditableTableCommitValue = string | boolean | CurrencyCell | null;

export type EditableTableProps = {
  id: string;
  title: string;
  /** What the table is for, e.g. "One row per building at this location." */
  description?: string;
  /** h2–h4. Defaults to 3. */
  headingLevel?: 2 | 3 | 4;
  columns: EditableTableColumn[];
  rows: EditableTableRow[];
  /** Errors on committed cells; each is drawn on its cell and in a row-error line. */
  cellErrors?: EditableTableCellError[];
  /**
   * Commit one cell. Return an error message to refuse the value (the cell stays in edit
   * mode and shows it), or null to accept. Numbers and money arrive as decimal strings.
   */
  onCellCommit: (rowId: string, key: string, value: EditableTableCommitValue) => string | null;
  onAddRow?: () => void;
  onRemoveRow?: (rowId: string) => void;
  onUndoRemove?: (rowId: string) => void;
  onMoveRow?: (rowId: string, toIndex: number) => void;
  minItems?: number;
  maxItems?: number;
  currencySource?: EditableTableCurrencySource;
  /** ISO codes offered by the picker when `currencySource` is `cell`. */
  currencyOptions?: string[];
  /** Minor-unit overrides by ISO code. Defaults come from Intl (USD 2, JPY 0, BHD 3). */
  currencyMinorUnits?: Record<string, number>;
  /** Show the footer totals of `additive` columns. Defaults to true. */
  showTotals?: boolean;
  readOnly?: boolean;
  /** Why the table is read-only and the way forward. */
  readOnlyReason?: string;
  loading?: boolean;
  /** Container width in px below which rows render as a list. Defaults to 640. */
  narrowBelow?: number;
  /** The specific next step when there are no rows. */
  emptyText: React.ReactNode;
  /** Singular noun for a row. Defaults to "row". */
  itemNoun?: string;
  /** Where the Undo toast renders. Defaults to `fixed`. */
  toastPosition?: 'fixed' | 'inline';
  className?: string;
};

/* ------------------------------------------------------------ decimal helpers */

const DECIMAL = /^-?\d+(\.\d+)?$/;

/** Minor units for an ISO 4217 code: the override, else Intl, else 2. */
export function editableTableMinorUnits(code: string, overrides?: Record<string, number>): number {
  const override = overrides?.[code];
  if (override !== undefined) return override;
  try {
    const digits = new Intl.NumberFormat('en', {
      style: 'currency',
      currency: code,
    }).resolvedOptions().maximumFractionDigits;
    return typeof digits === 'number' ? digits : 2;
  } catch {
    return 2;
  }
}

const fractionLength = (value: string): number => {
  const dot = value.indexOf('.');
  return dot === -1 ? 0 : value.length - dot - 1;
};

/** Exact sum of decimal strings (BigInt-scaled; never a float). Invalid entries are skipped. */
export function sumDecimalStrings(values: Array<string | null | undefined>): string {
  const valid = values.filter((v): v is string => typeof v === 'string' && DECIMAL.test(v));
  const scale = valid.reduce((max, v) => Math.max(max, fractionLength(v)), 0);
  const total = valid.reduce((acc, v) => {
    const negative = v.startsWith('-');
    const [int, frac = ''] = (negative ? v.slice(1) : v).split('.');
    const scaled = BigInt(int + frac.padEnd(scale, '0'));
    return acc + (negative ? -scaled : scaled);
  }, 0n);
  const negative = total < 0n;
  const digits = (negative ? -total : total).toString().padStart(scale + 1, '0');
  const int = digits.slice(0, digits.length - scale);
  const frac = scale > 0 ? `.${digits.slice(digits.length - scale)}` : '';
  return `${negative ? '-' : ''}${int}${frac}`;
}

/**
 * Formats a decimal string with grouping and the currency's minor units, padding but
 * never rounding: "3220500.5" with 2 → "3,220,500.50". Extra digits are shown as given.
 */
export function formatDecimalString(value: string, minorUnits?: number): string {
  if (!DECIMAL.test(value)) return value;
  const negative = value.startsWith('-');
  const [int, frac = ''] = (negative ? value.slice(1) : value).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const fraction =
    minorUnits === undefined
      ? frac
      : frac.length >= minorUnits
        ? frac
        : frac.padEnd(minorUnits, '0');
  return `${negative ? '-' : ''}${grouped}${fraction ? `.${fraction}` : ''}`;
}

/** The two nearest allowed amounts when a value has too many decimals: [down, up]. */
function nearestAllowed(value: string, minorUnits: number): [string, string] {
  const negative = value.startsWith('-');
  const [int, frac = ''] = (negative ? value.slice(1) : value).split('.');
  const kept = frac.slice(0, minorUnits);
  const down = `${negative ? '-' : ''}${int}${minorUnits > 0 ? `.${kept}` : ''}`;
  const step = minorUnits > 0 ? `0.${'1'.padStart(minorUnits, '0')}` : '1';
  const up = sumDecimalStrings([down, negative ? `-${step}` : step]);
  return [formatDecimalString(down, minorUnits), formatDecimalString(up, minorUnits)];
}

/** "USD has 2 decimal places. Enter 3,220,500.50 or 3,220,500.51. We never round for you." */
export function decimalRefusalText(code: string, attempted: string, minorUnits: number): string {
  const [down, up] = nearestAllowed(attempted.replace(/\.$/, '.0'), minorUnits);
  const places = `${minorUnits} decimal ${minorUnits === 1 ? 'place' : 'places'}`;
  return `${code} has ${places}. Enter ${down} or ${up}. We never round for you.`;
}

export type EditableTableTotal = {
  /** ISO code for a currency column; null for number columns. */
  currency: string | null;
  /** Rows that contributed a committed value. */
  rowCount: number;
  /** Exact decimal string by column key. */
  sums: Record<string, string>;
};

const asString = (value: unknown): string | null =>
  typeof value === 'string' && value !== '' ? value : null;

/** Resolve a currency cell's amount and ISO code under the table's currency source. */
export function resolveCurrencyCell(
  row: EditableTableRow,
  key: string,
  source: EditableTableCurrencySource = 'row',
): CurrencyCell | null {
  const raw = row.cells[key];
  let amount: string | null;
  let currency: string | null = null;
  if (raw && typeof raw === 'object' && 'amount' in (raw as CurrencyCell)) {
    amount = asString((raw as CurrencyCell).amount);
    currency = asString((raw as CurrencyCell).currency);
  } else {
    amount = asString(raw);
  }
  if (source === 'row') currency = row.currency ?? currency;
  else if (typeof source === 'object') currency = asString(row.cells[source.field]) ?? currency;
  return currency ? { amount, currency } : null;
}

/**
 * Footer totals (PM 11324): only `additive` columns, exact decimal, one entry per ISO
 * currency for currency columns (never converted or summed across currencies), plus one
 * entry with `currency: null` for additive number columns. Committed values only.
 */
export function editableTableTotals(
  columns: EditableTableColumn[],
  rows: EditableTableRow[],
  source: EditableTableCurrencySource = 'row',
): EditableTableTotal[] {
  const additive = columns.filter((c) => c.additive);
  const byCurrency = new Map<string, { rows: Set<string>; values: Record<string, string[]> }>();
  const plain = { rows: new Set<string>(), values: {} as Record<string, string[]> };
  for (const row of rows) {
    for (const col of additive) {
      if (col.type === 'currency') {
        const cell = resolveCurrencyCell(row, col.key, source);
        if (!cell?.amount || !DECIMAL.test(cell.amount)) continue;
        const bucket = byCurrency.get(cell.currency) ?? { rows: new Set(), values: {} };
        byCurrency.set(cell.currency, bucket);
        bucket.rows.add(row.rowId);
        (bucket.values[col.key] ??= []).push(cell.amount);
      } else if (col.type === 'number' || col.type === 'integer' || col.type === 'percentage') {
        const value = asString(row.cells[col.key]);
        if (!value || !DECIMAL.test(value)) continue;
        plain.rows.add(row.rowId);
        (plain.values[col.key] ??= []).push(value);
      }
    }
  }
  const toTotal = (
    currency: string | null,
    bucket: { rows: Set<string>; values: Record<string, string[]> },
  ): EditableTableTotal => ({
    currency,
    rowCount: bucket.rows.size,
    sums: Object.fromEntries(
      Object.entries(bucket.values).map(([key, list]) => [key, sumDecimalStrings(list)]),
    ),
  });
  const totals = [...byCurrency.entries()].map(([code, bucket]) => toTotal(code, bucket));
  if (plain.rows.size > 0) totals.push(toTotal(null, plain));
  return totals;
}

/* ------------------------------------------------------------------ helpers */

const rowsText = (n: number) => `${n} ${n === 1 ? 'row' : 'rows'}`;
const grouped = (n: number) => n.toLocaleString('en');

export function editableTableCountText(count: number, maxItems?: number, noun = 'row'): string {
  const plural = count === 1 && maxItems === undefined ? noun : `${noun}s`;
  return maxItems !== undefined
    ? `${grouped(count)} of up to ${grouped(maxItems)} ${noun}s`
    : `${grouped(count)} ${plural}`;
}

const cellDomId = (base: string, rowId: string, key: string) => `${base}-c-${rowId}-${key}`;
const rowErrorId = (base: string, rowId: string) => `${base}-err-${rowId}`;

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

/* ------------------------------------------------------------------ styles */

const Root = styled.div`
  font-family: ${typography.fontFamily};
  color: ${colors.text.primary};
  min-width: 0;
`;

const Header = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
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

const headingStyle = css`
  margin: 0;
  font-size: ${typography.sizes.md}px;
  font-weight: ${typography.weights.semibold};
  line-height: 1.4;
`;
const H2 = styled.h2`
  ${headingStyle}
`;
const H3 = styled.h3`
  ${headingStyle}
`;
const H4 = styled.h4`
  ${headingStyle}
`;

const Meta = styled.p`
  margin: 0;
  font-size: ${typography.sizes.xs}px;
  color: ${colors.onSurfaceVariant};
  font-variant-numeric: tabular-nums;
`;

const Shortcuts = styled.p`
  margin: 0;
  font-family: ${typography.labelFamily};
  font-size: ${typography.sizes.xs}px;
  color: ${colors.onSurfaceVariant};
`;

/** G3 (Design Review 11655): numbers read right-aligned in tabular figures, money and integers alike. */
const alignFor = (col: EditableTableColumn): 'end' | undefined =>
  col.type === 'currency' || col.type === 'number' || col.type === 'integer' ? 'end' : undefined;

const Note = styled.p<{ $tone?: 'error' }>`
  margin: 0 0 ${spacing.sm}px;
  font-size: ${typography.sizes.sm}px;
  line-height: 1.5;
  color: ${({ $tone }) => ($tone === 'error' ? colors.error : colors.onSurfaceVariant)};
`;

const Scroller = styled.div`
  overflow: auto;
  max-width: 100%;
  border: 1px solid ${colors.outlineVariant};
  border-radius: ${radii.sm}px;
  background: ${colors.surface};

  /* Without a sticky row-menu column, the frame itself shows the clipped right edge. */
  &[data-overflow-end]:not([data-has-end]) {
    box-shadow: inset -12px 0 8px -8px ${withAlpha(colors.scrim, 0.4)};
  }

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
`;

const Table = styled.table`
  border-collapse: separate;
  border-spacing: 0;
  min-width: 100%;
  font-size: ${typography.sizes.sm}px;
  font-variant-numeric: tabular-nums;

  th,
  td {
    padding: 0 ${spacing.sm}px;
    height: 40px;
    border-bottom: 1px solid ${colors.outlineVariant};
    text-align: left;
    white-space: nowrap;
    background: ${colors.surface};
  }

  thead th {
    position: sticky;
    top: 0;
    z-index: 2;
    height: auto;
    padding-top: ${spacing.xs}px;
    padding-bottom: ${spacing.xs}px;
    vertical-align: bottom;
    background: ${colors.surfaceContainerLow};
    font-weight: ${typography.weights.semibold};
  }

  [data-sticky='num'] {
    position: sticky;
    left: 0;
    z-index: 1;
    box-sizing: border-box;
    width: 40px;
    min-width: 40px;
    color: ${colors.onSurfaceVariant};
  }
  [data-sticky='first'] {
    position: sticky;
    left: 40px;
    z-index: 1;
    border-right: 1px solid ${colors.outlineVariant};
  }
  /* G1: the row-menu column stays in view when the columns overflow. */
  [data-sticky='end'] {
    position: sticky;
    right: 0;
    z-index: 1;
    width: 1%;
    border-left: 1px solid ${colors.outlineVariant};
  }
  thead [data-sticky] {
    z-index: 3;
  }

  /* G1: a scroll shadow on each clipped edge, cast by the sticky columns, so money that
     runs past the frame never reads as complete. */
  &[data-overflow-start] [data-sticky='first'] {
    border-right-color: ${colors.outline};
    box-shadow: 8px 0 12px -6px ${withAlpha(colors.scrim, 0.6)};
  }
  &[data-overflow-end] [data-sticky='end'] {
    border-left-color: ${colors.outline};
    box-shadow: -8px 0 12px -6px ${withAlpha(colors.scrim, 0.6)};
  }
  /* A shadow alone barely shows on dark surfaces, so the clipped content also fades out
     under the sticky edge columns. */
  &[data-overflow-start] [data-sticky='first']::after,
  &[data-overflow-end] [data-sticky='end']::before {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    width: ${spacing.lg}px;
    pointer-events: none;
    --xds-et-fade: ${colors.surface};
  }
  &[data-overflow-start] [data-sticky='first']::after {
    left: 100%;
    background: linear-gradient(to left, transparent, var(--xds-et-fade));
  }
  &[data-overflow-end] [data-sticky='end']::before {
    right: 100%;
    background: linear-gradient(to right, transparent, var(--xds-et-fade));
  }
  &[data-overflow-start] thead [data-sticky='first']::after,
  &[data-overflow-end] thead [data-sticky='end']::before,
  &[data-overflow-start] tfoot [data-sticky='first']::after,
  &[data-overflow-end] tfoot [data-sticky='end']::before {
    --xds-et-fade: ${colors.surfaceContainerLow};
  }

  [data-align='end'] {
    text-align: right;
  }

  tfoot th,
  tfoot td {
    background: ${colors.surfaceContainerLow};
    font-weight: ${typography.weights.semibold};
  }
`;

const ColumnSub = styled.span`
  display: block;
  font-family: ${typography.labelFamily};
  font-size: ${typography.sizes.xs}px;
  font-weight: ${typography.weights.regular};
  color: ${colors.onSurfaceVariant};
`;

const Cell = styled.td<{ $invalid?: boolean; $editing?: boolean }>`
  position: relative;
  cursor: default;
  /* 2.4.11: the sticky header and first columns never cover the focused cell. */
  scroll-margin-top: 64px;
  scroll-margin-left: 200px;

  &:focus {
    outline: 2px solid ${colors.primary};
    outline-offset: -2px;
  }

  ${({ $invalid }) =>
    $invalid &&
    css`
      box-shadow: inset 0 0 0 2px ${colors.error};
    `}

  ${({ $editing }) =>
    $editing &&
    css`
      padding: 0 2px !important;
      box-shadow: inset 0 0 0 2px ${colors.primary};
    `}
`;

const Bang = styled.span`
  display: inline-block;
  margin-right: ${spacing.xs}px;
  color: ${colors.error};
  font-weight: ${typography.weights.bold};
`;

const Code = styled.span`
  font-family: ${typography.labelFamily};
  font-size: ${typography.sizes.xs}px;
  color: ${colors.onSurfaceVariant};
  margin-right: ${spacing.xs}px;
`;

const ErrorLine = styled.td`
  height: auto !important;
  padding: ${spacing.xs}px ${spacing.sm}px !important;
  white-space: normal !important;
  font-size: ${typography.sizes.sm}px;
  color: ${colors.error};
  font-weight: ${typography.weights.semibold};
  background: ${colors.surface};
`;

/* Design Review 11467 SF3: the row-error text stays in the visible part of the frame
   when the grid is scrolled sideways, like the sticky first column. */
const ErrorLineText = styled.div`
  position: sticky;
  left: ${spacing.sm}px;
  max-width: calc(var(--xds-et-frame, 100%) - ${spacing.sm * 2}px);
`;

const Hint = styled.span`
  display: block;
  font-weight: ${typography.weights.regular};
  color: ${colors.onSurfaceVariant};
`;

const editorStyle = css`
  box-sizing: border-box;
  width: 100%;
  min-width: 96px;
  height: 36px;
  padding: 0 ${spacing.xs}px;
  border: none;
  border-radius: ${radii.sm}px;
  background: ${colors.surfaceContainerHigh};
  color: ${colors.text.primary};
  font: inherit;
  font-variant-numeric: tabular-nums;

  &:focus {
    outline: none;
  }
`;

const EditorInput = styled.input`
  ${editorStyle}
`;
const EditorSelect = styled.select`
  ${editorStyle}
`;

const MoneyEditor = styled.span`
  display: flex;
  align-items: center;
  gap: ${spacing.xs}px;
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${spacing.sm}px;
  margin-top: ${spacing.sm}px;
`;

const Skeleton = styled.span`
  display: block;
  height: 12px;
  border-radius: ${radii.sm}px;
  background: ${colors.surfaceContainerHigh};
`;

const SrOnly = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
`;

const NarrowList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid ${colors.outlineVariant};
`;

const NarrowItem = styled.li`
  border-bottom: 1px solid ${colors.outlineVariant};
  background: ${colors.surface};
`;

const NarrowStrip = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.sm}px;
  padding: ${spacing.xs}px ${spacing.sm}px;
`;

const NarrowToggle = styled.button`
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 2px ${spacing.sm}px;
  min-height: 44px;
  align-items: center;
  padding: ${spacing.xs}px;
  border: none;
  border-radius: ${radii.sm}px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: ${typography.sizes.sm}px;
  text-align: left;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
`;

const NarrowFields = styled.div`
  display: grid;
  gap: ${spacing.sm}px;
  padding: 0 ${spacing.sm}px ${spacing.md}px;

  &[hidden] {
    display: none;
  }

  label {
    display: block;
    font-family: ${typography.labelFamily};
    font-size: ${typography.sizes.xs}px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: ${colors.onSurfaceVariant};
    margin-bottom: 2px;
  }

  input,
  select {
    min-height: 44px;
  }

  /* G2: money reads like every other XDS amount: right-aligned tabular figures.
     Design Review 2032f60e nit: integers and numbers read the same way. */
  input[data-money],
  input[data-numeric] {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
`;

const NarrowTotal = styled.div`
  margin: 0 0 ${spacing.sm}px;
  font-size: ${typography.sizes.sm}px;
  line-height: 1.5;
  color: ${colors.onSurfaceVariant};
`;

const NarrowTotalLabel = styled.p`
  margin: 0;
`;

const NarrowTotalList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  text-align: right;
  font-variant-numeric: tabular-nums;

  li {
    white-space: nowrap;
  }
`;

const FieldError = styled.p`
  margin: ${spacing.xs}px 0 0;
  font-size: ${typography.sizes.sm}px;
  color: ${colors.error};
`;

/* ------------------------------------------------------------------ component */

type Active = { row: number; col: number };
type Editing = { rowId: string; key: string; draft: string; currency?: string };
type Refusal = { rowId: string; key: string; message: string };

const DIGITS_ONLY = /^\d+$/;
const LOCK_TEXT =
  ' Digits typed after it were not added either, so the amount is unchanged. Move the cursor or press Backspace to keep editing.';

/** The characters `next` inserted into `prev`, when it is a pure insertion; else null. */
function insertedText(prev: string, next: string): string | null {
  if (next.length <= prev.length) return null;
  let start = 0;
  while (start < prev.length && prev[start] === next[start]) start += 1;
  let end = 0;
  while (end < prev.length - start && prev[prev.length - 1 - end] === next[next.length - 1 - end]) {
    end += 1;
  }
  if (start + end !== prev.length) return null;
  return next.slice(start, next.length - end);
}

export const EditableTable: React.FC<EditableTableProps> = ({
  id,
  title,
  description,
  headingLevel = 3,
  columns,
  rows,
  cellErrors = [],
  onCellCommit,
  onAddRow,
  onRemoveRow,
  onUndoRemove,
  onMoveRow,
  minItems,
  maxItems,
  currencySource = 'row',
  currencyOptions = [],
  currencyMinorUnits,
  showTotals = true,
  readOnly = false,
  readOnlyReason,
  loading = false,
  narrowBelow = 640,
  emptyText,
  itemNoun = 'row',
  toastPosition = 'fixed',
  className,
}) => {
  const base = `${id}-${useId().replace(/:/g, '')}`;
  const headingId = `${base}-title`;
  const descId = `${base}-desc`;
  const shortcutsId = `${base}-keys`;
  const confirmBodyId = `${base}-confirm`;
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLTableElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState({ start: false, end: false, frame: 0 });
  const keepRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const editorRef = useRef<HTMLInputElement | HTMLSelectElement | null>(null);
  const lockRef = useRef(false);
  const addPendingRef = useRef<Set<string> | null>(null);
  const focusPendingRef = useRef(false);
  const toastCounter = useRef(0);

  const [active, setActive] = useState<Active>({ row: 0, col: 0 });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [confirm, setConfirm] = useState<EditableTableRow | null>(null);
  const [toast, setToast] = useState<{ key: number; message: string; rowId: string } | null>(null);
  const [narrow, setNarrow] = useState(false);
  const [openRows, setOpenRows] = useState<string[]>([]);
  const [narrowDrafts, setNarrowDrafts] = useState<Record<string, string>>({});
  const [narrowErrors, setNarrowErrors] = useState<Record<string, string>>({});
  // G2: the narrow money field being typed in shows its raw draft; at rest it is grouped.
  const [narrowFocus, setNarrowFocus] = useState<string | null>(null);

  if (isDev() && columns.length > 40) {
    console.warn(`EditableTable "${id}": ${columns.length} columns exceeds the limit of 40.`);
  }

  // G1: track which edges of the grid are clipped by its scroll frame, for the scroll shadows.
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const start = el.scrollLeft > 1;
      const end = max - el.scrollLeft > 1;
      const frame = el.clientWidth;
      setOverflow((o) =>
        o.start === start && o.end === end && o.frame === frame ? o : { start, end, frame },
      );
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(el);
    if (gridRef.current) observer?.observe(gridRef.current);
    return () => {
      el.removeEventListener('scroll', update);
      observer?.disconnect();
    };
  }, [narrow, loading, rows.length, columns.length]);

  // Container-width switch (decision 13): a list of rows below `narrowBelow`.
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const update = () => setNarrow(el.getBoundingClientRect().width < narrowBelow);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [narrowBelow]);

  const interactive = !readOnly && !loading;
  // In grid mode a focused cell scrolls the region; otherwise the region itself takes focus
  // while it overflows.
  const scrollRegion = useScrollRegion(scrollerRef, {
    focusable: !interactive,
    mounted: !loading && rows.length > 0 && !narrow,
  });
  const hasMenu = interactive && Boolean(onRemoveRow || onMoveRow);
  const colCount = columns.length + (hasMenu ? 1 : 0);
  const atMax = maxItems !== undefined && rows.length >= maxItems;
  const errorsFor = (rowId: string) => cellErrors.filter((e) => e.rowId === rowId);
  const errorFor = (rowId: string, key: string) =>
    cellErrors.find((e) => e.rowId === rowId && e.key === key);
  const rowNumber = (row: EditableTableRow, index: number) => row.rowNumber ?? index + 1;
  const rowName = (row: EditableTableRow, index: number) => `${itemNoun} ${rowNumber(row, index)}`;

  const currencyFor = (row: EditableTableRow, key: string): CurrencyCell | null =>
    resolveCurrencyCell(row, key, currencySource);

  const display = (row: EditableTableRow, col: EditableTableColumn): string => {
    const raw = row.cells[col.key];
    switch (col.type) {
      case 'currency': {
        const cell = currencyFor(row, col.key);
        if (!cell?.amount) return '—';
        const mu = editableTableMinorUnits(cell.currency, currencyMinorUnits);
        return `${cell.currency} ${formatDecimalString(cell.amount, mu)}`;
      }
      case 'boolean':
        return raw === true ? 'Yes' : raw === false ? 'No' : '—';
      case 'select': {
        const value = asString(raw);
        return value ? (col.options?.find((o) => o.value === value)?.label ?? value) : '—';
      }
      case 'percentage': {
        const value = asString(raw);
        return value ? `${value}%` : '—';
      }
      default:
        return asString(raw) ?? '—';
    }
  };

  /**
   * Esc hint (Design Review 11655 G4): name the value Esc puts back, grouped like the
   * cell shows it, without the ISO code ("Esc restores 3,220,500.50").
   */
  const restoreHint = (row: EditableTableRow, col: EditableTableColumn): string => {
    if (col.type === 'currency') {
      const cell = currencyFor(row, col.key);
      if (!cell?.amount) return 'Esc clears the entry';
      const mu = editableTableMinorUnits(cell.currency, currencyMinorUnits);
      return `Esc restores ${formatDecimalString(cell.amount, mu)}`;
    }
    const shown = display(row, col);
    return shown === '—' ? 'Esc clears the entry' : `Esc restores ${shown}`;
  };

  const renderValue = (row: EditableTableRow, col: EditableTableColumn) => {
    if (col.type === 'currency') {
      const cell = currencyFor(row, col.key);
      if (!cell?.amount) return '—';
      const mu = editableTableMinorUnits(cell.currency, currencyMinorUnits);
      return (
        <>
          <Code>{cell.currency}</Code>
          {formatDecimalString(cell.amount, mu)}
        </>
      );
    }
    return display(row, col);
  };

  const draftFor = (row: EditableTableRow, col: EditableTableColumn): string => {
    const raw = row.cells[col.key];
    if (col.type === 'currency') return currencyFor(row, col.key)?.amount ?? '';
    if (col.type === 'boolean') return raw === true ? 'true' : raw === false ? 'false' : '';
    return asString(raw) ?? '';
  };

  /** Local validation by type; null when the draft is acceptable. */
  const localError = (col: EditableTableColumn, draft: string): string | null => {
    if (draft === '') return null;
    if (col.type === 'integer' && !/^-?\d+$/.test(draft)) return 'Enter a whole number.';
    if ((col.type === 'number' || col.type === 'percentage') && !DECIMAL.test(draft)) {
      return 'Enter a number, using "." for decimals.';
    }
    if (col.type === 'currency' && !DECIMAL.test(draft)) {
      return 'Enter an amount in digits, using "." for decimals.';
    }
    return null;
  };

  const toCommitValue = (
    col: EditableTableColumn,
    draft: string,
    currency?: string,
  ): EditableTableCommitValue => {
    if (col.type === 'boolean') return draft === '' ? null : draft === 'true';
    if (col.type === 'currency') {
      const amount = draft === '' ? null : draft;
      return currency ? { amount, currency } : amount;
    }
    return draft === '' ? null : draft;
  };

  /** Commit a draft; returns the refusal message, or null when accepted. */
  const commitDraft = (
    row: EditableTableRow,
    col: EditableTableColumn,
    draft: string,
    currency?: string,
  ): string | null => {
    const normalised = col.type === 'text' || col.type === 'date' ? draft : draft.replace(/,/g, '');
    return (
      localError(col, normalised) ??
      onCellCommit(row.rowId, col.key, toCommitValue(col, normalised, currency))
    );
  };

  const focusCell = (pos: Active) => {
    const row = rows[pos.row];
    if (!row) return;
    if (pos.col >= columns.length) {
      const trigger = document
        .getElementById(cellDomId(base, row.rowId, '__menu'))
        ?.querySelector<HTMLElement>('button');
      trigger?.focus();
      return;
    }
    const el = document.getElementById(cellDomId(base, row.rowId, columns[pos.col].key));
    el?.focus();
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  };

  const moveTo = (pos: Active) => {
    const next = {
      row: Math.max(0, Math.min(rows.length - 1, pos.row)),
      col: Math.max(0, Math.min(colCount - 1, pos.col)),
    };
    setActive(next);
    focusPendingRef.current = true;
  };

  // Focus follows the active cell after a keyboard move or an edit ends.
  useEffect(() => {
    if (!focusPendingRef.current) return;
    focusPendingRef.current = false;
    focusCell(active);
  });

  // Keep the roving tab stop on the row-menu triggers in sync with the active cell.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    grid.querySelectorAll<HTMLElement>('[data-menu-cell] button').forEach((btn) => {
      const cell = btn.closest<HTMLElement>('[data-menu-cell]');
      const isActive =
        cell?.dataset.row === String(active.row) && active.col === columns.length && hasMenu;
      if (cell?.dataset.menuCell !== undefined && !btn.closest('[role="menu"]')) {
        btn.tabIndex = isActive ? 0 : -1;
      }
    });
  });

  // Keep the active cell inside the grid when rows go away.
  useEffect(() => {
    if (rows.length > 0 && active.row > rows.length - 1) {
      setActive((a) => ({ ...a, row: rows.length - 1 }));
    }
  }, [rows.length, active.row]);

  // After Add, the new row's first cell becomes active and takes focus.
  useEffect(() => {
    const before = addPendingRef.current;
    if (!before) return;
    const index = rows.findIndex((r) => !before.has(r.rowId));
    if (index === -1) return;
    addPendingRef.current = null;
    moveTo({ row: index, col: 0 });
  });

  const editingCell = editing ? `${editing.rowId}:${editing.key}` : null;
  useEffect(() => {
    if (editingCell) editorRef.current?.focus();
  }, [editingCell]);

  const add = () => {
    if (!onAddRow || atMax) return;
    addPendingRef.current = new Set(rows.map((r) => r.rowId));
    onAddRow();
  };

  const startEdit = (rowIndex: number, colIndex: number, seed?: string) => {
    const row = rows[rowIndex];
    const col = columns[colIndex];
    if (!row || !col || !interactive) return;
    const cell = col.type === 'currency' ? currencyFor(row, col.key) : null;
    lockRef.current = false;
    setRefusal(null);
    setEditing({
      rowId: row.rowId,
      key: col.key,
      draft: seed ?? draftFor(row, col),
      currency: cell?.currency ?? (currencySource === 'cell' ? currencyOptions[0] : undefined),
    });
  };

  const endEdit = (then?: Active) => {
    setEditing(null);
    setRefusal(null);
    lockRef.current = false;
    moveTo(then ?? active);
  };

  const commitEditing = (then?: Active) => {
    if (!editing) return;
    const row = rows.find((r) => r.rowId === editing.rowId);
    const col = columns.find((c) => c.key === editing.key);
    if (!row || !col) return endEdit(then);
    const message = commitDraft(row, col, editing.draft, editing.currency);
    if (message) {
      setRefusal({ rowId: row.rowId, key: col.key, message });
      editorRef.current?.focus();
      return;
    }
    endEdit(then);
  };

  const removeRow = (row: EditableTableRow) => {
    if (!onRemoveRow) return;
    const index = rows.findIndex((r) => r.rowId === row.rowId);
    onRemoveRow(row.rowId);
    toastCounter.current += 1;
    if (!row.holdsData) {
      setToast({
        key: toastCounter.current,
        message: `${capitalise(rowName(row, index))} removed.`,
        rowId: row.rowId,
      });
    }
    // Focus moves to the previous row (or the next one) after a removal.
    moveTo({ row: Math.max(0, index - 1), col: 0 });
  };

  const requestRemove = (row: EditableTableRow) => {
    returnFocusRef.current =
      document.getElementById(cellDomId(base, row.rowId, '__menu'))?.querySelector('button') ??
      null;
    if (row.holdsData) setConfirm(row);
    else removeRow(row);
  };

  const menuItems = (row: EditableTableRow, index: number): MenuButtonEntry[] => {
    const items: MenuButtonEntry[] = [];
    if (onMoveRow) {
      items.push(
        {
          id: 'up',
          label: 'Move up',
          disabled: index === 0,
          hint: index === 0 ? 'Already first' : undefined,
          onSelect: () => {
            onMoveRow(row.rowId, index - 1);
            moveTo({ row: index - 1, col: active.col });
          },
        },
        {
          id: 'down',
          label: 'Move down',
          disabled: index === rows.length - 1,
          hint: index === rows.length - 1 ? 'Already last' : undefined,
          onSelect: () => {
            onMoveRow(row.rowId, index + 1);
            moveTo({ row: index + 1, col: active.col });
          },
        },
      );
    }
    if (onRemoveRow) {
      if (items.length) items.push({ type: 'separator' });
      items.push({
        id: 'remove',
        label: `Remove ${rowName(row, index)}${row.holdsData ? '…' : ''}`,
        onSelect: () => requestRemove(row),
      });
    }
    return items;
  };

  const onGridKeyDown = (event: React.KeyboardEvent<HTMLTableElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[role="menu"]')) return;
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      if (editing) commitEditing();
      add();
      return;
    }
    if (editing) return; // the editor handles its own keys
    const { row, col } = active;
    const inMenu = col >= columns.length;
    const keys: Record<string, Active | undefined> = {
      ArrowUp: { row: row - 1, col },
      ArrowDown: { row: row + 1, col },
      ArrowLeft: { row, col: col - 1 },
      ArrowRight: { row, col: col + 1 },
      Home: event.ctrlKey ? { row: 0, col: 0 } : { row, col: 0 },
      End: event.ctrlKey ? { row: rows.length - 1, col: colCount - 1 } : { row, col: colCount - 1 },
      PageUp: { row: row - 10, col },
      PageDown: { row: row + 10, col },
    };
    const next = keys[event.key];
    if (next) {
      event.preventDefault();
      event.stopPropagation();
      moveTo(next);
      return;
    }
    if (inMenu) return; // Enter/Space open the row menu
    const column = columns[col];
    if (!column) return;
    if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault();
      startEdit(row, col);
      return;
    }
    const typable =
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      column.type !== 'select' &&
      column.type !== 'boolean';
    if (typable) {
      event.preventDefault();
      startEdit(row, col, event.key);
    }
  };

  const onEditorKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (!(event.key.length === 1 && DIGITS_ONLY.test(event.key))) lockRef.current = false;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      endEdit();
    } else if (event.key === 'Enter' && !(event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      event.stopPropagation();
      commitEditing();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      event.stopPropagation();
      const step = event.shiftKey ? -1 : 1;
      commitEditing({
        row: active.row,
        col: Math.max(0, Math.min(columns.length - 1, active.col + step)),
      });
    }
  };

  /** Refuses a money keystroke with too many decimals instead of rounding it (decision 9, PM 11391). */
  const guardMoney = (
    prev: string,
    raw: string,
    currency: string | undefined,
    rowId: string,
    key: string,
  ): boolean => {
    if (!currency) return true;
    const mu = editableTableMinorUnits(currency, currencyMinorUnits);
    const plain = raw.replace(/,/g, '');
    const inserted = insertedText(prev, raw);
    if (lockRef.current && inserted !== null && DIGITS_ONLY.test(inserted)) {
      setRefusal((r) => {
        const first = (r?.message ?? decimalRefusalText(currency, plain, mu)).replace(
          LOCK_TEXT,
          '',
        );
        return { rowId, key, message: `${first}${LOCK_TEXT}` };
      });
      return false;
    }
    const tooMany = mu === 0 ? plain.includes('.') : fractionLength(plain) > mu;
    if (tooMany) {
      lockRef.current = inserted !== null && inserted.length === 1;
      setRefusal({ rowId, key, message: decimalRefusalText(currency, plain, mu) });
      return false;
    }
    if (refusal) setRefusal(null);
    return true;
  };

  const renderEditor = (
    row: EditableTableRow,
    col: EditableTableColumn,
    index: number,
    state: { draft: string; currency?: string },
    setState: (next: { draft: string; currency?: string }) => void,
    extra: {
      id?: string;
      label?: string;
      onKeyDown?: React.KeyboardEventHandler<HTMLElement>;
      onBlur?: () => void;
      describedBy?: string;
      inGrid: boolean;
      /** Narrow fallback only: show the grouped amount while the field is not being typed in. */
      groupAtRest?: boolean;
      onFocus?: () => void;
    },
  ) => {
    const name =
      extra.label ?? `${col.label}, ${rowName(row, index)}${row.label ? `, ${row.label}` : ''}`;
    const common = {
      id: extra.id,
      'aria-label': extra.inGrid ? name : undefined,
      'aria-describedby': extra.describedBy,
      'aria-invalid': extra.describedBy ? true : undefined,
      onKeyDown: extra.onKeyDown,
      onBlur: extra.onBlur,
      ref: extra.inGrid
        ? (el: HTMLInputElement | HTMLSelectElement | null) => {
            editorRef.current = el;
          }
        : undefined,
    };
    if (col.type === 'select' || col.type === 'boolean') {
      const options =
        col.type === 'boolean'
          ? [
              { value: 'true', label: 'Yes' },
              { value: 'false', label: 'No' },
            ]
          : (col.options ?? []);
      return (
        <EditorSelect
          {...common}
          value={state.draft}
          onChange={(e) => setState({ ...state, draft: e.target.value })}
        >
          <option value="">—</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </EditorSelect>
      );
    }
    const numeric = col.type !== 'text' && col.type !== 'date';
    const money = col.type === 'currency';
    const value =
      money && extra.groupAtRest
        ? formatDecimalString(
            state.draft,
            state.currency
              ? editableTableMinorUnits(state.currency, currencyMinorUnits)
              : undefined,
          )
        : state.draft;
    const input = (
      <EditorInput
        {...common}
        type={col.type === 'date' ? 'date' : 'text'}
        inputMode={numeric ? (col.type === 'integer' ? 'numeric' : 'decimal') : undefined}
        data-money={money && !extra.inGrid ? '' : undefined}
        data-numeric={
          !extra.inGrid && (col.type === 'integer' || col.type === 'number') ? '' : undefined
        }
        onFocus={extra.onFocus}
        value={value}
        onPaste={() => {
          lockRef.current = false;
        }}
        onPointerDown={() => {
          lockRef.current = false;
        }}
        onChange={(e) => {
          const raw = e.target.value;
          if (
            col.type === 'currency' &&
            !guardMoney(state.draft, raw, state.currency, row.rowId, col.key)
          ) {
            return;
          }
          setState({ ...state, draft: raw });
        }}
      />
    );
    if (col.type !== 'currency') return input;
    return (
      <MoneyEditor>
        {currencySource === 'cell' && currencyOptions.length > 0 ? (
          <EditorSelect
            aria-label={`Currency, ${name}`}
            style={{ width: 88, minWidth: 88 }}
            value={state.currency ?? ''}
            onKeyDown={extra.onKeyDown}
            onChange={(e) => setState({ ...state, currency: e.target.value })}
          >
            {currencyOptions.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </EditorSelect>
        ) : (
          state.currency && <Code>{state.currency}</Code>
        )}
        {input}
      </MoneyEditor>
    );
  };

  const Heading = headingLevel === 2 ? H2 : headingLevel === 4 ? H4 : H3;
  const totals = showTotals ? editableTableTotals(columns, rows, currencySource) : [];
  const describedBy = [description ? descId : null, interactive && !narrow ? shortcutsId : null]
    .filter(Boolean)
    .join(' ');
  const countText = readOnly
    ? `${rowsText(rows.length)} · read-only`
    : editableTableCountText(rows.length, maxItems, itemNoun) +
      (minItems ? ` · at least ${minItems}` : '');

  const addButton = interactive && onAddRow && (
    <Button
      type="button"
      variant="outline"
      size="sm"
      aria-disabled={atMax || undefined}
      aria-describedby={atMax ? `${base}-max` : undefined}
      onClick={add}
    >
      <span aria-hidden="true">+ </span>
      {rows.length === 0 ? `Add first ${itemNoun}` : `Add ${itemNoun}`}
    </Button>
  );

  const header = (
    <Header>
      <TitleBlock>
        <Heading id={headingId}>{title}</Heading>
        <Meta>{countText}</Meta>
        {description && <Meta id={descId}>{description}</Meta>}
      </TitleBlock>
      {interactive && !narrow && rows.length > 0 && (
        <Shortcuts id={shortcutsId}>
          ↑↓←→ move · Enter edit · Esc cancel · Ctrl/⌘ + Enter add {itemNoun}
        </Shortcuts>
      )}
    </Header>
  );

  const columnHead = (col: EditableTableColumn, index: number) => (
    <th
      key={col.key}
      scope="col"
      data-sticky={index === 0 ? 'first' : undefined}
      data-align={alignFor(col)}
      style={col.width ? { minWidth: col.width } : undefined}
    >
      {col.label}
      {(col.required || col.unit) && (
        <ColumnSub>
          {[col.unit, col.required ? 'required' : null].filter(Boolean).join(' · ')}
        </ColumnSub>
      )}
    </th>
  );

  const footer = totals.length > 0 && (
    <tfoot>
      {totals.map((t) => (
        <tr key={t.currency ?? '__plain'}>
          <th scope="row" colSpan={2} data-sticky="num">
            Total{t.currency ? ` · ${t.currency}` : ''} · {rowsText(t.rowCount)}
          </th>
          {columns.slice(1).map((col) => {
            const sum = t.sums[col.key];
            const relevant =
              sum !== undefined && (col.type === 'currency') === (t.currency !== null);
            return (
              <td key={col.key} data-align="end">
                {relevant ? (
                  col.type === 'currency' && t.currency ? (
                    <>
                      <Code>{t.currency}</Code>
                      {formatDecimalString(
                        sum,
                        editableTableMinorUnits(t.currency, currencyMinorUnits),
                      )}
                    </>
                  ) : (
                    formatDecimalString(sum)
                  )
                ) : null}
              </td>
            );
          })}
          {hasMenu && <td data-sticky="end" />}
        </tr>
      ))}
    </tfoot>
  );

  const errorSummary =
    cellErrors.length > 0
      ? `${cellErrors.length} saved ${cellErrors.length === 1 ? 'cell needs' : 'cells need'} attention: ${cellErrors
          .map((e) => {
            const index = rows.findIndex((r) => r.rowId === e.rowId);
            const col = columns.find((c) => c.key === e.key);
            return index === -1 ? null : `${rowName(rows[index], index)}, ${col?.label ?? e.key}`;
          })
          .filter(Boolean)
          .join('; ')}.`
      : null;

  /* ---------------------------------------------------------------- narrow */
  const renderNarrow = () => {
    const firstMoney = columns.find((c) => c.type === 'currency');
    const additive = columns.filter((c) => c.additive);
    return (
      <>
        <NarrowList aria-labelledby={headingId}>
          {rows.map((row, index) => {
            const open = openRows.includes(row.rowId);
            const bodyId = `${base}-n-${row.rowId}`;
            const first = columns[0];
            return (
              <NarrowItem key={row.rowId}>
                <NarrowStrip>
                  <NarrowToggle
                    type="button"
                    aria-expanded={open}
                    aria-controls={bodyId}
                    onClick={() =>
                      setOpenRows((list) =>
                        list.includes(row.rowId)
                          ? list.filter((r) => r !== row.rowId)
                          : [...list, row.rowId],
                      )
                    }
                  >
                    <span aria-hidden="true">{open ? '▾' : '▸'}</span>
                    <strong>{capitalise(rowName(row, index))}</strong>
                    {first && <span>{display(row, first)}</span>}
                    {firstMoney && <span>{display(row, firstMoney)}</span>}
                    {errorsFor(row.rowId).length > 0 && (
                      <span style={{ color: colors.error }}>
                        ● {errorsFor(row.rowId).length}{' '}
                        {errorsFor(row.rowId).length === 1 ? 'issue' : 'issues'}
                      </span>
                    )}
                  </NarrowToggle>
                  {hasMenu && (
                    <span id={cellDomId(base, row.rowId, '__menu')}>
                      <MenuButton
                        label={`Actions for ${rowName(row, index)}`}
                        items={menuItems(row, index)}
                        size="sm"
                        placement="bottom-end"
                      />
                    </span>
                  )}
                </NarrowStrip>
                <NarrowFields id={bodyId} hidden={!open}>
                  {columns.map((col) => {
                    const fieldId = `${base}-f-${row.rowId}-${col.key}`;
                    const draftKey = `${row.rowId}:${col.key}`;
                    const committedError = errorFor(row.rowId, col.key)?.message;
                    const error = narrowErrors[draftKey] ?? committedError;
                    const errId = `${fieldId}-err`;
                    const cell = col.type === 'currency' ? currencyFor(row, col.key) : null;
                    const state = {
                      draft: narrowDrafts[draftKey] ?? draftFor(row, col),
                      currency:
                        cell?.currency ??
                        (currencySource === 'cell' ? currencyOptions[0] : undefined),
                    };
                    const commitNarrow = () => {
                      const draft = narrowDrafts[draftKey];
                      if (draft === undefined) return;
                      const message = commitDraft(row, col, draft, state.currency);
                      setNarrowErrors((m) => {
                        const next = { ...m };
                        if (message) next[draftKey] = message;
                        else delete next[draftKey];
                        return next;
                      });
                      if (!message) {
                        setNarrowDrafts((m) => {
                          const next = { ...m };
                          delete next[draftKey];
                          return next;
                        });
                      }
                    };
                    return (
                      <div key={col.key}>
                        <label htmlFor={fieldId}>
                          {col.label}
                          {col.required ? ' (required)' : ''}
                        </label>
                        {interactive ? (
                          renderEditor(
                            row,
                            col,
                            index,
                            state,
                            (next) => setNarrowDrafts((m) => ({ ...m, [draftKey]: next.draft })),
                            {
                              id: fieldId,
                              inGrid: false,
                              describedBy: error ? errId : undefined,
                              groupAtRest: narrowFocus !== fieldId,
                              onFocus: () => setNarrowFocus(fieldId),
                              onBlur: () => {
                                setNarrowFocus((f) => (f === fieldId ? null : f));
                                commitNarrow();
                              },
                              onKeyDown: (e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  commitNarrow();
                                }
                              },
                            },
                          )
                        ) : (
                          <div id={fieldId}>{display(row, col)}</div>
                        )}
                        {error && <FieldError id={errId}>{error}</FieldError>}
                      </div>
                    );
                  })}
                </NarrowFields>
              </NarrowItem>
            );
          })}
        </NarrowList>
        {/* 11467 SF4: each additive column's line names its column ("Building value
            totals · …"), so a phone user knows what was summed. */}
        {totals.length > 0 &&
          additive.map((col) => {
            const parts = totals.filter((t) => t.sums[col.key] !== undefined);
            if (parts.length === 0) return null;
            const labelId = `${base}-narrow-total-${col.key}`;
            /* Design Review 2032f60e: the column label sits on its own line, then one
               right-aligned, non-breaking line per currency, so an amount never splits. */
            return (
              <NarrowTotal key={col.key} data-narrow-total={col.key}>
                <NarrowTotalLabel id={labelId}>{col.label} totals</NarrowTotalLabel>
                <NarrowTotalList aria-labelledby={labelId}>
                  {parts.map((t) => (
                    <li key={t.currency ?? ''}>
                      {t.currency
                        ? `${t.currency} ${formatDecimalString(
                            t.sums[col.key],
                            editableTableMinorUnits(t.currency, currencyMinorUnits),
                          )} · ${rowsText(t.rowCount)}`
                        : `${formatDecimalString(t.sums[col.key])} · ${rowsText(t.rowCount)}`}
                    </li>
                  ))}
                </NarrowTotalList>
              </NarrowTotal>
            );
          })}
      </>
    );
  };

  /* ---------------------------------------------------------------- grid */
  const renderGrid = () => {
    const grid = interactive;
    return (
      <Scroller
        ref={scrollerRef}
        data-overflow-end={overflow.end ? '' : undefined}
        data-has-end={hasMenu ? '' : undefined}
        style={
          overflow.frame
            ? ({ '--xds-et-frame': `${overflow.frame}px` } as React.CSSProperties)
            : undefined
        }
        // Named after the table in read and edit mode. Without a grid nothing inside is
        // focusable, so the region itself takes focus while it overflows.
        role="region"
        aria-label={`${title}, scrollable table`}
        {...scrollRegion}
      >
        <Table
          ref={gridRef}
          data-overflow-start={overflow.start ? '' : undefined}
          data-overflow-end={overflow.end ? '' : undefined}
          role={grid ? 'grid' : undefined}
          aria-labelledby={headingId}
          aria-describedby={describedBy || undefined}
          aria-busy={loading || undefined}
          aria-rowcount={grid ? rows.length + 1 : undefined}
          aria-colcount={grid ? colCount + 1 : undefined}
          onKeyDown={grid ? onGridKeyDown : undefined}
        >
          <thead>
            <tr aria-rowindex={grid ? 1 : undefined}>
              <th scope="col" data-sticky="num">
                <SrOnly>Row</SrOnly>
                <span aria-hidden="true">#</span>
              </th>
              {columns.map(columnHead)}
              {hasMenu && (
                <th scope="col" data-sticky="end">
                  <SrOnly>Row actions</SrOnly>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {loading
              ? [0, 1, 2].map((i) => (
                  <tr key={`sk-${i}`}>
                    <td data-sticky="num" />
                    {columns.map((col, c) => (
                      <td key={col.key} data-sticky={c === 0 ? 'first' : undefined}>
                        <Skeleton aria-hidden="true" />
                      </td>
                    ))}
                    {hasMenu && <td data-sticky="end" />}
                  </tr>
                ))
              : rows.map((row, r) => {
                  const rowErrors = errorsFor(row.rowId);
                  const inProgress = refusal && refusal.rowId === row.rowId ? refusal : null;
                  const lineId = rowErrorId(base, row.rowId);
                  const hasLine = rowErrors.length > 0 || inProgress;
                  return (
                    <React.Fragment key={row.rowId}>
                      <tr aria-rowindex={grid ? r + 2 : undefined}>
                        <th scope="row" data-sticky="num">
                          {rowNumber(row, r)}
                        </th>
                        {columns.map((col, c) => {
                          const err = errorFor(row.rowId, col.key);
                          const isActive = grid && active.row === r && active.col === c;
                          const isEditing =
                            grid && editing?.rowId === row.rowId && editing.key === col.key;
                          const align = alignFor(col);
                          const describe =
                            err || (isEditing && inProgress && inProgress.key === col.key)
                              ? lineId
                              : undefined;
                          if (!grid) {
                            return (
                              <td
                                key={col.key}
                                data-sticky={c === 0 ? 'first' : undefined}
                                data-align={align}
                              >
                                {renderValue(row, col)}
                              </td>
                            );
                          }
                          return (
                            <Cell
                              key={col.key}
                              id={cellDomId(base, row.rowId, col.key)}
                              role="gridcell"
                              tabIndex={isActive && !isEditing ? 0 : -1}
                              data-sticky={c === 0 ? 'first' : undefined}
                              data-align={align}
                              aria-label={
                                isEditing
                                  ? undefined
                                  : `${col.label}, ${rowName(row, r)}${row.label ? `, ${row.label}` : ''}: ${display(row, col) === '—' ? 'empty' : display(row, col)}`
                              }
                              aria-invalid={err ? true : undefined}
                              aria-describedby={isEditing ? undefined : describe}
                              $invalid={Boolean(err) && !isEditing}
                              $editing={isEditing}
                              onClick={() => {
                                if (editing && !isEditing) commitEditing({ row: r, col: c });
                                else if (!isEditing) moveTo({ row: r, col: c });
                              }}
                              onDoubleClick={() => startEdit(r, c)}
                            >
                              {isEditing && editing ? (
                                renderEditor(
                                  row,
                                  col,
                                  r,
                                  editing,
                                  (next) => setEditing({ ...editing, ...next }),
                                  {
                                    inGrid: true,
                                    onKeyDown: onEditorKeyDown,
                                    describedBy: describe,
                                  },
                                )
                              ) : (
                                <>
                                  {err && <Bang aria-hidden="true">!</Bang>}
                                  {renderValue(row, col)}
                                </>
                              )}
                            </Cell>
                          );
                        })}
                        {hasMenu && (
                          <td
                            role="gridcell"
                            id={cellDomId(base, row.rowId, '__menu')}
                            data-menu-cell=""
                            data-sticky="end"
                            data-row={r}
                          >
                            <MenuButton
                              label={`Actions for ${rowName(row, r)}`}
                              items={menuItems(row, r)}
                              size="sm"
                              placement="bottom-end"
                            />
                          </td>
                        )}
                      </tr>
                      {hasLine && (
                        <tr role={grid ? 'none' : undefined}>
                          <ErrorLine
                            role={grid ? 'none' : undefined}
                            id={lineId}
                            colSpan={columns.length + 1 + (hasMenu ? 1 : 0)}
                          >
                            <ErrorLineText>
                              {inProgress && (
                                <span>
                                  {capitalise(rowName(row, r))} ·{' '}
                                  {columns.find((c) => c.key === inProgress.key)?.label}:{' '}
                                  {inProgress.message}
                                  <Hint>
                                    Enter saves ·{' '}
                                    {restoreHint(
                                      row,
                                      columns.find((c) => c.key === inProgress.key) ?? columns[0],
                                    )}{' '}
                                    · Tab next cell
                                  </Hint>
                                </span>
                              )}
                              {rowErrors.map((e) => (
                                <span key={e.key} style={{ display: 'block' }}>
                                  {capitalise(rowName(row, r))} ·{' '}
                                  {columns.find((c) => c.key === e.key)?.label ?? e.key}:{' '}
                                  {e.message}
                                </span>
                              ))}
                            </ErrorLineText>
                          </ErrorLine>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
          </tbody>
          {!loading && footer}
        </Table>
      </Scroller>
    );
  };

  return (
    <Root ref={rootRef} id={id} className={className} role="group" aria-labelledby={headingId}>
      {header}
      {readOnly && readOnlyReason && <Note>{readOnlyReason}</Note>}
      {!loading && rows.length === 0 ? (
        <Note>{emptyText}</Note>
      ) : narrow && !loading ? (
        renderNarrow()
      ) : (
        renderGrid()
      )}
      {totals.length > 0 && !narrow && rows.length > 0 && !loading && (
        <Meta style={{ marginTop: spacing.xs }}>
          Totals are per currency, never converted or summed across currencies, and count only saved
          values.
        </Meta>
      )}
      {errorSummary && !loading && (
        <Note $tone="error" style={{ marginTop: spacing.sm }}>
          {errorSummary}
        </Note>
      )}
      {addButton && (
        <Actions>
          {addButton}
          {atMax && (
            <Meta id={`${base}-max`}>
              This table holds up to {grouped(maxItems ?? 0)} {itemNoun}s. Remove one to add
              another.
            </Meta>
          )}
        </Actions>
      )}

      <Modal
        open={Boolean(confirm)}
        role="alertdialog"
        title={
          confirm
            ? `Remove ${rowName(confirm, rows.indexOf(confirm))}${confirm.label ? ` · ${confirm.label}` : ''}?`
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
            <Button
              type="button"
              variant="outline"
              tone="danger"
              onClick={() => {
                const row = confirm;
                setConfirm(null);
                if (row) removeRow(row);
              }}
            >
              Remove {confirm ? rowName(confirm, rows.indexOf(confirm)) : itemNoun}
            </Button>
          </>
        }
      >
        {confirm && (
          <p id={confirmBodyId} style={{ margin: 0, lineHeight: 1.5 }}>
            {confirm.removeSummary ? `Its ${confirm.removeSummary} leave this draft. ` : ''}
            They&apos;re kept with the next version as detached values, not deleted, and the
            previous version still shows them. You can restore them from version history.
          </p>
        )}
      </Modal>

      <StatusToast
        message={toast?.message ?? null}
        messageId={toast?.key}
        position={toastPosition}
        action={
          toast && onUndoRemove
            ? { label: 'Undo', onAction: () => onUndoRemove(toast.rowId) }
            : undefined
        }
        onDismiss={() => setToast(null)}
      />
    </Root>
  );
};

const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export default EditableTable;
