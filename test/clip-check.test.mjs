import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateClip } from '../scripts/clip-check.mjs';

// Unit tests for the AIN-452 rules. The browser half (collectClipSnapshot) is exercised by
// scripts/run-stories.mjs against real stories; these tests pin the decisions over its output.

const container = (overrides = {}) => ({
  selector: 'div.region',
  overflowX: 'auto',
  scrollWidth: 1206,
  clientWidth: 1150,
  declared: false,
  focusable: false,
  name: '',
  sticky: false,
  text: [],
  outside: [],
  ...overrides,
});

const money = (overrides = {}) => ({
  kind: 'money',
  selector: 'td.total',
  text: 'USD 6,700,000.00',
  sticky: false,
  fullyHidden: false,
  rowOnlyAction: false,
  row: 'tfoot > tr',
  ...overrides,
});

test('AC1: overflow-x hidden that overflows fails and names the clipped text', () => {
  const { failures } = evaluateClip({
    width: 1280,
    containers: [container({ overflowX: 'hidden', text: ['USD 6,700,000.0'] })],
  });
  assert.equal(failures.length, 1);
  assert.match(failures[0], /^AC1 hidden clip at 1280px: div\.region/);
  assert.match(failures[0], /"USD 6,700,000\.0"/);
});

test('AC1: overflow-x clip fails the same way', () => {
  const { failures } = evaluateClip({ width: 375, containers: [container({ overflowX: 'clip' })] });
  assert.match(failures[0], /^AC1 hidden clip at 375px/);
});

test('AC1: a hidden container fails even if it carries the scroll-region marker', () => {
  const { failures } = evaluateClip({
    width: 1280,
    containers: [
      container({ overflowX: 'hidden', declared: true, focusable: true, name: 'Schedule' }),
    ],
  });
  assert.equal(failures.length, 1);
});

test('AC2: an overflowing scroll container without marker, focus or name fails and says why', () => {
  const { failures } = evaluateClip({ width: 1280, containers: [container()] });
  assert.equal(failures.length, 1);
  assert.match(failures[0], /^AC2 undeclared scroll region/);
  assert.match(failures[0], /no data-xds-scroll-region/);
  assert.match(failures[0], /not keyboard-focusable/);
  assert.match(failures[0], /no accessible name/);
});

test('AC2: each missing piece fails on its own', () => {
  for (const missing of ['declared', 'focusable', 'name']) {
    const full = { declared: true, focusable: true, name: 'Buildings schedule' };
    full[missing] = missing === 'name' ? '' : false;
    const { failures } = evaluateClip({ width: 1280, containers: [container(full)] });
    assert.equal(failures.length, 1, `missing ${missing}`);
  }
});

test('AC2: a declared, focusable, named scroll region passes', () => {
  const result = evaluateClip({
    width: 1280,
    containers: [container({ declared: true, focusable: true, name: 'Buildings schedule' })],
  });
  assert.deepEqual(result, { failures: [], warnings: [] });
});

test('AC3: money outside an undeclared scroll region fails', () => {
  const { failures } = evaluateClip({
    width: 1280,
    containers: [container({ outside: [money()] })],
  });
  assert.equal(failures.length, 2);
  assert.match(failures[1], /^AC3 money outside its clipping box at 1280px: td\.total/);
});

test('AC3: money inside a declared, focusable, named scroll region passes (SC 1.4.10 exception)', () => {
  const { failures } = evaluateClip({
    width: 375,
    containers: [
      container({ declared: true, focusable: true, name: 'Schedule', outside: [money()] }),
    ],
  });
  assert.deepEqual(failures, []);
});

test('AC3: a story-declared sticky element is exempt', () => {
  const { failures } = evaluateClip({
    width: 375,
    containers: [container({ overflowX: 'hidden', outside: [money({ sticky: true })] })],
  });
  assert.equal(failures.length, 1, 'the container still fails AC1, the sticky cell does not');
  assert.doesNotMatch(failures[0], /AC3/);
});

test('AC3: a row whose only action is fully outside the box warns but does not fail', () => {
  const action = money({
    kind: 'action',
    text: 'View claim',
    fullyHidden: true,
    rowOnlyAction: true,
  });
  const { failures, warnings } = evaluateClip({
    width: 375,
    containers: [container({ declared: true, focusable: true, name: 'Claims', outside: [action] })],
  });
  assert.deepEqual(failures, []);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /only action in row tfoot > tr/);
});

test('AC4: allowClip with a reason skips the checks and reports the reason', () => {
  const result = evaluateClip(
    { width: 1280, containers: [container({ overflowX: 'hidden' })] },
    { allowClip: '  Consumer-owned wrapper  ' },
  );
  assert.deepEqual(result, { failures: [], warnings: [], allowClip: 'Consumer-owned wrapper' });
});

test('AC4: an empty or non-string allowClip reason fails', () => {
  for (const allowClip of ['', '   ', true, null]) {
    const { failures } = evaluateClip({ width: 1280, containers: [] }, { allowClip });
    assert.equal(failures.length, 1, String(allowClip));
    assert.match(failures[0], /^AC4/);
  }
});

test('no overflowing containers means no failures', () => {
  assert.deepEqual(evaluateClip({ width: 1280, containers: [] }), { failures: [], warnings: [] });
});
