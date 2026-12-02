import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  validateComponentRegistry,
  placementOf,
  SUMMARY_MAX_LENGTH,
} from '../scripts/component-registry.mjs';
import { buildComponentPolicy } from '../scripts/component-policy.mjs';

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const registry = readJson('../schema/component-registry.json');
const snapshot = readJson('./fixtures/generator-input.snapshot.json');

const base = {
  id: 'xds.example',
  version: 1,
  export: '@ensured/xds/components/Input',
  fieldTypes: ['text'],
  description: 'Generator note.',
};
const errorsFor = (component) => validateComponentRegistry({ components: [component] });

test('the shipped registry is valid and every form-allowed entry has a short summary', () => {
  assert.deepEqual(validateComponentRegistry(registry), []);
  const formAllowed = registry.components.filter((c) => c.formAllowed === true);
  assert.ok(formAllowed.length >= 8);
  for (const component of formAllowed) {
    assert.equal(typeof component.summary, 'string', component.id);
    assert.ok(component.summary.length > 0 && component.summary.length <= SUMMARY_MAX_LENGTH);
    assert.notEqual(component.summary, component.description, component.id);
  }
});

test('summary copy matches the AIN-253 Rev 1.1 palette design', () => {
  const summaryOf = (id) => registry.components.find((c) => c.id === id)?.summary;
  assert.equal(summaryOf('xds.input'), 'A short answer, such as a name or reference.');
  assert.equal(summaryOf('xds.currency'), 'An exact amount with its currency.');
  assert.equal(summaryOf('xds.select'), 'One answer from a list you define.');
  assert.equal(summaryOf('xds.toggle-switch'), 'A yes or no answer.');
});

test('AC1: a form-allowed entry without a summary, or with a long one, fails', () => {
  assert.match(errorsFor({ ...base, formAllowed: true }).join('\n'), /summary is required/);
  assert.match(
    errorsFor({ ...base, formAllowed: true, summary: '   ' }).join('\n'),
    /summary must be a non-empty string/,
  );
  assert.match(
    errorsFor({ ...base, formAllowed: true, summary: 'a'.repeat(81) }).join('\n'),
    /81 characters; the limit is 80/,
  );
  assert.deepEqual(errorsFor({ ...base, formAllowed: true, summary: 'a'.repeat(80) }), []);
  assert.match(errorsFor({ ...base, formAllowed: 'yes' }).join('\n'), /true or false/);
  // Entries that are not form-allowed don't need one.
  assert.deepEqual(errorsFor(base), []);
});

test('AC1: summary rejects generator instructions, field paths and enum names', () => {
  for (const summary of [
    'Owns the coverages; do not generate duplicate coverage fields.',
    'Binds to locations[row].buildings.',
    'Sets coverageLimit for the row.',
    'Uses SUBJECT_COVERAGES.',
    'Same as xds.input.',
  ]) {
    assert.notDeepEqual(errorsFor({ ...base, formAllowed: true, summary }), [], summary);
  }
  assert.deepEqual(
    errorsFor({ ...base, formAllowed: true, summary: 'A number with a unit, such as kW.' }),
    [],
  );
});

test('AC2: placement defaults to any, accepts only any or topLevelOnly, and topLevelOnly needs a reason', () => {
  assert.equal(placementOf(base), 'any');
  assert.deepEqual(errorsFor({ ...base, placement: 'any' }), []);
  assert.match(errorsFor({ ...base, placement: 'nested' }).join('\n'), /any, topLevelOnly/);
  assert.match(
    errorsFor({ ...base, placement: 'topLevelOnly' }).join('\n'),
    /placementReason is required/,
  );
  assert.match(
    errorsFor({ ...base, placement: 'topLevelOnly', placementReason: ' ' }).join('\n'),
    /placementReason/,
  );
  assert.deepEqual(errorsFor({ ...base, placement: 'topLevelOnly', placementReason: 'Why.' }), []);
  assert.match(
    errorsFor({ ...base, placementReason: 'Why.' }).join('\n'),
    /only used with placement topLevelOnly/,
  );
});

test('AC3: requested coverage is top level only, with the agreed reason', () => {
  const coverage = registry.components.find((c) => c.id === 'xds.requested-coverage');
  assert.equal(coverage.placement, 'topLevelOnly');
  assert.equal(
    coverage.placementReason,
    'Coverage belongs to the whole submission, so it can only sit at the top level of the form.',
  );
  assert.equal(
    registry.components.filter((c) => placementOf(c) === 'topLevelOnly').length,
    1,
    'no other component changed placement',
  );
});

test('AC4: the generator input (policy and descriptions) is unchanged from main 3f01961', () => {
  assert.deepEqual(buildComponentPolicy(registry), snapshot.policy);
  const descriptions = Object.fromEntries(registry.components.map((c) => [c.id, c.description]));
  assert.deepEqual(descriptions, snapshot.descriptions);
  const policyText = JSON.stringify(buildComponentPolicy(registry));
  for (const field of ['summary', 'placement', 'placementReason', 'formAllowed'])
    assert.ok(!policyText.includes(`"${field}"`), `${field} must not reach the generator policy`);
});

test('the CLI validator (run by npm run build) passes the shipped registry', () => {
  const script = fileURLToPath(
    new URL('../scripts/validate-component-registry.mjs', import.meta.url),
  );
  const ok = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Component registry valid/);
});
