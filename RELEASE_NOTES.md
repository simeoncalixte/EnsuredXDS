# Release notes

## 0.10.0-rc.1 — FormContents groups-only, ConvertedValue, Toggletip, Field wrapper, AA fixes

Additive prerelease from `sprint/38-s03`, published under `next`. Contents:

- AIN-753: `FormContents` accepts groups-only content.
- AIN-765: new `ConvertedValue` and `Toggletip` components.
- AIN-549: `Field` wrapper announces the Unsaved state through `aria-describedby`.
- AIN-569: unlabelled `Checkbox` targets meet the 24 px (44 px coarse) target size.
- AIN-782: dark `danger` text role lifted for AA contrast (details below).
- AIN-752: money charts require a currency (BREAKING type change, details below). It merged to `sprint/38-s03` after this bump PR was opened, so it now rides in rc.1.

### Money charts require a currency (AIN-752)

Breaking type change for chart consumers:

- `LossRatioTooltipProps.currency` is now required (the `'USD'` default is removed).
- `LossRatioTrajectoryData.currency` is `string | null`, required. `null` renders
  "Currency not recorded" with no symbol and no assumed currency.
- `LossRatioTrajectoryPoint.exact` (optional) carries exact decimal strings; tooltip,
  description and table text use them (`EUR 1,250,000.50`) instead of rounded floats.
- `TimeSeriesChart` takes `valueKind: 'money'` with a required `currency` (`string | null`)
  and `valueDecimal` per point. A number series needs no currency; its default tooltip
  label changes from "Exposure" to "Value". The chart now has a visually hidden table.
- Numeric `CurrencyInput` mode (`value`/`onChange`) stays, still `@deprecated`, and logs
  one development-only console warning per instance pointing to `valueDecimal`.
- New internal `chartMoney.ts` formatter (`formatChartMoney`, `recordedCurrency`).

### Dark danger text AA (AIN-782)

Token change: Pine Reserve dark `danger` (and its aliases `dangerBright`, `error`,
`errorSoft`, `dangerDeep`, `--xds-role-danger`) moves from `#FA9C9C` to `#FFAAAA`.
`ValidationMessage` error text on dark `surfaceVariant` / `surfaceContainerHighest`
rises from 4.31:1 to 4.85:1; every dark surface level now passes 4.5:1. Light theme
is unchanged. The new contrast test covers danger text on all five surface levels in
both themes.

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
