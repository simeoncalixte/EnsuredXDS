import assert from 'node:assert/strict';
import test from 'node:test';
import { ac1Outcome, evaluateClip } from '../scripts/clip-check.mjs';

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
  const { failures } = evaluateClip({
    width: 375,
    containers: [container({ overflowX: 'clip', text: ['Allocation Map'] })],
  });
  assert.match(failures[0], /^AC1 hidden clip at 375px/);
});

test('AC1: a hidden container fails even if it carries the scroll-region marker', () => {
  const { failures } = evaluateClip({
    width: 1280,
    containers: [
      container({
        overflowX: 'hidden',
        declared: true,
        focusable: true,
        name: 'Schedule',
        text: ['Total insured value'],
      }),
    ],
  });
  assert.equal(failures.length, 1);
});

// PM decision 11766 (AC1 clarification, shared with the EnsuredUI runner).
const iconButton = (overrides = {}) => ({
  kind: 'action',
  selector: 'button[aria-label="More actions"]',
  text: 'More actions',
  sticky: false,
  fullyHidden: false,
  rowOnlyAction: false,
  row: null,
  ...overrides,
});

test('AC1 (b): an icon-only control outside a hidden box fails even with no text outside', () => {
  const { failures, warnings } = evaluateClip({
    width: 375,
    containers: [container({ overflowX: 'hidden', outside: [iconButton()] })],
  });
  assert.equal(failures.length, 2, 'AC1 plus the AC3 entry for the control');
  assert.match(failures[0], /^AC1 hidden clip at 375px: div\.region/);
  assert.match(
    failures[0],
    /controls outside: "button\[aria-label="More actions"\] "More actions""/,
  );
  assert.match(failures[1], /^AC3 action outside its clipping box/);
  assert.deepEqual(warnings, []);
});

test('AC1: box-only overflow (no text or control outside) is a warning, not a failure', () => {
  for (const overflowX of ['hidden', 'clip']) {
    const { failures, warnings } = evaluateClip({
      width: 1280,
      containers: [container({ overflowX })],
    });
    assert.deepEqual(failures, [], overflowX);
    assert.equal(warnings.length, 1, overflowX);
    assert.match(warnings[0], /^AC1 warning \(box-only overflow\) at 1280px: div\.region/);
  }
});

test('AC1: box-only overflow is still listed when a non-interactive money cell is outside', () => {
  // Money outside a hidden box is AC3's failure; AC1 itself only looks at text and controls.
  const { failures, warnings } = evaluateClip({
    width: 1280,
    containers: [container({ overflowX: 'hidden', outside: [money()] })],
  });
  assert.equal(failures.length, 1);
  assert.match(failures[0], /^AC3 money outside/);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /^AC1 warning/);
});

test('ac1Outcome: text or a non-sticky control fails; sticky controls and empty lists do not', () => {
  assert.equal(ac1Outcome({ text: ['General Info'], outside: [] }).fail, true);
  assert.equal(ac1Outcome({ text: [], outside: [iconButton()] }).fail, true);
  assert.equal(ac1Outcome({ text: [], outside: [iconButton({ sticky: true })] }).fail, false);
  assert.equal(ac1Outcome({ text: [], outside: [money()] }).fail, false);
  assert.equal(ac1Outcome({ text: [], outside: [] }).fail, false);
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
  assert.deepEqual(failures, [], 'the sticky cell is exempt and nothing else is outside');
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
