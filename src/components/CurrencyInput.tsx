import React, { useEffect, useId, useRef, useState } from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { spacing, typography } from '../tokens.js';
import { useFieldContext } from './Field.js';

export const coverageCurrencies = [
  'USD',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'CHF',
  'JPY',
  'CNY',
  'HKD',
  'SGD',
  'NZD',
  'INR',
  'AED',
  'ZAR',
  'BRL',
  'MXN',
];
/**
 * Minor units (decimal places) of an ISO 4217 currency, e.g. USD 2, JPY 0, KWD 3.
 * Returns `null` when the code is empty or not a currency Intl knows, so no limit is enforced.
 */
export function currencyMinorUnits(currencyCode: string | null | undefined): number | null {
  if (!currencyCode || !/^[A-Za-z]{3}$/.test(currencyCode)) return null;
  try {
    return (
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currencyCode.toUpperCase(),
      }).resolvedOptions().maximumFractionDigits ?? null
    );
  } catch {
    return null;
  }
}

/** Groups the integer part of a non-negative decimal string with commas, without a float. */
export function formatCurrencyDecimal(value: string | null | undefined): string {
  if (value == null || value === '') return '';
  const [whole, fraction] = value.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction === undefined ? grouped : `${grouped}.${fraction}`;
}

export type CurrencyDecimalParse =
  { ok: true; value: string | null } | { ok: false; reason: 'not-a-number' | 'too-many-decimals' };

/**
 * Parses what the user typed (commas allowed) into a canonical, non-negative decimal string.
 * Leading zeros are dropped, a trailing "." is dropped, and fraction digits are kept exactly.
 * Input with more decimals than `minorUnits` is refused, never rounded.
 */
export function parseCurrencyDecimal(raw: string, minorUnits: number | null): CurrencyDecimalParse {
  const plain = raw.replace(/,/g, '');
  if (!/^\d*(\.\d*)?$/.test(plain)) return { ok: false, reason: 'not-a-number' };
  if (plain === '' || plain === '.') return { ok: true, value: null };
  const [whole, fraction = ''] = plain.split('.');
  if (minorUnits !== null && fraction.length > minorUnits)
    return { ok: false, reason: 'too-many-decimals' };
  if (minorUnits === 0 && plain.includes('.')) return { ok: false, reason: 'too-many-decimals' };
  const canonicalWhole = whole.replace(/^0+(?=\d)/, '') || '0';
  return { ok: true, value: fraction ? `${canonicalWhole}.${fraction}` : canonicalWhole };
}

/** True when a decimal string has more decimals than the currency allows (e.g. after a currency change). */
export function exceedsCurrencyMinorUnits(
  value: string | null | undefined,
  currencyCode: string | null | undefined,
): boolean {
  const units = currencyMinorUnits(currencyCode);
  if (value == null || units === null) return false;
  return (value.split('.')[1]?.length ?? 0) > units;
}

const isDevelopment = (): boolean => {
  try {
    return process.env.NODE_ENV !== 'production';
  } catch {
    return false;
  }
};

const minorUnitsMessage = (code: string, units: number) =>
  units === 0
    ? `${code} amounts have no decimal places. The extra digit was not added.`
    : `${code} amounts allow up to ${units} decimal place${units === 1 ? '' : 's'}. The extra digit was not added.`;

const lockedDigitsMessage = (code: string, units: number) =>
  `${minorUnitsMessage(code, units)} Digits typed after it were not added either, so the amount is unchanged. Move the cursor or press Backspace to keep editing.`;

/** Keys that move the caret or change the selection, so they end a refusal lock. */
const caretKeys = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Backspace',
  'Delete',
]);

/** Text inserted between `before` and `after` when nothing was removed, else `null`. */
const pureInsertion = (before: string, after: string): string | null => {
  if (after.length <= before.length) return null;
  let start = 0;
  while (start < before.length && before[start] === after[start]) start += 1;
  let end = 0;
  while (
    end < before.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  )
    end += 1;
  if (start + end !== before.length) return null;
  return after.slice(start, after.length - end);
};

export type CurrencyInputProps = {
  label: string;
  /**
   * @deprecated Numbers lose precision for money. Pass `valueDecimal` (a decimal string) and
   * `onDecimalChange` instead. Kept for existing consumers; removal needs a major version.
   */
  value?: number | string | null;
  /**
   * Exact amount as a non-negative decimal string, e.g. "1250000.50" (`null` when empty).
   * Setting this (or `onDecimalChange`) turns on decimal mode: the amount never passes through
   * a JS number, and input beyond the currency's minor units is refused, not rounded.
   */
  valueDecimal?: string | null;
  currencyCode?: string;
  currencies?: string[];
  disabled?: boolean;
  /** Marks the amount as failing validation (`aria-invalid` on the amount input). */
  invalid?: boolean;
  /** Id(s) of the element(s) describing the amount, usually a ValidationMessage. */
  describedBy?: string;
  renderInput?: (key: 'amount' | 'currencyCode', control: React.ReactNode) => React.ReactNode;
  /**
   * @deprecated Receives a JS number, which can lose precision. Not called in decimal mode;
   * use `onDecimalChange`.
   */
  onChange?: (value: number | null) => void;
  /** Decimal mode: receives the canonical decimal string, or `null` when the amount is cleared. */
  onDecimalChange?: (value: string | null) => void;
  onCurrencyChange: (currency: string) => void;
};
const Group = styled.div<{ $invalid: boolean }>`
  display: flex;
  min-width: 0;
  border: 1px solid ${({ $invalid }) => ($invalid ? colors.error : colors.outlineVariant)};
  border-radius: 7px;
  background: ${colors.surfaceContainerLow};
  overflow: hidden;
  &:focus-within {
    outline: 2px solid ${colors.primary};
    outline-offset: 2px;
  }
  input,
  select {
    color: ${colors.text.primary};
    background: transparent;
    border: 0;
    padding: 11px 12px;
    font: inherit;
    outline: none;
  }
  input {
    min-width: 0;
    width: 100%;
  }
  select {
    width: 96px;
    flex-shrink: 0;
    border-right: 1px solid ${colors.outlineVariant};
  }
  option {
    background: ${colors.surfaceContainer};
  }
`;
const RefusalHint = styled.p`
  margin: 0;
  color: ${colors.onSurfaceVariant};
  font-size: ${typography.sizes.xs}px;
  &:not(:empty) {
    margin-top: ${spacing.xs}px;
  }
`;
const format = (value: CurrencyInputProps['value']) =>
  value == null || value === ''
    ? ''
    : Number(value).toLocaleString('en-US', { maximumFractionDigits: 10 });

/**
 * Commas are display-only. In decimal mode (`valueDecimal` / `onDecimalChange`) the controlled
 * value is an exact decimal string; otherwise (deprecated) it is numeric, or null when cleared.
 */
export function CurrencyInput({
  label,
  value,
  valueDecimal,
  onDecimalChange,
  currencyCode = '',
  currencies = coverageCurrencies,
  disabled: disabledProp,
  invalid: invalidProp,
  describedBy: describedByProp,
  onChange,
  onCurrencyChange,
  renderInput,
}: CurrencyInputProps) {
  // Inside a Field the group and amount are named by the Field's visible label.
  const field = useFieldContext();
  const invalid = invalidProp ?? field?.invalid ?? false;
  const describedBy = describedByProp ?? field?.describedBy;
  const disabled = disabledProp ?? (field?.disabled || undefined);
  const decimalMode = valueDecimal !== undefined || onDecimalChange !== undefined;
  const warnedNumeric = useRef(false);
  useEffect(() => {
    if (decimalMode || warnedNumeric.current || !isDevelopment()) return;
    warnedNumeric.current = true;
    console.warn(
      'CurrencyInput: numeric mode (value/onChange) is deprecated. Use valueDecimal and onDecimalChange.',
    );
  }, [decimalMode]);
  const display = () => (decimalMode ? formatCurrencyDecimal(valueDecimal) : format(value));
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(display);
  const [refusal, setRefusal] = useState('');
  // PM 11391 C1: after a refused separator or fraction digit, the following digit keystrokes
  // are refused too, so a refused "." can never re-scale the integer part (JPY "480000.5" must
  // not become 4,800,005). Backspace/Delete, a caret move or selection, a paste or blur unlock.
  const locked = useRef(false);
  const pasting = useRef(false);
  const unlock = () => {
    locked.current = false;
  };
  useEffect(() => {
    if (!focused) setDraft(display());
    // display() reads only the props listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, valueDecimal, decimalMode, focused]);
  useEffect(() => {
    if (decimalMode && onChange && !onDecimalChange && isDevelopment())
      console.warn(
        'CurrencyInput: onChange is not called in decimal mode (valueDecimal). Use onDecimalChange.',
      );
  }, [decimalMode, onChange, onDecimalChange]);
  const minorUnits = currencyMinorUnits(currencyCode);
  const refusalId = `${useId()}-refusal`;
  const amountDescribedBy =
    [describedBy, decimalMode && refusal ? refusalId : ''].filter(Boolean).join(' ') || undefined;
  const decorate = (key: 'amount' | 'currencyCode', control: React.ReactNode) =>
    renderInput ? (
      <div style={{ display: 'flex', minWidth: 0, flex: key === 'amount' ? 1 : undefined }}>
        {renderInput(key, control)}
      </div>
    ) : (
      control
    );
  const group = (
    <Group $invalid={invalid} role={field ? 'group' : undefined} aria-labelledby={field?.labelId}>
      {decorate(
        'currencyCode',
        <select
          aria-label={`${label} currency`}
          value={currencyCode}
          disabled={disabled}
          onChange={(e) => onCurrencyChange(e.target.value)}
        >
          <option value="">Currency</option>
          {[...new Set([...currencies, ...(currencyCode ? [currencyCode] : [])])].map((code) => (
            <option key={code} value={code}>
              {code}
            </option>
          ))}
        </select>,
      )}
      {decorate(
        'amount',
        <input
          id={field?.controlId}
          aria-label={field ? undefined : `${label} amount`}
          aria-labelledby={field?.labelId}
          aria-required={field?.required ? true : undefined}
          aria-invalid={invalid || undefined}
          aria-describedby={amountDescribedBy}
          type="text"
          inputMode="decimal"
          placeholder="Amount"
          value={draft}
          disabled={disabled}
          onFocus={() => {
            setFocused(true);
            setRefusal('');
          }}
          onBlur={() => {
            setFocused(false);
            unlock();
          }}
          onKeyDown={(e) => {
            if (caretKeys.has(e.key) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a'))
              unlock();
          }}
          onPointerDown={unlock}
          onPaste={() => {
            unlock();
            pasting.current = true;
          }}
          onChange={(e) => {
            if (decimalMode) {
              const fromPaste = pasting.current;
              pasting.current = false;
              const code = currencyCode.toUpperCase();
              if (locked.current && minorUnits !== null) {
                const inserted = pureInsertion(draft, e.target.value);
                if (inserted !== null && /\d/.test(inserted)) {
                  setRefusal(lockedDigitsMessage(code, minorUnits));
                  return;
                }
                if (inserted === null) unlock();
              }
              // A paste is checked whole: over-precision is refused, never truncated (C2).
              const parsed = parseCurrencyDecimal(e.target.value, minorUnits);
              if (!parsed.ok) {
                if (parsed.reason === 'too-many-decimals' && minorUnits !== null) {
                  setRefusal(minorUnitsMessage(code, minorUnits));
                  if (!fromPaste) locked.current = true;
                }
                return;
              }
              setDraft(e.target.value);
              onDecimalChange?.(parsed.value);
              return;
            }
            const raw = e.target.value.replace(/,/g, '');
            if (!/^\d*(\.\d*)?$/.test(raw)) return;
            const amount = raw === '' || raw === '.' ? null : Number(raw);
            if (amount !== null && !Number.isFinite(amount)) return;
            setDraft(e.target.value);
            onChange?.(amount);
          }}
        />,
      )}
    </Group>
  );
  if (!decimalMode) return group;
  // Decimal mode: a visible, polite reason when a keystroke is refused. It stays until the
  // amount is focused again, so the next keystroke can't hide why a digit was dropped.
  return (
    <div style={{ minWidth: 0 }}>
      {group}
      <RefusalHint id={refusalId} role="status" aria-live="polite" data-xds-currency-refusal="">
        {refusal}
      </RefusalHint>
    </div>
  );
}
export default CurrencyInput;
