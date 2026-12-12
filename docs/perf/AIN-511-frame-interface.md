# AIN-511 Step 0: baseline and frame interface

Baseline: `node scripts/film-scroll-baseline.mjs <storyId> <out.json>` after `npm run build-storybook`.
Chromium headless, CPU throttled 4x, 120 scripted scroll steps, iPhone 13 and iPad (gen 7) emulation.
It does **not** reproduce iOS momentum scrolling or the dynamic address bar (owner iPhone check, AIN-511 AC8).
`domMutationRecords` is a proxy for React work; a React render count is added in Track A/B.

Base: sprint/37-s02 d99ede2. Files: `AIN-511-baseline-*.json`.

## Agreed frame interface (ScrollFilm -> renderVisual / RiskGlobe)

ScrollFilm owns one scroll engine (`src/components/scrollFilm/engine.ts`, Track A). It publishes a
`FilmFrame` without React state: `{ index, progress, shotIndex, beatIndex, inlineTop }`.

- `engine.subscribe(fn)` calls `fn(frame)` once per animation frame, only when the frame changed.
- `engine.getFrame()` returns the latest frame (for `useSyncExternalStore` consumers that need a
  discrete value such as `shotIndex`; discrete changes re-render, continuous `progress` does not).
- RiskGlobe accepts `progressSource?: { subscribe, getFrame }` and writes `progress` straight to
  its renderer; the existing `progress` prop stays and takes precedence when given (backwards compatible).
- Geometry is read once per layout change (ResizeObserver/resize) and cached; the per-frame step reads
  only `scrollY`, then writes (`transform` for the stage, CSS variables for copy opacity).
