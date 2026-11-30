import { readFileSync, writeFileSync } from 'node:fs';
import { buildComponentPolicy } from './component-policy.mjs';
const registry = JSON.parse(
  readFileSync(new URL('../schema/component-registry.json', import.meta.url), 'utf8'),
);
const data = buildComponentPolicy(registry);
const target = new URL('../../EnsuredConstants/src/componentPolicy.generated.ts', import.meta.url);
const content =
  '// Generated from EnsuredXDS/schema/component-registry.json. Do not edit.\nexport const generatedPolicy = ' +
  JSON.stringify(data, null, 2) +
  ';\n';
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== content) throw new Error('Component policy is stale');
} else writeFileSync(target, content);
