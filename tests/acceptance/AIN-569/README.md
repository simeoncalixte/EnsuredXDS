# AIN-569 acceptance tests (Test Agent)

Design Review build-match findings (DR 12396 on AIN-509) for the XDS Checkbox. The tests render the
real `src/components/Checkbox.tsx` (Vite SSR + styled-components) in headless Chromium with the XDS
theme variables, and read computed styles after a real-pointer hover, keyboard focus and
coarse-pointer emulation (`hasTouch` + `isMobile`, asserted with `matchMedia('(pointer: coarse)')`).
Colours are compared with the palette tokens to ±1 per channel and ±0.01 alpha.

| Criterion                                                      | Tests (`checkbox.test.mjs`)                                                                                       |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| AC1 checked + `aria-invalid` keeps info fill and ✓; story+play | `AC1 [dark]`, `AC1 [light]` (fill = info, ✓ in surface, border = error, ≠ unchecked+invalid); story/play check    |
| AC2 box stays 18 px; 24/44 px target on the label row          | `AC2 [fine pointer, 1280/768]`; unlabelled 24×24 target (DR 12396 fix 2); `AC2+AC6` coarse 375, coarse 1280       |
| AC3 hover: onSurfaceVariant border + 4 px onSurface 10 % halo  | `AC3 [dark]`, `AC3 [light]` (real `page.hover`, rest state has no halo); Hover story exists                       |
| AC4 focus offset 2 px                                          | `AC4 [dark]`, `AC4 [light]` (Tab focus: 2 px solid primary, 2 px offset; also on an errored box)                  |
| AC5 disabled uses outlineVariant 70 %, not opacity             | `AC5 [dark]`, `AC5 [light]` (box opacity 1, border/fill = outlineVariant @ 0.7, label 0.6); source has no opacity |
| AC6 coarse query also matches `max-width: 480px`               | `AC2+AC6 [fine pointer, 375]` (fine pointer at 375 gets the 44 px row); source media query                        |
| AC7 checks + plays at 1280/768/375 + coarse 375                | process evidence: lint, format:check, typecheck:stories, npm test, build-storybook, `run-stories` (see Jira)      |
| AC8 Before/After on AIN-509 + Design Review re-match           | process evidence (XDS), not a test                                                                                |

Pin: an unlabelled Checkbox (consumers: DataTable row selection) gets the same hit area as a
labelled one — at least 24 × 24 px, 44 × 44 px on coarse pointers or ≤ 480 px — while the box
itself stays 18 × 18 px (DR 12396 Must fix 2: "Wrap an unlabelled box in a 24 × 24 (44 coarse)
wrapper").

Run:

    PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs \
      node --test --test-concurrency=1 "tests/acceptance/AIN-569/*.test.mjs"
