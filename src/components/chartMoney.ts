import { formatDecimalString } from './EditableTable.js';

/** Shown wherever an amount has no recorded currency. Never replaced by a default such as USD. */
export const CURRENCY_NOT_RECORDED = 'Currency not recorded';

/** Returns the ISO 4217 code when Intl accepts it, otherwise null (missing or malformed). */
export function recordedCurrency(currency: string | null | undefined): string | null {
  if (typeof currency !== 'string' || currency.trim() === '') return null;
  const code = currency.trim().toUpperCase();
  try {
    new Intl.NumberFormat('en-US', { style: 'currency', currency: code });
    return code;
  } catch {
    return null;
  }
}

/** Minor units for a currency code (JPY 0, USD 2), from Intl. */
const minorUnits = (code: string): number =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).resolvedOptions()
    .maximumFractionDigits ?? 2;

/**
 * Formats an exact decimal string for chart text: "EUR 1,250,000.50", or the grouped amount
 * alone when the currency is not recorded. Never a symbol, never through a JS number.
 */
export function formatChartMoney(amount: string, currency: string | null | undefined): string {
  const code = recordedCurrency(currency);
  if (!code) return formatDecimalString(amount);
  return `${code} ${formatDecimalString(amount, minorUnits(code))}`;
}

/** Convert a plot number to a decimal string without exponent notation, for display fallback. */
export function numberToDecimalString(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  const s = String(value);
  if (!/e/i.test(s)) return s;
  return value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 });
}

/**
 * Fallback for a plot number with no exact decimal string: rounded to the currency's minor
 * units (0 decimals when the currency is not recorded), so float noise such as
 * 0.30000000000000004 is never shown as if it were recorded precision.
 */
export function plotAmountToDecimalString(
  value: number,
  currency: string | null | undefined,
): string {
  if (!Number.isFinite(value)) return String(value);
  const code = recordedCurrency(currency);
  const digits = code ? minorUnits(code) : 0;
  return value.toLocaleString('en-US', {
    useGrouping: false,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
