/**
 * The AI shape generator's view of the registry. It reads `description`, never the
 * user-facing `summary` or the palette `placement` fields (AIN-430 AC4).
 */
export function buildComponentPolicy(registry) {
  const data = {
    version: registry.policyVersion,
    components: registry.components
      .filter((c) => c.fieldTypes.length || c.binding === 'coverages')
      .map(({ id, version, fieldTypes, description, binding }) => ({
        id,
        version,
        fieldTypes,
        description,
        ...(binding ? { semantic: binding } : {}),
      })),
    defaults: registry.defaults,
  };
  for (const rule of data.defaults)
    if (!data.components.some((c) => c.id === rule.ref.id && c.version === rule.ref.version))
      throw new Error('Invalid policy default');
  return data;
}
