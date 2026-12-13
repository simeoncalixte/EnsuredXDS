import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { colors } from '../colors.js';
import {
  CURRENCY_NOT_RECORDED,
  formatChartMoney,
  plotAmountToDecimalString,
  recordedCurrency,
} from './chartMoney.js';

export type TimeSeriesPoint = {
  calculatedAt: string;
  /** Plot coordinate. Displayed text for money comes from `valueDecimal` when present. */
  value: number;
  /** Exact decimal string for the amount, e.g. "1250000.50". */
  valueDecimal?: string;
};

type BaseProps = {
  points: TimeSeriesPoint[];
  height?: number;
  /** Series label in the tooltip and table. Defaults to "Value". */
  valueLabel?: string;
};

export type TimeSeriesChartProps =
  | (BaseProps & { valueKind?: 'number' })
  | (BaseProps & {
      valueKind: 'money';
      /** ISO 4217 code, required with no default. `null` renders "Currency not recorded". */
      currency: string | null;
    });

export default function TimeSeriesChart(props: TimeSeriesChartProps) {
  const { points, height = 160, valueLabel = 'Value' } = props;
  const money = props.valueKind === 'money';
  const currency = props.valueKind === 'money' ? props.currency : undefined;

  if (!points || points.length === 0) {
    return (
      <div
        style={{
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: colors.text.secondary,
        }}
      >
        No data
      </div>
    );
  }

  const text = (p: TimeSeriesPoint): string =>
    money
      ? formatChartMoney(
          p.valueDecimal ?? plotAmountToDecimalString(Number(p.value), currency),
          currency,
        )
      : (p.valueDecimal ?? Number(p.value).toLocaleString());

  const data = points.map((p) => ({
    ts: new Date(p.calculatedAt).getTime(),
    value: Number(p.value),
    text: text(p),
  }));

  const note = money && !recordedCurrency(currency) ? CURRENCY_NOT_RECORDED : null;

  return (
    <div style={{ width: '100%', height, position: 'relative' }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 12 }}>
          <CartesianGrid stroke={colors.surfaceDeep} strokeDasharray="3 3" />
          <XAxis
            dataKey="ts"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={(t) =>
              new Date(Number(t)).toLocaleDateString(undefined, { month: 'short', year: '2-digit' })
            }
            tick={{ fill: colors.text.secondary, fontSize: 11 }}
            axisLine={false}
          />
          <YAxis
            dataKey="value"
            tickFormatter={(v) => Number(v).toLocaleString()}
            tick={{ fill: colors.text.secondary, fontSize: 11 }}
            axisLine={false}
          />
          <Tooltip
            labelFormatter={(label) => new Date(Number(label)).toLocaleString()}
            formatter={(_value, _name, item) => [
              `${(item?.payload as { text?: string } | undefined)?.text ?? ''}${note ? ` (${note})` : ''}`,
              valueLabel,
            ]}
          />
          <Line
            type="monotone"
            dataKey="value"
            stroke={colors.roles.series1}
            strokeWidth={2}
            dot={{ r: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
      <table
        style={{
          position: 'absolute',
          width: 1,
          height: 1,
          overflow: 'hidden',
          clip: 'rect(0 0 0 0)',
          whiteSpace: 'nowrap',
        }}
      >
        <caption>{note ? `${valueLabel} over time · ${note}` : `${valueLabel} over time`}</caption>
        <thead>
          <tr>
            <th scope="col">Calculated</th>
            <th scope="col">{valueLabel}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.ts}>
              <th scope="row">{new Date(d.ts).toLocaleDateString()}</th>
              <td>{d.text}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
