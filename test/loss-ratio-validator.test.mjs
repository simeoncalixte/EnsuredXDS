import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer as createHttpServer } from 'node:http';
import { validateDashboardProps } from '../dist/components/validateDashboardProps.js';

const point = {
  month: '2026-10',
  incomingCount: 1,
  boundCount: 1,
  proposedPremium: 1,
  boundPremium: 1,
  earnedPremium: 1,
  incomingLoss: 1,
  boundLoss: 1,
  paid: 1,
  caseReserves: 1,
  ibnr: 1,
  incomingRatio: 0.5,
  boundRatio: 0.5,
  claimsRatio: null,
};
const data = (currency, extra = {}) => ({
  points: [{ ...point, ...extra }],
  currency,
  reinsuranceBasis: 'gross',
  valuationDate: '2026-10-31',
  actuarialMethod: 'bornhuetter-ferguson',
  targetLossRatio: null,
  state: 'ready',
  illustrative: false,
});
const props = (d) => ({ selectionLabel: 'All', data: d });

test('loss-ratio-trajectory validator accepts exact strings with a currency', () => {
  assert.doesNotThrow(() =>
    validateDashboardProps(
      'xds.loss-ratio-trajectory',
      props(data('EUR', { exact: { paid: '1250000.50' } })),
    ),
  );
});

test('loss-ratio-trajectory validator accepts a null currency', () => {
  assert.doesNotThrow(() => validateDashboardProps('xds.loss-ratio-trajectory', props(data(null))));
});

test('loss-ratio-trajectory validator rejects a missing currency', () => {
  const d = data('EUR');
  delete d.currency;
  assert.throws(() => validateDashboardProps('xds.loss-ratio-trajectory', props(d)));
});

test('plot-number fallback rounds to minor units, never raw float digits', async () => {
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: { server: createHttpServer() } },
    ssr: { noExternal: ['styled-components'] },
  });
  try {
    const { plotAmountToDecimalString, formatChartMoney } = await server.ssrLoadModule(
      '/src/components/chartMoney.ts',
    );
    assert.equal(
      formatChartMoney(plotAmountToDecimalString(12345.678912, 'USD'), 'USD'),
      'USD 12,345.68',
    );
    assert.equal(plotAmountToDecimalString(0.30000000000000004, null), '0');
    assert.equal(plotAmountToDecimalString(1234.5, 'JPY'), '1235');
  } finally {
    await server.close();
  }
});
