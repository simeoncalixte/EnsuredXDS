# AIN-549 acceptance tests (Test Agent)

XDS labelled-field wrapper `Field` (src/components/Field.tsx, design comment 13387) for Select,
CurrencyInput and Textarea.

| Criterion                                                                                                             | Tests                                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| AC1 one exported wrapper for any XDS control                                                                          | `field.test.mjs` AC1 ×3; every story renders its control inside `Field`                                                              |
| AC2 accessible name = visible label; `aria-required`                                                                  | `field.test.mjs` AC2 ×4; stories `*Default`, `*Required`                                                                             |
| AC3 hint/error via `aria-describedby`; `aria-invalid` only while invalid                                              | `field.test.mjs` AC3 ×4 (incl. Textarea counter kept, explicit props win); stories `*WithHint`, `*Invalid`, `InvalidClearsWhenFixed` |
| AC4 invalid + changed states, tokens only, changed not colour-only                                                    | `field.test.mjs` AC4 ×2 + token check; stories `*Changed` ("Unsaved" text, not aria-hidden), `*Disabled`                             |
| AC5 label/hint/error/"Unsaved" ≥ 4.5:1 on every surface token, light and dark; label stays onSurfaceVariant (AIN-414) | `field.test.mjs` AC4+AC5, AC5                                                                                                        |
| AC6 stories × 3 controls at 1280/768/375 with play tests                                                              | `src/stories/acceptance/AIN-549.stories.tsx` (18 state stories + 6 fixed-width variants + 2 behaviour stories), run at 1280,768,375  |
| BA AC5 exact decimal string round-trips, currency untouched                                                           | `field.test.mjs` BA AC5; story `CurrencyDecimalRoundTrip`                                                                            |
| AC7 release / AC8 integration gate                                                                                    | process evidence (release ticket, PR), not tests                                                                                     |

Pins (from design 13387): component file `src/components/Field.tsx` exporting `Field`; exported
from `src/index.ts` and `src/components/index.ts`; CurrencyInput inside a Field renders
`role="group"` named by the label and its currency select keeps the name "<label> currency";
the changed state shows the text "Unsaved". In the changed state only the start of the control's
name is pinned to the label (the cue may be read after it), but it must not run into the label.

Run:

    node --test --test-concurrency=1 "tests/acceptance/AIN-549/*.test.mjs"
    npm run build-storybook -- -o /tmp/sb549 && \
      node scripts/run-stories.mjs --root /tmp/sb549 --title "Acceptance/AIN-549" --widths 1280,768,375
