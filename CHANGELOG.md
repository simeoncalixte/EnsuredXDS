# Changelog

Full release history is in `RELEASE_NOTES.md`. Latest entry:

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
