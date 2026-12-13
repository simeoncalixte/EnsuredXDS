# AIN-752 acceptance tests: money charts require a currency; numeric CurrencyInput deprecated

Branch `tests/AIN-752`, from EnsuredXDS `main`. Test-only, no application code. The design
(Architect, Jira 13874) is written against `sprint/38-s03`. `main` is an ancestor of that branch,
so this branch merges into a feature branch cut from `sprint/38-s03` without conflicts. The
tests were verified on `sprint/38-s03` @ `598eea4`.

## Run

```sh
npm ci
node --test --test-concurrency=1 "tests/acceptance/AIN-752/*.test.mjs"     # SSR, formatter, static, tsc
npm run build-storybook && node scripts/run-stories.mjs --title "Acceptance/AIN-752"
# AC3 (dev-only warning) needs the dev server:
npm run storybook &  node scripts/run-stories.mjs --url http://localhost:6006 --title "Acceptance/AIN-752" --id currency-input
```

Set `PLAYWRIGHT_MODULE` if `import('playwright')` doesn't resolve.

## Map

| Source                                | Test                                                                                                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1, currency null / undefined        | `chart-currency.test.mjs` AC1 ×4; stories `LossRatioCurrencyNotRecorded`, `TimeSeriesMoneyCurrencyNotRecorded`                                                   |
| AC2, exact strings                    | `chart-currency.test.mjs` AC2 ×4; stories `LossRatioWithCurrency`, `LossRatioExactStrings`, `TimeSeriesMoneyWithCurrency`, `TimeSeriesMoneyExactStrings`         |
| AC3, numeric mode deprecated          | `chart-currency.test.mjs` AC3 ×2; stories `CurrencyInputLegacyNumericWarnsOnce`, `CurrencyInputDecimalModeDoesNotWarn`                                           |
| AC4, stories                          | `src/stories/acceptance/AIN-752.stories.tsx` (10 stories; the play functions assert tooltip text). Existing `Form Elements/CurrencyInput` stories are regression |
| Check, `tsc` fails without currency   | `src/stories/type-tests/chart-currency.type-test.tsx`, compiled by the `Check` test (and by `npm run typecheck:stories`)                                         |
| BA 1, number series                   | `chart-currency.test.mjs` BA1; story `TimeSeriesNumberSeries`                                                                                                    |
| BA 2, ratios                          | `chart-currency.test.mjs` BA2; story `LossRatioRatiosCarryNoCurrency` (regression guard: passes today)                                                           |
| BA 3, one warning, none in production | `CurrencyInputLegacyNumericWarnsOnce` expects 1 in a dev build and 0 in a production build                                                                       |
| BA 4, accessible text                 | the AC1/AC2 tests read the `<caption>`, panel description and chart tables, and the stories check the table text matches the tooltip                             |
| Design D1 (`chartMoney.ts`)           | `chart-currency.test.mjs` "Design" test                                                                                                                          |

## Pins (dispute on AIN-752 if one is wrong)

- Money text is `"<ISO code> <grouped exact string>"`, for example `EUR 1,250,000.50` or
  `JPY 9,007,199,254,740,993`, with no symbol. With no currency, it is the grouped amount plus the
  words `Currency not recorded`.
- `TimeSeriesChart` money points carry `valueDecimal`, and the chart has a text alternative (a table) with
  the same strings as the tooltip. A number series is labelled `Value`.
- `LossRatioTrajectoryPoint.exact` holds the exact strings. `LossRatioTrajectoryData.currency` is
  `string | null` and required. `LossRatioTooltipProps.currency` is required.
- The deprecation warning text contains `numeric mode`, `deprecated` and `valueDecimal`.
- Until the feature lands, `npm run typecheck:stories` fails with 5 errors, all in the type-test file.
