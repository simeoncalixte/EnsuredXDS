/**
 * AIN-752 type test (Test Agent). Compiled by `npm run typecheck:stories` and by
 * tests/acceptance/AIN-752/chart-currency.test.mjs (its own tsconfig).
 *
 * Ticket "Check": `tsc` fails for a chart usage without `currency`. Each `@ts-expect-error`
 * below must be a real error; each unmarked line must compile. Design: Architect 13874
 * (TimeSeriesChart `valueKind: 'money'` + `currency: string | null`; LossRatioTrajectoryData
 * `currency: string | null`, required; LossRatioTooltipProps `currency` required).
 */
import React from 'react';
import TimeSeriesChart from '../../components/TimeSeriesChart.js';
import type {
  LossRatioTrajectoryData,
  LossRatioTooltipProps,
} from '../../components/UnderwritingDashboard.types.js';

const points = [{ calculatedAt: '2026-11-30', value: 1, valueDecimal: '1.00' }];

// Must compile: a number series needs no currency (BA addition 1).
export const numberSeries = <TimeSeriesChart points={points} />;
// Must compile: a money series with a currency, or with an explicit null.
export const moneyEur = <TimeSeriesChart points={points} valueKind="money" currency="EUR" />;
export const moneyNull = <TimeSeriesChart points={points} valueKind="money" currency={null} />;

// @ts-expect-error a money series without `currency` must not compile.
export const moneyMissing = <TimeSeriesChart points={points} valueKind="money" />;

const base = {
  points: [] as LossRatioTrajectoryData['points'],
  reinsuranceBasis: 'gross' as const,
  valuationDate: '2026-11-30',
  actuarialMethod: 'bornhuetter-ferguson' as const,
  targetLossRatio: null,
  state: 'ready' as const,
  illustrative: false,
};

// Must compile: currency may be an explicit null ("Currency not recorded").
export const trajectoryNull: LossRatioTrajectoryData = { ...base, currency: null };
export const trajectoryEur: LossRatioTrajectoryData = { ...base, currency: 'EUR' };
// @ts-expect-error trajectory data without `currency` must not compile.
export const trajectoryMissing: LossRatioTrajectoryData = { ...base };

// Must compile: tooltip props with a currency or null.
export const tooltipNull: LossRatioTooltipProps = { currency: null, active: true };
// @ts-expect-error tooltip props without `currency` must not compile (the 'USD' default is gone).
export const tooltipMissing: LossRatioTooltipProps = { active: true };

export default React;
