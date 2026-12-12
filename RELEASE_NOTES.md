# Release notes

## 0.10.0-rc.0 — Pine Reserve palette and S03 component scope (AIN-677, AIN-678)

Combined S03 prerelease, published under `next` from `sprint/38-s03`. `latest` stays on
the stable release. **No API change; visual change to every component.** The palette
moves to the Pine Reserve role set, so every consumer page changes colour. Consumers
should adopt it page by page with evidence (EnsuredUI AIN-679), not as a blind bump.

### Palette (AIN-676, AIN-677, AIN-724, AIN-725)

- New semantic role set in `src/paletteRoles.ts` (`pineReserve`, light and dark, plus
  `legacyRoleMap`), re-exported from `src/palette.ts`. `colors.css` exposes
  `--xds-role-*` variables; the old `--xds-*` variables still resolve.
- Components are migrated off raw colour ramps to roles, with an import guard.
- CI contrast gate `test/palette.test.mjs` enforces the 4.5:1 text targets and the
  AIN-724 text-role guard in both themes.
- Mapping and rationale: `docs/palette.md`.
- Pine Reserve `success` and `info` are both blue. Wherever they appear together they
  must carry distinct labels and icons; colour never distinguishes them alone.
- **No alias is removed.** Removal is a later major version (AIN-677 AC2). Deprecated
  aliases and the role each now resolves to:

| Deprecated alias          | Resolves to     |
| ------------------------- | --------------- |
| `background`              | `bg`            |
| `surface`                 | `surface1`      |
| `surfaceVariant`          | `surface3`      |
| `surfaceContainerLow`     | `surface1`      |
| `surfaceContainer`        | `surface2`      |
| `surfaceContainerHigh`    | `surface2`      |
| `surfaceContainerHighest` | `surface3`      |
| `surfaceDeep`             | `surface3`      |
| `surfaceLow`              | `surface1`      |
| `surfacePanel`            | `surface1`      |
| `surfaceRaised`           | `surface1`      |
| `surfaceHigh`             | `surface2`      |
| `surfaceElevated`         | `surface2`      |
| `primary`                 | `brand`         |
| `primaryHover`            | `brandHover`    |
| `primarySoft`             | `brand`         |
| `primaryContainer`        | `brandSubtle`   |
| `onPrimary`               | `onFill`        |
| `onPrimaryContainer`      | `textPrimary`   |
| `secondary`               | `info`          |
| `secondaryContainer`      | `infoSubtle`    |
| `onSecondaryContainer`    | `textPrimary`   |
| `accent`                  | `brand`         |
| `accentStrong`            | `brandHover`    |
| `success`                 | `success`       |
| `info`                    | `info`          |
| `warning`                 | `warning`       |
| `danger`                  | `danger`        |
| `dangerDeep`              | `danger`        |
| `error`                   | `danger`        |
| `errorContainer`          | `dangerSubtle`  |
| `onErrorContainer`        | `textPrimary`   |
| `errorSoft`               | `danger`        |
| `dangerBright`            | `danger`        |
| `onSurface`               | `textPrimary`   |
| `onSurfaceVariant`        | `textSecondary` |
| `onSurfaceStrong`         | `textPrimary`   |
| `onSurfaceMuted`          | `textSecondary` |
| `outline`                 | `border`        |
| `outlineVariant`          | `border`        |
| `border`                  | `border`        |
| `scrim`                   | `scrim`         |
| `tertiaryContainer`       | `surface2`      |
| `textPrimary`             | `textPrimary`   |
| `textSecondary`           | `textSecondary` |
| `textInverse`             | `onFill`        |
| `textAccent`              | `brand`         |
| `navItemBackground`       | `surface2`      |

Documented deviations from the proposed mapping (readability): `primarySoft` → `brand`
(used as accent text), `errorSoft` → `danger` (SideNavBar Log out text; a subtle tint
measured 1.1:1), `surfaceElevated` → `surface2` (status/brand text on `surface3` fell
to 3.7–4.3:1). `dangerDeep`, `tertiaryContainer` and `textAccent` are removed from the
new role set but keep resolving (`danger`, `surface2`, `brand`).

### AIN-643 scope carried in this release

- **SubNavigation per-tab status** (AIN-634): `tabs[].status = { errors?, changed? }`;
  accessible names read "Locations, 2 errors" / "Coverages, changed". Additive.
- **DataTable row selection** (AIN-568, AIN-603, AIN-604): selects eligible ids only.
- **RequestedCoverageEditor** (AIN-618): limit and deductible are exact decimal strings;
  a currency is never defaulted.
- **Palette option tooling** (AIN-675, AIN-676, AIN-700, AIN-701): audit, six candidate
  palettes and colour-vision checks, docs only.

Consumer pin: EnsuredUI moves to `0.10.0-rc.0` as part of AIN-679, not as a standalone bump.

## 0.9.0-rc.1 — ChangeDiff (AIN-264)

Adds the public `ChangeDiff` component and `xds.change-diff` registry entry for
shape proposal and submission-version comparison. Summary, inline and responsive
side-by-side layouts show full paths, detached/seam markers, exact same-currency
deltas, human/AI/system provenance, evidence and controlled opt-in selection.
The component is presentational: it fetches and persists nothing.

This additive prerelease is published under `next`. Consumers can pin
`@simeoncalixte/ensured-xds@0.9.0-rc.1` (or their existing package alias) and import
`ChangeDiff` from the public package entry point. Existing API/UI/Shared catalog
projections and generator policy are unchanged. `latest` stays on the stable
release. No application deployment or completed editor/history workflow is implied.

The owner waived pre-publication Design Review to unblock consumers. Non-blocking
visual improvement reviews are tracked by AIN-572 (comparison layouts) and AIN-573
(proposal selection); this release does not claim independent design approval.

## 0.9.0-rc.0 — component registry metadata (AIN-430)

This minor-version prerelease adds palette metadata to the public component registry.
It is published under `next`; it does not replace the stable `latest` release.

- Form components declare `formAllowed: true` and a plain-language `summary` of at
  most 80 characters. The build validator rejects missing, blank, oversized or
  generator-oriented summaries. Omitted `formAllowed` defaults to `false`.
- Optional `placement` accepts `any` (the default) or `topLevelOnly`. The latter
  requires a nonempty `placementReason`. Requested coverage is top-level only,
  because its coverage collection belongs to the whole submission.
- Generator-facing `description` remains separate and unchanged by this addition.
  The generator continues reading `description`; palette metadata is not generator
  input. Existing shapes remain compatible with the additive registry fields.
- Storybook's **Foundations/Component registry** documents summaries and placement
  reasons. EnsuredUI's disabled palette behavior is tracked separately by AIN-253.

Consumers must update their package lockfiles to the intended XDS release and sync
all three generated catalogs together: EnsuredAPI and EnsuredPipelineShared
`src/formCatalog/xds-components.json`, and EnsuredUI `src/schema/xds-components.json`.
Use `scripts/sync-schema-registry.mjs` from the matching XDS source, then verify
`check:schema-registry` and the application's published-package parity checks.
Do not edit generated copies manually or remove the parity guard.

Package publication does not establish final sprint-to-default delivery or
application deployment. Those retain their existing verification requirements.
