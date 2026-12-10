# Palette audit (AIN-675, step 1 of AIN-674)

**Status:** sections 1–3 are generated from source by `node scripts/palette-audit.mjs` (after `npm run build`). Section 4 is the rendered scan (`scripts/palette-scan.mjs`, results in `docs/palette-scan/`). No token values changed.

**Scope:** every `pages-*` and `app-*` (app shell) story in the EnsuredUI Storybook index, light and dark: 328 stories, 656 renders across 82 story files, from EnsuredUI `main` 23d2619 (pinned in `docs/palette-scan/PINNED_SHA`) with `@ensured/xds` 0.9.0-rc.1. This replaces the earlier 13-page scope, which did not match the owner decision on AIN-674 (all pages plus the shell). 6 renders (3 stories, both themes) errored because nothing renders in the story without a backend or play function: `app-authentication-signin--live-sign-in`, `app-full-application--sign-in-interaction`, `pages-insurer-dashboard-sections-dynamic-form-section--inline-inactive`. They are listed as ERROR in `results.md`, not counted as passes.

**Caveat on section 2:** the pair matrix is derived from fg/bg declarations that co-occur in one source file, not from the rendered DOM. It over-approximates, so FAIL means "possible and below target", not "renders". Section 4 is the authority.

## 1. Role table

| Role                    | Light   | Dark    | Documented purpose                   | Same value as (light)                                                      | Same value as (dark)                                                     | XDS components | XDS stories | EnsuredUI files | EnsuredUI Pages files |
| ----------------------- | ------- | ------- | ------------------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------- | ----------- | --------------- | --------------------- |
| background              | #F3F1EA | #17191D | page canvas                          | surface, onPrimary, textInverse                                            | surface, onPrimary, textInverse                                          | 0              | 22          | 13              | 11                    |
| surface                 | #F3F1EA | #17191D | base surface                         | background, onPrimary, textInverse                                         | background, onPrimary, textInverse                                       | 17             | 4           | 54              | 48                    |
| surfaceVariant          | #D5D0C3 | #25282C | none documented                      | surfaceContainerHighest, surfaceDeep, surfaceElevated, primaryContainer    | surfaceContainerHighest, surfaceHigh, surfaceElevated                    | 0              | 0           | 0               | 0                     |
| surfaceContainerLow     | #EFEBE2 | #1D2024 | none documented                      | surfaceLow, surfacePanel                                                   | surfaceLow                                                               | 19             | 1           | 4               | 3                     |
| surfaceContainer        | #E8E4DA | #24272B | none documented                      | navItemBackground                                                          | surfaceContainerHigh, surfacePanel, surfaceRaised, navItemBackground     | 14             | 2           | 22              | 16                    |
| surfaceContainerHigh    | #DEDACF | #24272B | none documented                      | surfaceHigh                                                                | surfaceContainer, surfacePanel, surfaceRaised, navItemBackground         | 25             | 2           | 9               | 7                     |
| surfaceContainerHighest | #D5D0C3 | #25282C | none documented                      | surfaceVariant, surfaceDeep, surfaceElevated, primaryContainer             | surfaceVariant, surfaceHigh, surfaceElevated                             | 5              | 1           | 2               | 2                     |
| surfaceDeep             | #D5D0C3 | #101215 | none documented                      | surfaceVariant, surfaceContainerHighest, surfaceElevated, primaryContainer | scrim                                                                    | 2              | 1           | 32              | 26                    |
| surfaceLow              | #EFEBE2 | #1D2024 | none documented                      | surfaceContainerLow, surfacePanel                                          | surfaceContainerLow                                                      | 3              | 2           | 11              | 11                    |
| surfacePanel            | #EFEBE2 | #24272B | none documented                      | surfaceContainerLow, surfaceLow                                            | surfaceContainer, surfaceContainerHigh, surfaceRaised, navItemBackground | 4              | 1           | 26              | 26                    |
| surfaceRaised           | #FFFCF6 | #24272B | none documented                      | —                                                                          | surfaceContainer, surfaceContainerHigh, surfacePanel, navItemBackground  | 5              | 1           | 14              | 11                    |
| surfaceHigh             | #DEDACF | #25282C | none documented                      | surfaceContainerHigh                                                       | surfaceVariant, surfaceContainerHighest, surfaceElevated                 | 5              | 1           | 14              | 14                    |
| surfaceElevated         | #D5D0C3 | #25282C | none documented                      | surfaceVariant, surfaceContainerHighest, surfaceDeep, primaryContainer     | surfaceVariant, surfaceContainerHighest, surfaceHigh                     | 2              | 1           | 3               | 3                     |
| primary                 | #9C2918 | #FF563B | primary action fill / link           | primarySoft, accentStrong                                                  | accent                                                                   | 46             | 4           | 70              | 64                    |
| primaryHover            | #7C2114 | #FF9A83 | none documented                      | —                                                                          | accentStrong, danger, error, errorSoft, dangerBright                     | 1              | 0           | 2               | 1                     |
| primarySoft             | #9C2918 | #FFC0AE | none documented                      | primary, accentStrong                                                      | —                                                                        | 5              | 1           | 19              | 16                    |
| primaryContainer        | #D5D0C3 | #6E3027 | none documented                      | surfaceVariant, surfaceContainerHighest, surfaceDeep, surfaceElevated      | —                                                                        | 2              | 1           | 6               | 4                     |
| onPrimary               | #F3F1EA | #17191D | text on primary fill                 | background, surface, textInverse                                           | background, surface, textInverse                                         | 4              | 1           | 20              | 18                    |
| onPrimaryContainer      | #17191D | #FFDCD3 | none documented                      | onSecondaryContainer, onSurface, onSurfaceStrong, textPrimary              | —                                                                        | 3              | 1           | 2               | 0                     |
| secondary               | #365B67 | #97B8C3 | none documented                      | info                                                                       | success, info                                                            | 16             | 2           | 6               | 4                     |
| secondaryContainer      | #D6E7EC | #41454A | none documented                      | tertiaryContainer                                                          | tertiaryContainer                                                        | 1              | 1           | 2               | 1                     |
| onSecondaryContainer    | #17191D | #D6E7EC | none documented                      | onPrimaryContainer, onSurface, onSurfaceStrong, textPrimary                | —                                                                        | 1              | 1           | 0               | 0                     |
| accent                  | #FF563B | #FF563B | none documented                      | —                                                                          | primary                                                                  | 0              | 1           | 15              | 13                    |
| accentStrong            | #9C2918 | #FF9A83 | none documented                      | primary, primarySoft                                                       | primaryHover, danger, error, errorSoft, dangerBright                     | 0              | 1           | 5               | 5                     |
| success                 | #305B68 | #97B8C3 | none documented                      | —                                                                          | secondary, info                                                          | 8              | 3           | 20              | 20                    |
| info                    | #365B67 | #97B8C3 | none documented                      | secondary                                                                  | secondary, success                                                       | 10             | 3           | 1               | 1                     |
| warning                 | #574B39 | #D5D0C3 | none documented                      | textAccent                                                                 | onSurfaceVariant, onSurfaceMuted, textSecondary, textAccent              | 11             | 3           | 12              | 12                    |
| danger                  | #912A1D | #FF9A83 | none documented                      | error, errorSoft, dangerBright                                             | primaryHover, accentStrong, error, errorSoft, dangerBright               | 9              | 1           | 17              | 16                    |
| dangerDeep              | #752C21 | #752C21 | none documented                      | onErrorContainer                                                           | errorContainer                                                           | 0              | 0           | 0               | 0                     |
| error                   | #912A1D | #FF9A83 | none documented                      | danger, errorSoft, dangerBright                                            | primaryHover, accentStrong, danger, errorSoft, dangerBright              | 14             | 1           | 14              | 14                    |
| errorContainer          | #FFDCD3 | #752C21 | none documented                      | —                                                                          | dangerDeep                                                               | 4              | 1           | 4               | 4                     |
| onErrorContainer        | #752C21 | #FFE2D9 | none documented                      | dangerDeep                                                                 | —                                                                        | 4              | 1           | 0               | 0                     |
| errorSoft               | #912A1D | #FF9A83 | none documented                      | danger, error, dangerBright                                                | primaryHover, accentStrong, danger, error, dangerBright                  | 1              | 1           | 15              | 14                    |
| dangerBright            | #912A1D | #FF9A83 | none documented                      | danger, error, errorSoft                                                   | primaryHover, accentStrong, danger, error, errorSoft                     | 4              | 1           | 4               | 4                     |
| onSurface               | #17191D | #F3F1EA | default text on surface              | onPrimaryContainer, onSecondaryContainer, onSurfaceStrong, textPrimary     | onSurfaceStrong, textPrimary                                             | 27             | 3           | 19              | 17                    |
| onSurfaceVariant        | #41454A | #D5D0C3 | secondary text                       | onSurfaceMuted, textSecondary                                              | warning, onSurfaceMuted, textSecondary, textAccent                       | 47             | 3           | 48              | 42                    |
| onSurfaceStrong         | #17191D | #F3F1EA | none documented                      | onPrimaryContainer, onSecondaryContainer, onSurface, textPrimary           | onSurface, textPrimary                                                   | 7              | 1           | 26              | 24                    |
| onSurfaceMuted          | #41454A | #D5D0C3 | none documented                      | onSurfaceVariant, textSecondary                                            | warning, onSurfaceVariant, textSecondary, textAccent                     | 2              | 1           | 6               | 6                     |
| outline                 | #6A6E73 | #A7A297 | strong outline / input border        | —                                                                          | —                                                                        | 16             | 3           | 18              | 15                    |
| outlineVariant          | #87847D | #777B80 | subtle divider                       | border                                                                     | border                                                                   | 44             | 2           | 36              | 33                    |
| border                  | #87847D | #777B80 | default border                       | outlineVariant                                                             | outlineVariant                                                           | 1              | 1           | 35              | 32                    |
| scrim                   | #101215 | #101215 | none documented                      | —                                                                          | surfaceDeep                                                              | 6              | 1           | 15              | 11                    |
| tertiaryContainer       | #D6E7EC | #41454A | none documented                      | secondaryContainer                                                         | secondaryContainer                                                       | 2              | 1           | 0               | 0                     |
| textPrimary             | #17191D | #F3F1EA | alias of onSurface (legacy `--text`) | onPrimaryContainer, onSecondaryContainer, onSurface, onSurfaceStrong       | onSurface, onSurfaceStrong                                               | 0              | 0           | 20              | 19                    |
| textSecondary           | #41454A | #D5D0C3 | alias of onSurfaceVariant (legacy)   | onSurfaceVariant, onSurfaceMuted                                           | warning, onSurfaceVariant, onSurfaceMuted, textAccent                    | 0              | 0           | 22              | 22                    |
| textInverse             | #F3F1EA | #17191D | none documented                      | background, surface, onPrimary                                             | background, surface, onPrimary                                           | 0              | 0           | 0               | 0                     |
| textAccent              | #574B39 | #D5D0C3 | none documented                      | warning                                                                    | warning, onSurfaceVariant, onSurfaceMuted, textSecondary                 | 0              | 0           | 0               | 0                     |
| navItemBackground       | #E8E4DA | #24272B | none documented                      | surfaceContainer                                                           | surfaceContainer, surfaceContainerHigh, surfacePanel, surfaceRaised      | 0              | 0           | 0               | 0                     |

### Unused roles

surfaceVariant, dangerDeep, textInverse, textAccent, navItemBackground

### Duplicate-value groups

**light**

- `#17191d`: onPrimaryContainer, onSecondaryContainer, onSurface, onSurfaceStrong, textPrimary
- `#365b67`: secondary, info
- `#41454a`: onSurfaceVariant, onSurfaceMuted, textSecondary
- `#574b39`: warning, textAccent
- `#752c21`: dangerDeep, onErrorContainer
- `#87847d`: outlineVariant, border
- `#912a1d`: danger, error, errorSoft, dangerBright
- `#9c2918`: primary, primarySoft, accentStrong
- `#d5d0c3`: surfaceVariant, surfaceContainerHighest, surfaceDeep, surfaceElevated, primaryContainer
- `#d6e7ec`: secondaryContainer, tertiaryContainer
- `#dedacf`: surfaceContainerHigh, surfaceHigh
- `#e8e4da`: surfaceContainer, navItemBackground
- `#efebe2`: surfaceContainerLow, surfaceLow, surfacePanel
- `#f3f1ea`: background, surface, onPrimary, textInverse

**dark**

- `#101215`: surfaceDeep, scrim
- `#17191d`: background, surface, onPrimary, textInverse
- `#1d2024`: surfaceContainerLow, surfaceLow
- `#24272b`: surfaceContainer, surfaceContainerHigh, surfacePanel, surfaceRaised, navItemBackground
- `#25282c`: surfaceVariant, surfaceContainerHighest, surfaceHigh, surfaceElevated
- `#41454a`: secondaryContainer, tertiaryContainer
- `#752c21`: dangerDeep, errorContainer
- `#777b80`: outlineVariant, border
- `#97b8c3`: secondary, success, info
- `#d5d0c3`: warning, onSurfaceVariant, onSurfaceMuted, textSecondary, textAccent
- `#f3f1ea`: onSurface, onSurfaceStrong, textPrimary
- `#ff563b`: primary, accent
- `#ff9a83`: primaryHover, accentStrong, danger, error, errorSoft, dangerBright

## 2. Contrast matrix for pairs that occur

A pair occurs when one source file declares the foreground (or border) role and the background role. This over-approximates (a file may never nest them), so treat FAIL rows as "check", not proof. Targets (AIN-674): 7:1 body text, 4.5:1 secondary text, 3:1 border/focus, 1.25:1 adjacent surfaces.

| Kind   | Foreground role      | Background role         | Files | Light | Dark  | Target | Light result | Dark result |
| ------ | -------------------- | ----------------------- | ----- | ----- | ----- | ------ | ------------ | ----------- |
| border | accent               | background              | 2     | 2.80  | 5.57  | 3:1    | FAIL         | pass        |
| border | accent               | surface                 | 2     | 2.80  | 5.57  | 3:1    | FAIL         | pass        |
| border | accent               | surfaceContainer        | 1     | 2.49  | 4.75  | 3:1    | FAIL         | pass        |
| border | accent               | surfaceDeep             | 1     | 2.05  | 5.94  | 3:1    | FAIL         | pass        |
| border | accent               | surfaceElevated         | 1     | 2.05  | 4.69  | 3:1    | FAIL         | pass        |
| border | accent               | surfaceHigh             | 2     | 2.26  | 4.69  | 3:1    | FAIL         | pass        |
| border | accent               | surfacePanel            | 2     | 2.66  | 4.75  | 3:1    | FAIL         | pass        |
| border | accent               | surfaceRaised           | 2     | 3.09  | 4.75  | 3:1    | pass         | pass        |
| border | border               | background              | 3     | 3.30  | 4.13  | 3:1    | pass         | pass        |
| border | border               | surface                 | 1     | 3.30  | 4.13  | 3:1    | pass         | pass        |
| border | border               | surfaceContainer        | 3     | 2.94  | 3.52  | 3:1    | FAIL         | pass        |
| border | border               | surfaceContainerHigh    | 1     | 2.67  | 3.52  | 3:1    | FAIL         | pass        |
| border | border               | surfaceContainerLow     | 1     | 3.14  | 3.84  | 3:1    | pass         | pass        |
| border | border               | surfaceDeep             | 4     | 2.42  | 4.40  | 3:1    | FAIL         | pass        |
| border | border               | surfaceElevated         | 2     | 2.42  | 3.47  | 3:1    | FAIL         | pass        |
| border | border               | surfaceHigh             | 3     | 2.67  | 3.47  | 3:1    | FAIL         | pass        |
| border | border               | surfaceLow              | 1     | 3.14  | 3.84  | 3:1    | pass         | pass        |
| border | border               | surfacePanel            | 3     | 3.14  | 3.52  | 3:1    | pass         | pass        |
| border | border               | surfaceRaised           | 6     | 3.64  | 3.52  | 3:1    | pass         | pass        |
| border | dangerBright         | background              | 1     | 7.28  | 8.55  | 3:1    | pass         | pass        |
| border | dangerBright         | surface                 | 1     | 7.28  | 8.55  | 3:1    | pass         | pass        |
| border | dangerBright         | surfaceDeep             | 1     | 5.34  | 9.11  | 3:1    | pass         | pass        |
| border | dangerBright         | surfaceElevated         | 1     | 5.34  | 7.19  | 3:1    | pass         | pass        |
| border | dangerBright         | surfaceHigh             | 1     | 5.89  | 7.19  | 3:1    | pass         | pass        |
| border | dangerBright         | surfacePanel            | 1     | 6.91  | 7.29  | 3:1    | pass         | pass        |
| border | dangerBright         | surfaceRaised           | 1     | 8.03  | 7.29  | 3:1    | pass         | pass        |
| border | danger               | surfaceContainerHigh    | 1     | 5.89  | 7.29  | 3:1    | pass         | pass        |
| border | danger               | surfaceContainerHighest | 1     | 5.34  | 7.19  | 3:1    | pass         | pass        |
| border | errorSoft            | scrim                   | 1     | 2.28  | 9.11  | 3:1    | FAIL         | pass        |
| border | errorSoft            | surface                 | 1     | 7.28  | 8.55  | 3:1    | pass         | pass        |
| border | errorSoft            | surfaceContainer        | 1     | 6.48  | 7.29  | 3:1    | pass         | pass        |
| border | errorSoft            | surfaceHigh             | 1     | 5.89  | 7.19  | 3:1    | pass         | pass        |
| border | errorSoft            | surfacePanel            | 1     | 6.91  | 7.29  | 3:1    | pass         | pass        |
| border | errorSoft            | surfaceRaised           | 1     | 8.03  | 7.29  | 3:1    | pass         | pass        |
| border | error                | background              | 2     | 7.28  | 8.55  | 3:1    | pass         | pass        |
| border | error                | surface                 | 3     | 7.28  | 8.55  | 3:1    | pass         | pass        |
| border | error                | surfaceContainer        | 3     | 6.48  | 7.29  | 3:1    | pass         | pass        |
| border | error                | surfaceContainerHigh    | 2     | 5.89  | 7.29  | 3:1    | pass         | pass        |
| border | error                | surfaceContainerLow     | 2     | 6.91  | 7.94  | 3:1    | pass         | pass        |
| border | error                | surfaceDeep             | 1     | 5.34  | 9.11  | 3:1    | pass         | pass        |
| border | error                | surfaceLow              | 3     | 6.91  | 7.94  | 3:1    | pass         | pass        |
| border | error                | surfacePanel            | 2     | 6.91  | 7.29  | 3:1    | pass         | pass        |
| border | info                 | background              | 1     | 6.52  | 8.35  | 3:1    | pass         | pass        |
| border | info                 | surfacePanel            | 1     | 6.20  | 7.11  | 3:1    | pass         | pass        |
| border | onPrimaryContainer   | surfaceContainer        | 1     | 13.86 | 11.73 | 3:1    | pass         | pass        |
| border | onPrimaryContainer   | surfaceContainerLow     | 1     | 14.79 | 12.79 | 3:1    | pass         | pass        |
| border | onPrimaryContainer   | surfaceDeep             | 1     | 11.43 | 14.68 | 3:1    | pass         | pass        |
| border | onPrimaryContainer   | surfaceRaised           | 1     | 17.19 | 11.73 | 3:1    | pass         | pass        |
| border | onSurfaceVariant     | surfaceContainer        | 1     | 7.61  | 9.74  | 3:1    | pass         | pass        |
| border | onSurfaceVariant     | surfaceContainerHigh    | 1     | 6.91  | 9.74  | 3:1    | pass         | pass        |
| border | onSurfaceVariant     | surfaceContainerHighest | 1     | 6.27  | 9.62  | 3:1    | pass         | pass        |
| border | onSurface            | background              | 2     | 15.57 | 15.57 | 3:1    | pass         | pass        |
| border | onSurface            | scrim                   | 1     | 1.07  | 16.60 | 3:1    | FAIL         | pass        |
| border | onSurface            | surface                 | 1     | 15.57 | 15.57 | 3:1    | pass         | pass        |
| border | onSurface            | surfaceDeep             | 2     | 11.43 | 16.60 | 3:1    | pass         | pass        |
| border | onSurface            | surfaceElevated         | 1     | 11.43 | 13.10 | 3:1    | pass         | pass        |
| border | onSurface            | surfaceHigh             | 1     | 12.60 | 13.10 | 3:1    | pass         | pass        |
| border | onSurface            | surfaceLow              | 5     | 14.79 | 14.47 | 3:1    | pass         | pass        |
| border | onSurface            | surfacePanel            | 7     | 14.79 | 13.27 | 3:1    | pass         | pass        |
| border | onSurface            | surfaceRaised           | 1     | 17.19 | 13.27 | 3:1    | pass         | pass        |
| border | outlineVariant       | background              | 4     | 3.30  | 4.13  | 3:1    | pass         | pass        |
| border | outlineVariant       | scrim                   | 2     | 5.03  | 4.40  | 3:1    | pass         | pass        |
| border | outlineVariant       | surface                 | 22    | 3.30  | 4.13  | 3:1    | pass         | pass        |
| border | outlineVariant       | surfaceContainer        | 23    | 2.94  | 3.52  | 3:1    | FAIL         | pass        |
| border | outlineVariant       | surfaceContainerHigh    | 17    | 2.67  | 3.52  | 3:1    | FAIL         | pass        |
| border | outlineVariant       | surfaceContainerHighest | 6     | 2.42  | 3.47  | 3:1    | FAIL         | pass        |
| border | outlineVariant       | surfaceContainerLow     | 13    | 3.14  | 3.84  | 3:1    | pass         | pass        |
| border | outlineVariant       | surfaceDeep             | 1     | 2.42  | 4.40  | 3:1    | FAIL         | pass        |
| border | outlineVariant       | surfaceLow              | 3     | 3.14  | 3.84  | 3:1    | pass         | pass        |
| border | outlineVariant       | surfacePanel            | 4     | 3.14  | 3.52  | 3:1    | pass         | pass        |
| border | outlineVariant       | surfaceRaised           | 2     | 3.64  | 3.52  | 3:1    | pass         | pass        |
| border | outline              | surface                 | 5     | 4.54  | 6.92  | 3:1    | pass         | pass        |
| border | outline              | surfaceContainer        | 3     | 4.04  | 5.90  | 3:1    | pass         | pass        |
| border | outline              | surfaceContainerHigh    | 7     | 3.68  | 5.90  | 3:1    | pass         | pass        |
| border | outline              | surfaceContainerLow     | 3     | 4.32  | 6.43  | 3:1    | pass         | pass        |
| border | outline              | surfaceDeep             | 2     | 3.33  | 7.38  | 3:1    | pass         | pass        |
| border | outline              | surfaceHigh             | 1     | 3.68  | 5.82  | 3:1    | pass         | pass        |
| border | outline              | surfaceRaised           | 4     | 5.01  | 5.90  | 3:1    | pass         | pass        |
| border | primaryContainer     | surfaceContainer        | 1     | 1.21  | 1.51  | 3:1    | FAIL         | FAIL        |
| border | primaryContainer     | surfaceContainerLow     | 1     | 1.29  | 1.65  | 3:1    | FAIL         | FAIL        |
| border | primaryContainer     | surfaceDeep             | 1     | 1.00  | 1.89  | 3:1    | FAIL         | FAIL        |
| border | primaryContainer     | surfaceRaised           | 1     | 1.50  | 1.51  | 3:1    | FAIL         | FAIL        |
| border | primaryHover         | surfaceContainer        | 1     | 7.93  | 7.29  | 3:1    | pass         | pass        |
| border | primaryHover         | surfaceContainerHigh    | 1     | 7.21  | 7.29  | 3:1    | pass         | pass        |
| border | primaryHover         | surfaceDeep             | 1     | 6.54  | 9.11  | 3:1    | pass         | pass        |
| border | primaryHover         | surfaceRaised           | 1     | 9.84  | 7.29  | 3:1    | pass         | pass        |
| border | primarySoft          | background              | 4     | 6.77  | 11.23 | 3:1    | pass         | pass        |
| border | primarySoft          | surface                 | 1     | 6.77  | 11.23 | 3:1    | pass         | pass        |
| border | primarySoft          | surfaceDeep             | 3     | 4.97  | 11.97 | 3:1    | pass         | pass        |
| border | primarySoft          | surfaceElevated         | 2     | 4.97  | 9.45  | 3:1    | pass         | pass        |
| border | primarySoft          | surfaceHigh             | 5     | 5.48  | 9.45  | 3:1    | pass         | pass        |
| border | primarySoft          | surfaceLow              | 3     | 6.43  | 10.44 | 3:1    | pass         | pass        |
| border | primarySoft          | surfacePanel            | 5     | 6.43  | 9.57  | 3:1    | pass         | pass        |
| border | primarySoft          | surfaceRaised           | 6     | 7.47  | 9.57  | 3:1    | pass         | pass        |
| border | primary              | background              | 3     | 6.77  | 5.57  | 3:1    | pass         | pass        |
| border | primary              | scrim                   | 2     | 2.45  | 5.94  | 3:1    | FAIL         | pass        |
| border | primary              | surface                 | 6     | 6.77  | 5.57  | 3:1    | pass         | pass        |
| border | primary              | surfaceContainer        | 9     | 6.03  | 4.75  | 3:1    | pass         | pass        |
| border | primary              | surfaceContainerHigh    | 5     | 5.48  | 4.75  | 3:1    | pass         | pass        |
| border | primary              | surfaceContainerHighest | 2     | 4.97  | 4.69  | 3:1    | pass         | pass        |
| border | primary              | surfaceContainerLow     | 5     | 6.43  | 5.17  | 3:1    | pass         | pass        |
| border | primary              | surfaceDeep             | 7     | 4.97  | 5.94  | 3:1    | pass         | pass        |
| border | primary              | surfaceElevated         | 1     | 4.97  | 4.69  | 3:1    | pass         | pass        |
| border | primary              | surfaceHigh             | 2     | 5.48  | 4.69  | 3:1    | pass         | pass        |
| border | primary              | surfaceLow              | 7     | 6.43  | 5.17  | 3:1    | pass         | pass        |
| border | primary              | surfacePanel            | 7     | 6.43  | 4.75  | 3:1    | pass         | pass        |
| border | primary              | surfaceRaised           | 7     | 7.47  | 4.75  | 3:1    | pass         | pass        |
| border | secondary            | surface                 | 2     | 6.52  | 8.35  | 3:1    | pass         | pass        |
| border | secondary            | surfaceContainer        | 1     | 5.81  | 7.11  | 3:1    | pass         | pass        |
| border | secondary            | surfaceContainerHigh    | 2     | 5.28  | 7.11  | 3:1    | pass         | pass        |
| border | secondary            | surfaceContainerHighest | 1     | 4.79  | 7.02  | 3:1    | pass         | pass        |
| border | surfaceContainer     | surfaceContainerHigh    | 1     | 1.10  | 1.00  | 3:1    | FAIL         | FAIL        |
| border | surfaceElevated      | background              | 1     | 1.36  | 1.19  | 3:1    | FAIL         | FAIL        |
| border | surfaceElevated      | surfaceDeep             | 1     | 1.00  | 1.27  | 3:1    | FAIL         | FAIL        |
| border | surfaceElevated      | surfaceHigh             | 1     | 1.10  | 1.00  | 3:1    | FAIL         | FAIL        |
| border | surfaceElevated      | surfacePanel            | 1     | 1.29  | 1.01  | 3:1    | FAIL         | FAIL        |
| border | surfaceElevated      | surfaceRaised           | 1     | 1.50  | 1.01  | 3:1    | FAIL         | FAIL        |
| border | surfaceRaised        | background              | 1     | 1.10  | 1.17  | 3:1    | FAIL         | FAIL        |
| border | surfaceRaised        | surfaceDeep             | 1     | 1.50  | 1.25  | 3:1    | FAIL         | FAIL        |
| border | surfaceRaised        | surfaceElevated         | 1     | 1.50  | 1.01  | 3:1    | FAIL         | FAIL        |
| border | surfaceRaised        | surfaceHigh             | 1     | 1.36  | 1.01  | 3:1    | FAIL         | FAIL        |
| border | surfaceRaised        | surfacePanel            | 1     | 1.16  | 1.00  | 3:1    | FAIL         | FAIL        |
| border | warning              | background              | 1     | 7.52  | 11.43 | 3:1    | pass         | pass        |
| border | warning              | surfaceContainerLow     | 1     | 7.14  | 10.62 | 3:1    | pass         | pass        |
| border | warning              | surfacePanel            | 1     | 7.14  | 9.74  | 3:1    | pass         | pass        |
| text   | accent               | accentStrong            | 1     | 2.42  | 1.53  | 7:1    | FAIL         | FAIL        |
| text   | accent               | background              | 1     | 2.80  | 5.57  | 7:1    | FAIL         | FAIL        |
| text   | accent               | onSurface               | 1     | 5.57  | 2.80  | 7:1    | FAIL         | FAIL        |
| text   | accent               | outlineVariant          | 1     | 1.18  | 1.35  | 7:1    | FAIL         | FAIL        |
| text   | accent               | primary                 | 2     | 2.42  | 1.00  | 7:1    | FAIL         | FAIL        |
| text   | accent               | surface                 | 1     | 2.80  | 5.57  | 7:1    | FAIL         | FAIL        |
| text   | accent               | surfaceContainer        | 2     | 2.49  | 4.75  | 7:1    | FAIL         | FAIL        |
| text   | accent               | surfaceDeep             | 1     | 2.05  | 5.94  | 7:1    | FAIL         | FAIL        |
| text   | accent               | surfaceElevated         | 1     | 2.05  | 4.69  | 7:1    | FAIL         | FAIL        |
| text   | accent               | surfaceHigh             | 1     | 2.26  | 4.69  | 7:1    | FAIL         | FAIL        |
| text   | accent               | surfaceLow              | 1     | 2.66  | 5.17  | 7:1    | FAIL         | FAIL        |
| text   | accent               | surfacePanel            | 1     | 2.66  | 4.75  | 7:1    | FAIL         | FAIL        |
| text   | accent               | surfaceRaised           | 2     | 3.09  | 4.75  | 7:1    | FAIL         | FAIL        |
| text   | border               | accent                  | 1     | 1.18  | 1.35  | 7:1    | FAIL         | FAIL        |
| text   | border               | accentStrong            | 1     | 2.05  | 2.07  | 7:1    | FAIL         | FAIL        |
| text   | border               | background              | 1     | 3.30  | 4.13  | 7:1    | FAIL         | FAIL        |
| text   | border               | dangerBright            | 1     | 2.20  | 2.07  | 7:1    | FAIL         | FAIL        |
| text   | border               | onSurface               | 1     | 4.72  | 3.77  | 7:1    | FAIL         | FAIL        |
| text   | border               | primary                 | 1     | 2.05  | 1.35  | 7:1    | FAIL         | FAIL        |
| text   | border               | surface                 | 1     | 3.30  | 4.13  | 7:1    | FAIL         | FAIL        |
| text   | border               | surfaceDeep             | 1     | 2.42  | 4.40  | 7:1    | FAIL         | FAIL        |
| text   | border               | surfaceElevated         | 1     | 2.42  | 3.47  | 7:1    | FAIL         | FAIL        |
| text   | border               | surfaceHigh             | 1     | 2.67  | 3.47  | 7:1    | FAIL         | FAIL        |
| text   | border               | surfacePanel            | 1     | 3.14  | 3.52  | 7:1    | FAIL         | FAIL        |
| text   | border               | surfaceRaised           | 1     | 3.64  | 3.52  | 7:1    | FAIL         | FAIL        |
| text   | danger               | secondary               | 1     | 1.12  | 1.02  | 7:1    | FAIL         | FAIL        |
| text   | danger               | surfaceContainerHigh    | 1     | 5.89  | 7.29  | 7:1    | FAIL         | pass        |
| text   | danger               | surfaceContainerHighest | 1     | 5.34  | 7.19  | 7:1    | FAIL         | pass        |
| text   | errorContainer       | accent                  | 1     | 2.47  | 3.11  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | accentStrong            | 1     | 5.99  | 4.77  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | background              | 1     | 1.13  | 1.79  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | border                  | 1     | 2.92  | 2.30  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | dangerBright            | 1     | 6.44  | 4.77  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | onSurface               | 1     | 13.77 | 8.69  | 7:1    | pass         | pass        |
| text   | errorContainer       | primary                 | 1     | 5.99  | 3.11  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | surface                 | 1     | 1.13  | 1.79  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | surfaceDeep             | 1     | 1.20  | 1.91  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | surfaceElevated         | 1     | 1.20  | 1.51  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | surfaceHigh             | 1     | 1.09  | 1.51  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | surfacePanel            | 1     | 1.07  | 1.53  | 7:1    | FAIL         | FAIL        |
| text   | errorContainer       | surfaceRaised           | 1     | 1.25  | 1.53  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | accent                  | 1     | 2.60  | 1.53  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | accentStrong            | 1     | 1.07  | 1.00  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | background              | 2     | 7.28  | 8.55  | 7:1    | pass         | pass        |
| text   | errorSoft            | border                  | 1     | 2.20  | 2.07  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | dangerBright            | 1     | 1.00  | 1.00  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | error                   | 1     | 1.00  | 1.00  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | errorContainer          | 1     | 6.44  | 4.77  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | onSurface               | 1     | 2.14  | 1.82  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | primary                 | 2     | 1.07  | 1.53  | 7:1    | FAIL         | FAIL        |
| text   | errorSoft            | scrim                   | 1     | 2.28  | 9.11  | 7:1    | FAIL         | pass        |
| text   | errorSoft            | surface                 | 1     | 7.28  | 8.55  | 7:1    | pass         | pass        |
| text   | errorSoft            | surfaceContainer        | 1     | 6.48  | 7.29  | 7:1    | FAIL         | pass        |
| text   | errorSoft            | surfaceDeep             | 3     | 5.34  | 9.11  | 7:1    | FAIL         | pass        |
| text   | errorSoft            | surfaceElevated         | 1     | 5.34  | 7.19  | 7:1    | FAIL         | pass        |
| text   | errorSoft            | surfaceHigh             | 2     | 5.89  | 7.19  | 7:1    | FAIL         | pass        |
| text   | errorSoft            | surfaceLow              | 5     | 6.91  | 7.94  | 7:1    | FAIL         | pass        |
| text   | errorSoft            | surfacePanel            | 5     | 6.91  | 7.29  | 7:1    | FAIL         | pass        |
| text   | errorSoft            | surfaceRaised           | 3     | 8.03  | 7.29  | 7:1    | pass         | pass        |
| text   | error                | background              | 1     | 7.28  | 8.55  | 7:1    | pass         | pass        |
| text   | error                | primary                 | 1     | 1.07  | 1.53  | 7:1    | FAIL         | FAIL        |
| text   | error                | surface                 | 4     | 7.28  | 8.55  | 7:1    | pass         | pass        |
| text   | error                | surfaceContainer        | 3     | 6.48  | 7.29  | 7:1    | FAIL         | pass        |
| text   | error                | surfaceContainerHigh    | 4     | 5.89  | 7.29  | 7:1    | FAIL         | pass        |
| text   | error                | surfaceContainerHighest | 1     | 5.34  | 7.19  | 7:1    | FAIL         | pass        |
| text   | error                | surfaceContainerLow     | 4     | 6.91  | 7.94  | 7:1    | FAIL         | pass        |
| text   | info                 | background              | 1     | 6.52  | 8.35  | 7:1    | FAIL         | pass        |
| text   | info                 | surfacePanel            | 1     | 6.20  | 7.11  | 7:1    | FAIL         | pass        |
| text   | onErrorContainer     | errorContainer          | 1     | 7.68  | 8.01  | 7:1    | pass         | pass        |
| text   | onErrorContainer     | surface                 | 1     | 8.69  | 14.36 | 7:1    | pass         | pass        |
| text   | onPrimaryContainer   | primary                 | 1     | 2.30  | 2.47  | 7:1    | FAIL         | FAIL        |
| text   | onPrimaryContainer   | primaryContainer        | 3     | 11.43 | 7.77  | 7:1    | pass         | pass        |
| text   | onPrimaryContainer   | primaryHover            | 1     | 1.75  | 1.61  | 7:1    | FAIL         | FAIL        |
| text   | onPrimaryContainer   | primarySoft             | 1     | 2.30  | 1.23  | 7:1    | FAIL         | FAIL        |
| text   | onPrimaryContainer   | surface                 | 1     | 15.57 | 13.77 | 7:1    | pass         | pass        |
| text   | onPrimaryContainer   | surfaceContainer        | 2     | 13.86 | 11.73 | 7:1    | pass         | pass        |
| text   | onPrimaryContainer   | surfaceContainerHigh    | 1     | 12.60 | 11.73 | 7:1    | pass         | pass        |
| text   | onPrimaryContainer   | surfaceContainerLow     | 2     | 14.79 | 12.79 | 7:1    | pass         | pass        |
| text   | onPrimaryContainer   | surfaceDeep             | 2     | 11.43 | 14.68 | 7:1    | pass         | pass        |
| text   | onPrimaryContainer   | surfaceRaised           | 2     | 17.19 | 11.73 | 7:1    | pass         | pass        |
| text   | onPrimary            | accent                  | 2     | 2.80  | 5.57  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | accentStrong            | 1     | 6.77  | 8.55  | 7:1    | FAIL         | pass        |
| text   | onPrimary            | background              | 3     | 1.00  | 1.00  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | border                  | 1     | 3.30  | 4.13  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | dangerBright            | 1     | 7.28  | 8.55  | 7:1    | pass         | pass        |
| text   | onPrimary            | onSurface               | 1     | 15.57 | 15.57 | 7:1    | pass         | pass        |
| text   | onPrimary            | outlineVariant          | 1     | 3.30  | 4.13  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | primary                 | 8     | 6.77  | 5.57  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | primaryContainer        | 1     | 1.36  | 1.77  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | primaryHover            | 1     | 8.91  | 8.55  | 7:1    | pass         | pass        |
| text   | onPrimary            | primarySoft             | 1     | 6.77  | 11.23 | 7:1    | FAIL         | pass        |
| text   | onPrimary            | scrim                   | 1     | 16.60 | 1.07  | 7:1    | pass         | FAIL        |
| text   | onPrimary            | secondaryContainer      | 1     | 1.13  | 1.82  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surface                 | 3     | 1.00  | 1.00  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surfaceContainer        | 4     | 1.12  | 1.17  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surfaceContainerHigh    | 2     | 1.24  | 1.17  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surfaceDeep             | 5     | 1.36  | 1.07  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surfaceElevated         | 2     | 1.36  | 1.19  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surfaceHigh             | 3     | 1.24  | 1.19  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surfaceLow              | 1     | 1.05  | 1.08  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surfacePanel            | 4     | 1.05  | 1.17  | 7:1    | FAIL         | FAIL        |
| text   | onPrimary            | surfaceRaised           | 4     | 1.10  | 1.17  | 7:1    | FAIL         | FAIL        |
| text   | onSecondaryContainer | primary                 | 1     | 2.30  | 2.48  | 7:1    | FAIL         | FAIL        |
| text   | onSecondaryContainer | secondaryContainer      | 1     | 13.83 | 7.59  | 7:1    | pass         | pass        |
| text   | onSurfaceMuted       | accent                  | 1     | 3.06  | 2.05  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceMuted       | background              | 3     | 8.54  | 11.43 | 4.5:1  | pass         | pass        |
| text   | onSurfaceMuted       | primary                 | 2     | 1.26  | 2.05  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceMuted       | primarySoft             | 1     | 1.26  | 1.02  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceMuted       | surfaceDeep             | 1     | 6.27  | 12.18 | 4.5:1  | pass         | pass        |
| text   | onSurfaceMuted       | surfaceElevated         | 1     | 6.27  | 9.62  | 4.5:1  | pass         | pass        |
| text   | onSurfaceMuted       | surfaceHigh             | 2     | 6.91  | 9.62  | 4.5:1  | pass         | pass        |
| text   | onSurfaceMuted       | surfacePanel            | 3     | 8.12  | 9.74  | 4.5:1  | pass         | pass        |
| text   | onSurfaceMuted       | surfaceRaised           | 2     | 9.43  | 9.74  | 4.5:1  | pass         | pass        |
| text   | onSurfaceStrong      | accent                  | 2     | 5.57  | 2.80  | 7:1    | FAIL         | FAIL        |
| text   | onSurfaceStrong      | accentStrong            | 2     | 2.30  | 1.82  | 7:1    | FAIL         | FAIL        |
| text   | onSurfaceStrong      | background              | 4     | 15.57 | 15.57 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | error                   | 1     | 2.14  | 1.82  | 7:1    | FAIL         | FAIL        |
| text   | onSurfaceStrong      | onSurface               | 2     | 1.00  | 1.00  | 7:1    | FAIL         | FAIL        |
| text   | onSurfaceStrong      | outlineVariant          | 1     | 4.72  | 3.77  | 7:1    | FAIL         | FAIL        |
| text   | onSurfaceStrong      | primary                 | 8     | 2.30  | 2.80  | 7:1    | FAIL         | FAIL        |
| text   | onSurfaceStrong      | primarySoft             | 2     | 2.30  | 1.39  | 7:1    | FAIL         | FAIL        |
| text   | onSurfaceStrong      | scrim                   | 1     | 1.07  | 16.60 | 7:1    | FAIL         | pass        |
| text   | onSurfaceStrong      | secondary               | 1     | 2.39  | 1.87  | 7:1    | FAIL         | FAIL        |
| text   | onSurfaceStrong      | surfaceContainer        | 3     | 13.86 | 13.27 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | surfaceContainerHigh    | 2     | 12.60 | 13.27 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | surfaceContainerHighest | 1     | 11.43 | 13.10 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | surfaceDeep             | 4     | 11.43 | 16.60 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | surfaceElevated         | 1     | 11.43 | 13.10 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | surfaceHigh             | 3     | 12.60 | 13.10 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | surfaceLow              | 9     | 14.79 | 14.47 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | surfacePanel            | 11    | 14.79 | 13.27 | 7:1    | pass         | pass        |
| text   | onSurfaceStrong      | surfaceRaised           | 8     | 17.19 | 13.27 | 7:1    | pass         | pass        |
| text   | onSurfaceVariant     | accent                  | 2     | 3.06  | 2.05  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | accentStrong            | 2     | 1.26  | 1.34  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | background              | 4     | 8.54  | 11.43 | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | border                  | 1     | 2.59  | 2.77  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | dangerBright            | 1     | 1.17  | 1.34  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | error                   | 1     | 1.17  | 1.34  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | errorContainer          | 1     | 7.55  | 6.38  | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | errorSoft               | 1     | 1.17  | 1.34  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | info                    | 1     | 1.31  | 1.37  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | onSurface               | 4     | 1.82  | 1.36  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | outlineVariant          | 5     | 2.59  | 2.77  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | primary                 | 12    | 1.26  | 2.05  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | primaryContainer        | 3     | 6.27  | 6.45  | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | primaryHover            | 1     | 1.04  | 1.34  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | primarySoft             | 1     | 1.26  | 1.02  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | scrim                   | 2     | 1.94  | 12.18 | 4.5:1  | FAIL         | pass        |
| text   | onSurfaceVariant     | secondary               | 1     | 1.31  | 1.37  | 4.5:1  | FAIL         | FAIL        |
| text   | onSurfaceVariant     | surface                 | 16    | 8.54  | 11.43 | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceContainer        | 27    | 7.61  | 9.74  | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceContainerHigh    | 17    | 6.91  | 9.74  | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceContainerHighest | 4     | 6.27  | 9.62  | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceContainerLow     | 12    | 8.12  | 10.62 | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceDeep             | 6     | 6.27  | 12.18 | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceElevated         | 1     | 6.27  | 9.62  | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceHigh             | 2     | 6.91  | 9.62  | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceLow              | 10    | 8.12  | 10.62 | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfacePanel            | 10    | 8.12  | 9.74  | 4.5:1  | pass         | pass        |
| text   | onSurfaceVariant     | surfaceRaised           | 7     | 9.43  | 9.74  | 4.5:1  | pass         | pass        |
| text   | onSurface            | accent                  | 1     | 5.57  | 2.80  | 7:1    | FAIL         | FAIL        |
| text   | onSurface            | accentStrong            | 2     | 2.30  | 1.82  | 7:1    | FAIL         | FAIL        |
| text   | onSurface            | background              | 1     | 15.57 | 15.57 | 7:1    | pass         | pass        |
| text   | onSurface            | border                  | 1     | 4.72  | 3.77  | 7:1    | FAIL         | FAIL        |
| text   | onSurface            | dangerBright            | 1     | 2.14  | 1.82  | 7:1    | FAIL         | FAIL        |
| text   | onSurface            | errorContainer          | 1     | 13.77 | 8.69  | 7:1    | pass         | pass        |
| text   | onSurface            | outlineVariant          | 2     | 4.72  | 3.77  | 7:1    | FAIL         | FAIL        |
| text   | onSurface            | primary                 | 4     | 2.30  | 2.80  | 7:1    | FAIL         | FAIL        |
| text   | onSurface            | primarySoft             | 1     | 2.30  | 1.39  | 7:1    | FAIL         | FAIL        |
| text   | onSurface            | secondary               | 1     | 2.39  | 1.87  | 7:1    | FAIL         | FAIL        |
| text   | onSurface            | surface                 | 6     | 15.57 | 15.57 | 7:1    | pass         | pass        |
| text   | onSurface            | surfaceContainer        | 7     | 13.86 | 13.27 | 7:1    | pass         | pass        |
| text   | onSurface            | surfaceContainerHigh    | 8     | 12.60 | 13.27 | 7:1    | pass         | pass        |
| text   | onSurface            | surfaceContainerHighest | 3     | 11.43 | 13.10 | 7:1    | pass         | pass        |
| text   | onSurface            | surfaceContainerLow     | 6     | 14.79 | 14.47 | 7:1    | pass         | pass        |
| text   | onSurface            | surfaceDeep             | 1     | 11.43 | 16.60 | 7:1    | pass         | pass        |
| text   | onSurface            | surfaceElevated         | 1     | 11.43 | 13.10 | 7:1    | pass         | pass        |
| text   | onSurface            | surfaceHigh             | 1     | 12.60 | 13.10 | 7:1    | pass         | pass        |
| text   | onSurface            | surfacePanel            | 1     | 14.79 | 13.27 | 7:1    | pass         | pass        |
| text   | onSurface            | surfaceRaised           | 2     | 17.19 | 13.27 | 7:1    | pass         | pass        |
| text   | outlineVariant       | primary                 | 1     | 2.05  | 1.35  | 7:1    | FAIL         | FAIL        |
| text   | outlineVariant       | surfaceContainerLow     | 1     | 3.14  | 3.84  | 7:1    | FAIL         | FAIL        |
| text   | outline              | accent                  | 1     | 1.62  | 1.24  | 7:1    | FAIL         | FAIL        |
| text   | outline              | background              | 1     | 4.54  | 6.92  | 7:1    | FAIL         | FAIL        |
| text   | outline              | primary                 | 2     | 1.49  | 1.24  | 7:1    | FAIL         | FAIL        |
| text   | outline              | primarySoft             | 1     | 1.49  | 1.62  | 7:1    | FAIL         | FAIL        |
| text   | outline              | surfaceDeep             | 1     | 3.33  | 7.38  | 7:1    | FAIL         | pass        |
| text   | outline              | surfaceHigh             | 1     | 3.68  | 5.82  | 7:1    | FAIL         | FAIL        |
| text   | outline              | surfacePanel            | 1     | 4.32  | 5.90  | 7:1    | FAIL         | FAIL        |
| text   | outline              | surfaceRaised           | 1     | 5.01  | 5.90  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | accent                  | 1     | 2.05  | 3.14  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | accentStrong            | 1     | 4.97  | 4.82  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | background              | 2     | 1.36  | 1.77  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | errorContainer          | 1     | 1.20  | 1.01  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | onSurface               | 2     | 11.43 | 8.79  | 7:1    | pass         | pass        |
| text   | primaryContainer     | primary                 | 2     | 4.97  | 3.14  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | surfaceDeep             | 2     | 1.00  | 1.89  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | surfaceLow              | 4     | 1.29  | 1.65  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | surfacePanel            | 2     | 1.29  | 1.51  | 7:1    | FAIL         | FAIL        |
| text   | primaryContainer     | surfaceRaised           | 1     | 1.50  | 1.51  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | accent                  | 2     | 2.42  | 2.02  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | accentStrong            | 1     | 1.00  | 1.31  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | background              | 5     | 6.77  | 11.23 | 7:1    | FAIL         | pass        |
| text   | primarySoft          | border                  | 1     | 2.05  | 2.72  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | dangerBright            | 1     | 1.07  | 1.31  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | errorContainer          | 1     | 5.99  | 6.27  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | errorSoft               | 1     | 1.07  | 1.31  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | onSurface               | 2     | 2.30  | 1.39  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | primary                 | 6     | 1.00  | 2.02  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | primaryContainer        | 2     | 4.97  | 6.34  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | primaryHover            | 1     | 1.32  | 1.31  | 7:1    | FAIL         | FAIL        |
| text   | primarySoft          | surface                 | 1     | 6.77  | 11.23 | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfaceContainer        | 4     | 6.03  | 9.57  | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfaceContainerHigh    | 1     | 5.48  | 9.57  | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfaceContainerLow     | 1     | 6.43  | 10.44 | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfaceDeep             | 6     | 4.97  | 11.97 | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfaceElevated         | 2     | 4.97  | 9.45  | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfaceHigh             | 4     | 5.48  | 9.45  | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfaceLow              | 2     | 6.43  | 10.44 | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfacePanel            | 6     | 6.43  | 9.57  | 7:1    | FAIL         | pass        |
| text   | primarySoft          | surfaceRaised           | 8     | 7.47  | 9.57  | 7:1    | pass         | pass        |
| text   | primary              | accent                  | 1     | 2.42  | 1.00  | 7:1    | FAIL         | FAIL        |
| text   | primary              | accentStrong            | 1     | 1.00  | 1.53  | 7:1    | FAIL         | FAIL        |
| text   | primary              | background              | 1     | 6.77  | 5.57  | 7:1    | FAIL         | FAIL        |
| text   | primary              | errorContainer          | 1     | 5.99  | 3.11  | 7:1    | FAIL         | FAIL        |
| text   | primary              | onSurface               | 1     | 2.30  | 2.80  | 7:1    | FAIL         | FAIL        |
| text   | primary              | outlineVariant          | 5     | 2.05  | 1.35  | 7:1    | FAIL         | FAIL        |
| text   | primary              | primaryContainer        | 1     | 4.97  | 3.14  | 7:1    | FAIL         | FAIL        |
| text   | primary              | scrim                   | 1     | 2.45  | 5.94  | 7:1    | FAIL         | FAIL        |
| text   | primary              | secondaryContainer      | 1     | 6.01  | 3.06  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surface                 | 6     | 6.77  | 5.57  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surfaceContainer        | 11    | 6.03  | 4.75  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surfaceContainerHigh    | 4     | 5.48  | 4.75  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surfaceContainerHighest | 2     | 4.97  | 4.69  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surfaceContainerLow     | 3     | 6.43  | 5.17  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surfaceDeep             | 3     | 4.97  | 5.94  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surfaceLow              | 5     | 6.43  | 5.17  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surfacePanel            | 2     | 6.43  | 4.75  | 7:1    | FAIL         | FAIL        |
| text   | primary              | surfaceRaised           | 1     | 7.47  | 4.75  | 7:1    | pass         | FAIL        |
| text   | secondary            | surface                 | 1     | 6.52  | 8.35  | 7:1    | FAIL         | pass        |
| text   | secondary            | surfaceContainer        | 1     | 5.81  | 7.11  | 7:1    | FAIL         | pass        |
| text   | secondary            | surfaceContainerHighest | 2     | 4.79  | 7.02  | 7:1    | FAIL         | pass        |
| text   | secondary            | surfaceContainerLow     | 1     | 6.20  | 7.76  | 7:1    | FAIL         | pass        |
| text   | success              | surfaceContainer        | 2     | 5.86  | 7.11  | 7:1    | FAIL         | pass        |
| text   | warning              | surfaceContainerHigh    | 1     | 6.09  | 9.74  | 7:1    | FAIL         | pass        |
| text   | warning              | surfaceRaised           | 1     | 8.30  | 9.74  | 7:1    | pass         | pass        |

Pairs below target in at least one theme: **216** of 371.

### Adjacent surface steps

| Surface A               | Surface B               | Light         | Dark          | Target 1.25:1 |
| ----------------------- | ----------------------- | ------------- | ------------- | ------------- |
| background              | surface                 | 1.00 **FAIL** | 1.00 **FAIL** | 1.25:1        |
| surface                 | surfaceContainerLow     | 1.05 **FAIL** | 1.08 **FAIL** | 1.25:1        |
| surfaceContainerLow     | surfaceContainer        | 1.07 **FAIL** | 1.09 **FAIL** | 1.25:1        |
| surfaceContainer        | surfaceContainerHigh    | 1.10 **FAIL** | 1.00 **FAIL** | 1.25:1        |
| surfaceContainerHigh    | surfaceContainerHighest | 1.10 **FAIL** | 1.01 **FAIL** | 1.25:1        |
| surfaceContainerHighest | surfaceRaised           | 1.50          | 1.01 **FAIL** | 1.25:1        |
| surfaceRaised           | surfacePanel            | 1.16 **FAIL** | 1.00 **FAIL** | 1.25:1        |
| surfacePanel            | surfaceDeep             | 1.29          | 1.25          | 1.25:1        |

## 3. palette.ts vs DarkTheme.md

`DarkTheme.md` front matter still documents the former green/gold "Institutional Sovereign Gazette" palette; its own banner says the values are superseded by `palette.ts`. Roles that exist in both, dark theme:

| Role                    | DarkTheme.md | palette.ts dark | Agree  |
| ----------------------- | ------------ | --------------- | ------ |
| background              | #0F141B      | #17191D         | **no** |
| surface                 | #0F141B      | #17191D         | **no** |
| surfaceVariant          | #30353D      | #25282C         | **no** |
| surfaceContainerLow     | #171C23      | #1D2024         | **no** |
| surfaceContainer        | #1B2027      | #24272B         | **no** |
| surfaceContainerHigh    | #252A32      | #24272B         | **no** |
| surfaceContainerHighest | #30353D      | #25282C         | **no** |
| primary                 | #95D4B3      | #FF563B         | **no** |
| primaryContainer        | #2D6A4F      | #6E3027         | **no** |
| onPrimary               | #003824      | #17191D         | **no** |
| onPrimaryContainer      | #A8E7C5      | #FFDCD3         | **no** |
| secondary               | #E9C349      | #97B8C3         | **no** |
| secondaryContainer      | #AF8D11      | #41454A         | **no** |
| onSecondaryContainer    | #342800      | #D6E7EC         | **no** |
| error                   | #FFB4AB      | #FF9A83         | **no** |
| errorContainer          | #93000A      | #752C21         | **no** |
| onErrorContainer        | #FFDAD6      | #FFE2D9         | **no** |
| onSurface               | #DEE2EC      | #F3F1EA         | **no** |
| onSurfaceVariant        | #BFC9C1      | #D5D0C3         | **no** |
| outline                 | #8A938C      | #A7A297         | **no** |
| outlineVariant          | #404943      | #777B80         | **no** |
| tertiaryContainer       | #AE3032      | #41454A         | **no** |

22 of 22 shared roles disagree. 25 DarkTheme.md roles have no palette.ts counterpart (e.g. tertiary, inverse-*, *-fixed).
Components render `palette.ts` values only (resolved through `--xds-*`, with the dark theme as the CSS fallback in `colors.ts`). `DarkTheme.md` is not read at runtime.

## 4. Rendered scan (AC4)

Rerun with one command: `npm run palette:scan`. It clones EnsuredUI at the SHA in `docs/palette-scan/PINNED_SHA`, installs it, builds its Storybook, builds XDS (so hex values map back to `palette.ts` roles), and scans every `pages-*` and `app-*` story in the build's `index.json`. axe-core and Playwright resolve from the EnsuredUI install and `PLAYWRIGHT_MODULE`/`playwright`. Annotated screenshots: `node scripts/palette-annotate.mjs` (see its header).

Per-story, per-theme, per-width results: `docs/palette-scan/results.md` (and `results.json`). Theme is set through the `ensured-xds-theme` localStorage key and verified from `data-theme`. Motion is reduced. Adjacent-surface check: any box at least 24px wide and tall whose opaque background is between 1.001:1 and 1.25:1 against its effective parent background.

### Full-scan summary (82 story files)

30 of 82 story files have at least one axe failure in some story/theme; 52 have none; 67 have adjacent-surface hits (1.001–1.25:1). Roles come from `palette.ts` hex matching; "unmapped" means the colour is not a palette value (blended or opacity-derived), e.g. `#A7A297` disabled/muted text.

| Story file                                                    | Max failures | Themes     | Worst pair (fg [roles] on bg [roles])                                                                                                                                 |
| ------------------------------------------------------------- | ------------ | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| app-authentication-register                                   | 4            | light+dark | 3.33:1 #6a6e73 [outline] on #d5d0c3 [surfaceVariant/surfaceContainerHighest/surfaceDeep/surfaceElevated/primaryContainer] (light)                                     |
| pages-admin                                                   | 14           | light      | 1.29:1 #d5d0c3 [surfaceVariant/surfaceContainerHighest/surfaceDeep/surfaceElevated/primaryContainer] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light) |
| pages-insurer-dashboard-cloud-storage-config                  | 7            | light+dark | 1.5:1 #d5d0c3 [surfaceVariant/surfaceContainerHighest/surfaceDeep/surfaceElevated/primaryContainer] on #fffcf6 [surfaceRaised] (light)                                |
| pages-insurer-dashboard-line-of-business-templates            | 18           | light+dark | 2.17:1 #a7a297 [unmapped] on #f7ebe4 [unmapped] (light)                                                                                                               |
| pages-insurer-dashboard-manual-input                          | 2            | light      | 2.25:1 #a7a297 [unmapped] on #f3f1ea [background/surface/onPrimary/textInverse] (light)                                                                               |
| pages-insurer-dashboard-pipeline-ingestion                    | 8            | light+dark | 2.33:1 #ff563b [accent] on #e8dbd2 [unmapped] (light)                                                                                                                 |
| pages-insurer-dashboard-queue-config                          | 2            | dark+light | 3.52:1 #777b80 [outlineVariant/border] on #24272b [surfaceContainer/surfaceContainerHigh/surfacePanel/surfaceRaised/navItemBackground] (dark)                         |
| pages-insurer-dashboard-sections-base-page-template           | 38           | light      | 2.25:1 #a7a297 [unmapped] on #f3f1ea [background/surface/onPrimary/textInverse] (light)                                                                               |
| pages-insurer-dashboard-sections-deal-parameters              | 5            | light+dark | 1.57:1 #c5c2b8 [unmapped] on #f3f1ea [background/surface/onPrimary/textInverse] (light)                                                                               |
| pages-insurer-dashboard-sections-dynamic-form-section         | 4            | light      | 2.25:1 #a7a297 [unmapped] on #f3f1ea [background/surface/onPrimary/textInverse] (light)                                                                               |
| pages-insurer-dashboard-sections-financials                   | 4            | light      | 2.25:1 #a7a297 [unmapped] on #f3f1ea [background/surface/onPrimary/textInverse] (light)                                                                               |
| pages-insurer-dashboard-sections-generated-submission-section | 5            | light      | 2.25:1 #a7a297 [unmapped] on #f3f1ea [background/surface/onPrimary/textInverse] (light)                                                                               |
| pages-insurer-dashboard-sections-live-summary-aside           | 15           | light      | 2.13:1 #a7a297 [unmapped] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light)                                                                            |
| pages-insurer-dashboard-sections-subject-insurance            | 5            | light      | 2.13:1 #a7a297 [unmapped] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light)                                                                            |
| pages-insurer-dashboard-sections-subject-insurance-card       | 6            | light      | 2.13:1 #a7a297 [unmapped] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light)                                                                            |
| pages-insurer-dashboard-sections-subject-template-fields      | 1            | light      | 2.25:1 #a7a297 [unmapped] on #f3f1ea [background/surface/onPrimary/textInverse] (light)                                                                               |
| pages-insurer-dashboard-sections-submission                   | 4            | light      | 2.13:1 #a7a297 [unmapped] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light)                                                                            |
| pages-insurer-dashboard-sections-tranche-structure            | 18           | light      | 2.13:1 #a7a297 [unmapped] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light)                                                                            |
| pages-insurer-dashboard-sections-validation                   | 8            | light      | 2.13:1 #a7a297 [unmapped] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light)                                                                            |
| pages-insurer-dashboard-sftp-config                           | 20           | light+dark | 1.19:1 #dedacf [surfaceContainerHigh/surfaceHigh] on #f0ede4 [unmapped] (light)                                                                                       |
| pages-insurer-dashboard-submission-documents                  | 31           | light+dark | 2.29:1 #17191d [onPrimaryContainer/onSecondaryContainer/onSurface/onSurfaceStrong/textPrimary] on #9c2918 [primary/primarySoft/accentStrong] (light)                  |
| pages-insurer-dashboard-submission-workspace-edit             | 11           | light      | 2.25:1 #a7a297 [unmapped] on #f3f1ea [background/surface/onPrimary/textInverse] (light)                                                                               |
| pages-insurer-dashboard-webhook-config                        | 32           | light+dark | 1.19:1 #dedacf [surfaceContainerHigh/surfaceHigh] on #f0ede4 [unmapped] (light)                                                                                       |
| pages-marketplace                                             | 8            | light      | 1.29:1 #d5d0c3 [surfaceVariant/surfaceContainerHighest/surfaceDeep/surfaceElevated/primaryContainer] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light) |
| pages-marketplace-allocatecapitalpage                         | 8            | light      | 3.67:1 #6a6e73 [outline] on #dedacf [surfaceContainerHigh/surfaceHigh] (light)                                                                                        |
| pages-rabbitmqconfig                                          | 5            | light+dark | 1.5:1 #d5d0c3 [surfaceVariant/surfaceContainerHighest/surfaceDeep/surfaceElevated/primaryContainer] on #fffcf6 [surfaceRaised] (light)                                |
| pages-registration-businessconstitution                       | 3            | light+dark | 3.13:1 #87847d [outlineVariant/border] on #efebe2 [surfaceContainerLow/surfaceLow/surfacePanel] (light)                                                               |
| pages-registration-institutional-allocation-strategy          | 4            | light+dark | 2.52:1 #a2a19f [unmapped] on #fffcf6 [surfaceRaised] (light)                                                                                                          |
| pages-registration-preference                                 | 1            | dark       | 4.24:1 #ff563b [primary/accent] on #2e2f31 [unmapped] (dark)                                                                                                          |
| pages-underwriting-incoming-submissions                       | 1            | light+dark | 1.06:1 #d5d0c3 [surfaceVariant/surfaceContainerHighest/surfaceDeep/surfaceElevated/primaryContainer] on #d7c7bc [unmapped] (light)                                    |

### Annotated Before screenshots

`docs/palette-scan/annotated/`: one representative story per area, light and dark (documents page also at 768 and 375): Submission Documents, Admin, Marketplace, Underwriting, Registration, Commercial, Network, Signing, Claims, Insurer Dashboard. Pink boxes are axe failures (ratio, colours and roles), amber boxes are adjacent-surface hits. The Landing, Settings, Investors and Quotes pages had no failures and are covered by the table above.

### Findings

The findings below were written from the first 13-page pass; the full-scan table above supersedes their page counts.

1. **Submission Documents is the worst clash, in both themes and at every width.** 31 axe failures on the classified-documents story (21 on the empty story). Light: `#17191D` on `#9C2918`, 2.29:1. Dark: `#F3F1EA` on `#FF563B`, 2.79:1. Need 4.5:1.
   **Cause is in the page, not the palette:** `src/Pages/InsurerDashboard/SubmissionDocuments.tsx` lines 24–35 declare a local `colors` object that overrides `surfaceDeep`, `surfacePanel`, `surfaceLow` and `surfaceContainer` with `var(--xds-primary)`, and `onSurfaceVariant` and `onSurfaceStrong` with `var(--xds-text-primary)`. Every surface on the page is therefore the primary fill while text uses the on-surface ramp. It also swaps `primary` for `--xds-text-secondary`, so primary buttons are grey. The same file also shows the palette weakness the epic targets: `primary` is a saturated red that cannot carry body text in either theme.
2. **Admin and Marketplace (light):** 14 and 8 failures at 1.29:1, `#D5D0C3` (stone) text on `#EFEBE2`. The text colour `#D5D0C3` equals the light values of `surfaceVariant`, `surfaceContainerHighest`, `surfaceDeep`, `surfaceElevated` (section 1); which role the page uses was not traced.
3. **Incoming Submissions:** 1 failure per theme, 1.06:1 light (`#D5D0C3` on `#D7C7BC`) and 1.66:1 dark (`#6E3027` on `#2A1B1B`): Role pairs not traced; `#6E3027` is dark `primaryContainer`.
4. **Business Constitution:** 3 failures light (3.13:1, `#87847D`, the light `outlineVariant`/`border` value, as 11px text on `#EFEBE2`), 1 dark (3.83:1, `#777B80`).
5. **Adjacent surfaces:** 10 of 13 pages (none on Submission Documents, Submission Quotes or Claims) have boxes at 1.05–1.17:1 against their parent. The recurring steps are `surfaceContainerLow` on `surface` (light 1.05:1, dark 1.08:1), `surfaceDeep` on `surface` in dark (1.07:1) and `surfaceContainerHigh` on `surfaceContainer` (light 1.1:1). Three or more steps of the surface ramp are visually indistinguishable.
6. Landing Page, Insurer Dashboard, Parties, Settings, Investors and Claims have no axe failures in either theme. Their problems are the adjacent-surface hits only.
