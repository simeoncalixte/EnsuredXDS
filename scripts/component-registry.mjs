/**
 * Rules for the palette fields in schema/component-registry.json (AIN-430).
 *
 * - `formAllowed: true` marks a component the shape editor palette may offer.
 * - Every form-allowed entry needs `summary`: plain, user-facing palette copy of at
 *   most 80 characters. `description` stays the AI shape generator's note.
 * - `placement` is optional: 'any' (the default) or 'topLevelOnly'. 'topLevelOnly'
 *   needs a `placementReason` the palette can show next to "Top level only".
 */
export const SUMMARY_MAX_LENGTH = 80;
export const PLACEMENTS = ['any', 'topLevelOnly'];

// Generator instructions, field paths and enum or component names don't belong in user copy.
const GENERATOR_COPY = [
  [/\bdo not generate\b|\bdon't generate\b/i, 'generator instructions'],
  [/\bgenerat(e|or|ed)\b/i, 'generator wording'],
  [/\bxds\.[a-z]/i, 'a registry id'],
  [/[A-Za-z0-9_]+(\[[^\]]*\])?\.[A-Za-z_][A-Za-z0-9_]*\[/, 'a field path'],
  [/\[row\]|\[\d+\]/, 'a field path'],
  [/\b[a-z]{2,}[A-Z][a-z][A-Za-z]*\b/, 'a camelCase field or enum name'],
  [/\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b/, 'an enum constant'],
];

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/** Returns a list of human-readable problems; an empty list means the registry is valid. */
export function validateComponentRegistry(registry) {
  const errors = [];
  if (!registry || !Array.isArray(registry.components))
    return ['registry.components must be an array'];
  const seen = new Set();
  for (const [index, component] of registry.components.entries()) {
    const where = `${component?.id ?? `components[${index}]`}`;
    if (!nonEmptyString(component?.id)) errors.push(`${where}: id is required`);
    else if (seen.has(component.id)) errors.push(`${where}: duplicate id`);
    else seen.add(component.id);
    if (!nonEmptyString(component?.description))
      errors.push(`${where}: description (the generator note) is required`);

    if ('formAllowed' in component && typeof component.formAllowed !== 'boolean')
      errors.push(`${where}: formAllowed must be true or false`);

    const hasSummary = 'summary' in component;
    if (hasSummary && !nonEmptyString(component.summary))
      errors.push(`${where}: summary must be a non-empty string`);
    if (component.formAllowed === true && !hasSummary)
      errors.push(`${where}: summary is required on a formAllowed component`);
    if (nonEmptyString(component.summary)) {
      const summary = component.summary;
      if (summary.length > SUMMARY_MAX_LENGTH)
        errors.push(
          `${where}: summary is ${summary.length} characters; the limit is ${SUMMARY_MAX_LENGTH}`,
        );
      if (summary !== summary.trim())
        errors.push(`${where}: summary has leading or trailing spaces`);
      if (summary === component.description)
        errors.push(`${where}: summary repeats the generator description`);
      for (const [pattern, label] of GENERATOR_COPY)
        if (pattern.test(summary)) errors.push(`${where}: summary contains ${label}`);
    }

    if ('placement' in component && !PLACEMENTS.includes(component.placement))
      errors.push(`${where}: placement must be one of ${PLACEMENTS.join(', ')}`);
    if (component.placement === 'topLevelOnly' && !nonEmptyString(component.placementReason))
      errors.push(`${where}: placementReason is required when placement is topLevelOnly`);
    if ('placementReason' in component && !nonEmptyString(component.placementReason))
      errors.push(`${where}: placementReason must be a non-empty string`);
    if (nonEmptyString(component.placementReason) && (component.placement ?? 'any') === 'any')
      errors.push(`${where}: placementReason is only used with placement topLevelOnly`);
  }
  return errors;
}

/** Placement with its default applied. */
export function placementOf(component) {
  return component.placement ?? 'any';
}
