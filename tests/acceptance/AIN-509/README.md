# AIN-509 acceptance tests (Test Agent)

XDS Checkbox contrast and checked state. The rendered tests load the real
`src/components/Checkbox.tsx` (Vite SSR + styled-components) in headless Chromium with the XDS
theme variables and compare computed colours with the palette tokens (±1 per channel). The
contrast table is computed (WCAG 2 relative luminance) from the tokens the component resolves to.

| Criterion                                                                    | Tests (`checkbox.test.mjs`)                                                                          |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Unchecked border ≥ 3:1 vs `surface` and `surfaceContainer`, both themes      | `contrast [dark/light] unchecked border (outline) vs surface/surfaceContainer`; rendered `unchecked` |
| Checked uses `info` (not danger/error/primary) with a ✓; ✓ ≥ 3:1 on the fill | `contrast [...] checked fill`, `✓ glyph`; rendered `[dark/light] checked`                            |
| Focus ring unchanged (2 px, 2 px offset)                                     | `[dark/light] focus ring unchanged`                                                                  |
| Stories for unchecked, checked, disabled and focused, both themes            | `stories [dark/light] ... unchecked, checked and disabled`; `... focuses the box ... ring`           |
| Publish via XDS release; EnsuredUI bumps pin                                 | process evidence (AIN-643 / AIN-678), not a test                                                     |
| Before/After captures; Design Review match                                   | process evidence (AIN-569 AC8), not a test                                                           |

The checked+invalid, hover, box-size, disabled-token and coarse-target rules are tested on
`tests/AIN-569` (the Design Review findings on this build).

Run:

    PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs \
      node --test --test-concurrency=1 "tests/acceptance/AIN-509/*.test.mjs"
