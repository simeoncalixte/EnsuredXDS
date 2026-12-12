import React from 'react';
import styled from 'styled-components';
import { colors } from '../colors.js';
import { formatDateOnly } from '../formatDateOnly.js';
import { spacing, typography } from '../tokens.js';
import FinancialValue, {
  formatFinancialAmount,
  type FinancialValueState,
} from './FinancialValue.js';
import Toggletip from './Toggletip.js';

/** A rate quoted by one provider. */
export type ConversionRate = {
  /** Exact decimal string, e.g. "1.25". */
  rate: string;
  /** Provider label, e.g. "Central bank reference". */
  source: string;
  /** Date the rate applies to, `YYYY-MM-DD`. */
  rateDate: string;
};

/** How a figure was (or could not be) converted into the viewer's currency. */
export type Conversion = {
  /** Converted amount as an exact decimal string. `null` when there is no rate or rates disagree. */
  amount: string | null;
  /** ISO 4217 code of the viewer's currency. */
  currency: string;
  /** Rate used. `null` when there is none. */
  rate: string | null;
  /** Date the rate applies to, `YYYY-MM-DD`. */
  rateDate: string | null;
  /** Where the rate came from. */
  source: string | null;
  /** True when the rate is older than the product's freshness rule. A visible note is added. */
  stale: boolean;
  /** Why there is no converted amount. */
  reason?: 'no_rate' | 'conflict';
  /** With `reason: 'conflict'`: every provider's rate. They are listed, never averaged. */
  rates?: ConversionRate[];
  /** The rate the figure was priced or quoted at, and the movement in converted currency since. */
  reference?: {
    rate: string;
    rateDate: string;
    /** Exact decimal string in the converted currency. Negative when the figure fell. */
    difference: string;
  };
};

export type ConvertedValueProps = {
  /** The figure in its own (contractual) currency. Exact decimal string. Always shown. */
  amount: string;
  /** ISO 4217 code of the figure's own currency. */
  currency: string;
  /** Truthfulness state of the original figure. */
  state: FinancialValueState;
  conversion: Conversion;
  /** BCP 47 locale for number formatting. */
  locale?: string;
  /** Render the rate disclosure open initially (stories and tests). */
  defaultOpen?: boolean;
  /** Use `end` in table columns. */
  align?: 'start' | 'end';
  className?: string;
};

const Root = styled.span<{ $align: 'start' | 'end' }>`
  display: inline-flex;
  flex-direction: column;
  gap: ${spacing.xs}px;
  align-items: ${({ $align }) => ($align === 'end' ? 'flex-end' : 'flex-start')};
  text-align: ${({ $align }) => $align};
  max-width: 100%;
  color: ${colors.text.primary};
  font-variant-numeric: tabular-nums;
`;

const Own = styled.span`
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
`;

const ConvertedLine = styled.span`
  color: ${colors.text.secondary};
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.sm}px;
  overflow-wrap: anywhere;
`;

const Tag = styled.span`
  font-size: ${typography.sizes.xs}px;
  text-decoration: underline dotted;
  text-underline-offset: 3px;
`;

const Note = styled.span`
  color: ${colors.text.primary};
  font-family: ${typography.fontFamily};
  font-size: ${typography.sizes.xs}px;
  line-height: 1.5;
  max-width: 36ch;
  overflow-wrap: anywhere;
`;

const Strong = styled.span`
  font-weight: ${typography.weights.semibold};
`;

const Rates = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Details = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px ${spacing.sm}px;
  margin: 0;

  dt {
    color: ${colors.text.secondary};
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
`;

const money = (amount: string, currency: string, locale?: string): string => {
  try {
    return formatFinancialAmount(amount, currency, 'full', locale).text;
  } catch {
    return `${currency} ${amount}`;
  }
};

const day = (iso: string): string => formatDateOnly(iso) ?? iso;

/** Signed difference text: "+USD 150,000.00" or "−USD 20,000.00". */
const signed = (difference: string, currency: string, locale?: string): string => {
  const text = money(difference, currency, locale);
  return difference.trim().startsWith('-') || text.startsWith('−') ? text : `+${text}`;
};

/**
 * Shows a money figure in its own contractual currency and, beside it, the same figure converted
 * into the viewer's currency. The original amount is always visible text; the conversion never
 * replaces it, is never summed and is never rounded or averaged here.
 *
 * Marker and disclosure: the converted amount is a button (via `Toggletip`) labelled "Converted"
 * that reveals the original amount, rate, rate source and rate date.
 *
 * States, derived from `conversion`:
 * - converted: the default.
 * - stale (`stale: true`): a visible "Stale rate" note with the rate date.
 * - no rate (`reason: 'no_rate'`): "No conversion rate available"; the original only, never a guessed rate.
 * - rates disagree (`reason: 'conflict'`): "Rates disagree"; every provider's rate and date, no converted amount.
 * - FX moved (`reference`): the movement since the priced rate, in a neutral tone (never an alarm).
 */
export function ConvertedValue({
  amount,
  currency,
  state,
  conversion,
  locale,
  defaultOpen,
  align = 'start',
  className,
}: ConvertedValueProps) {
  const { reason, reference, stale } = conversion;
  const hasAmount = conversion.amount != null && reason == null;
  const converted = hasAmount
    ? money(conversion.amount as string, conversion.currency, locale)
    : null;
  const own = money(amount, currency, locale);
  const noRate = reason === 'no_rate' || (reason == null && conversion.amount == null);
  const kind = noRate ? 'no-rate' : reason === 'conflict' ? 'rates-disagree' : 'converted';

  const original =
    state === 'verified' ? (
      <Own>{own}</Own>
    ) : (
      <FinancialValue
        amount={amount}
        currency={currency}
        state={state}
        locale={locale}
        align={align}
      />
    );

  return (
    <Root
      $align={align}
      className={className}
      data-xds="converted-value"
      data-conversion={kind}
      data-fx-moved={reference ? 'true' : undefined}
    >
      {original}

      {hasAmount ? (
        <ConvertedLine>
          <Toggletip
            defaultOpen={defaultOpen}
            label={`Converted: about ${converted}. Show rate, source and date`}
            placement={align === 'end' ? 'bottom-end' : 'bottom-start'}
            triggerContent={
              <>
                <span aria-hidden="true">≈</span> <span>{converted}</span> <Tag>converted</Tag>
              </>
            }
          >
            <Details>
              <dt>Original</dt>
              <dd>{own}</dd>
              <dt>Rate</dt>
              <dd>
                {conversion.rate
                  ? `${currency} 1 = ${conversion.currency} ${conversion.rate}`
                  : 'Not recorded'}
              </dd>
              <dt>Source</dt>
              <dd>{conversion.source ? conversion.source : 'Not recorded'}</dd>
              <dt>Rate date</dt>
              <dd>{conversion.rateDate ? day(conversion.rateDate) : 'Not recorded'}</dd>
            </Details>
          </Toggletip>
        </ConvertedLine>
      ) : null}

      {noRate ? (
        <Note>
          <Strong>No conversion rate available.</Strong> Showing {currency} only.
        </Note>
      ) : null}

      {reason === 'conflict' ? (
        <Note>
          <Strong>Rates disagree.</Strong> Not converted until one provider is chosen.
          <Rates aria-label={`${currency} to ${conversion.currency} rates by provider`}>
            {(conversion.rates ?? []).map((item) => (
              <li key={`${item.source}-${item.rate}`}>
                {item.source}: {item.rate} ({day(item.rateDate)})
              </li>
            ))}
          </Rates>
        </Note>
      ) : null}

      {hasAmount && stale ? (
        <Note>
          <Strong>Stale rate.</Strong> Rate date{' '}
          {conversion.rateDate ? day(conversion.rateDate) : 'not recorded'}; the converted amount
          may be out of date.
        </Note>
      ) : null}

      {hasAmount && reference ? (
        <Note>
          <Strong>FX moved {signed(reference.difference, conversion.currency, locale)}</Strong>{' '}
          since priced at {reference.rate} on {day(reference.rateDate)}; now {conversion.rate}.
        </Note>
      ) : null}
    </Root>
  );
}

export default ConvertedValue;
