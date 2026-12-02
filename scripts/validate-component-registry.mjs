import { readFileSync } from 'node:fs';
import { validateComponentRegistry } from './component-registry.mjs';

const registry = JSON.parse(
  readFileSync(new URL('../schema/component-registry.json', import.meta.url), 'utf8'),
);
const errors = validateComponentRegistry(registry);
if (errors.length) {
  console.error(`schema/component-registry.json has ${errors.length} problem(s):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
const formAllowed = registry.components.filter((c) => c.formAllowed === true).length;
console.log(
  `Component registry valid: ${registry.components.length} components, ${formAllowed} form-allowed with summaries.`,
);
