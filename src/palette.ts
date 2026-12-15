// Canonical palette: runtime themes, CSS generation and raw renderers share this file.
import { legacyRoleMap, pineReserve, type XdsRoleSet } from './paletteRoles.js';
export { pineReserve, legacyRoleMap } from './paletteRoles.js';
export type { XdsRoleName, XdsRoleSet } from './paletteRoles.js';
export type XdsThemeName = 'dark' | 'light';

/**
 * Legacy 48-role names. Every one still resolves, through `legacyRoleMap`, to a Pine Reserve role
 * (docs/palette.md). Prefer the new roles on `XdsRoleSet` / the `--xds-role-*` variables.
 * @deprecated Removal is a later major version (AIN-677).
 */
export type XdsThemeColors = {
  background: string;
  surface: string;
  surfaceVariant: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  surfaceDeep: string;
  surfaceLow: string;
  surfacePanel: string;
  surfaceRaised: string;
  surfaceHigh: string;
  surfaceElevated: string;
  primary: string;
  primaryHover: string;
  primarySoft: string;
  primaryContainer: string;
  onPrimary: string;
  onPrimaryContainer: string;
  secondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  accent: string;
  accentStrong: string;
  success: string;
  info: string;
  warning: string;
  danger: string;
  dangerDeep: string;
  error: string;
  errorContainer: string;
  onErrorContainer: string;
  errorSoft: string;
  dangerBright: string;
  onSurface: string;
  onSurfaceVariant: string;
  onSurfaceStrong: string;
  onSurfaceMuted: string;
  outline: string;
  outlineVariant: string;
  border: string;
  scrim: string;
  tertiaryContainer: string;
  textPrimary: string;
  textSecondary: string;
  textInverse: string;
  textAccent: string;
  navItemBackground: string;
};

export type XdsTheme = {
  name: XdsThemeName;
  colors: XdsThemeColors;
};

/** @deprecated Pre-Pine Reserve raw ramp, kept so existing imports resolve until EnsuredUI migrates (AIN-679). Use the semantic roles (`pineReserve`, `--xds-role-*`). */
export const palette = {
  obsidian: '#17191D',
  vermilion: '#FF563B',
  paper: '#F3F1EA',
  powderBlue: '#97B8C3',
  stone: '#D5D0C3',
  gunmetal: '#41454A',
  salmon: '#FF9A83',
  blueHaze: '#D6E7EC',
  pewter: '#A7A297',
  offWhite: '#FFFCF6',
} as const;
/** @deprecated Pre-Pine Reserve raw ramp, kept so existing imports resolve until EnsuredUI migrates (AIN-679). Use the semantic roles (`pineReserve`, `--xds-role-*`). */
export const brand = {
  '50': '#FFF0EB',
  '100': '#FFDCD3',
  '200': '#FFC0AE',
  '300': '#FF9A83',
  '400': '#FF795E',
  '500': '#FF563B',
  '600': '#CD3D25',
  '700': '#9C2918',
  '800': '#7C2114',
  '900': '#54251F',
} as const;
/** @deprecated Pre-Pine Reserve raw ramp, kept so existing imports resolve until EnsuredUI migrates (AIN-679). Use the semantic roles (`pineReserve`, `--xds-role-*`). */
export const neutral = {
  '0': '#F3F1EA',
  '50': '#EFEBE2',
  '100': '#E8E4DA',
  '200': '#DEDACF',
  '300': '#D5D0C3',
  '400': '#A7A297',
  '500': '#777B80',
  '600': '#41454A',
  '700': '#25282C',
  '800': '#24272B',
  '900': '#17191D',
} as const;
/** @deprecated Pre-Pine Reserve raw ramp, kept so existing imports resolve until EnsuredUI migrates (AIN-679). Use the semantic roles (`pineReserve`, `--xds-role-*`). */
export const dataViz = {
  blue: '#41454A',
  blueLight: '#D5D0C3',
  blueSky: '#F3F1EA',
  indigo: '#17191D',
  purple: '#9C2918',
  violet: '#FF9A83',
  green: '#3F6977',
  emerald: '#648B98',
  teal: '#7CA0AD',
  mint: '#97B8C3',
  red: '#C74632',
  orange: '#FF563B',
  amber: '#A7A297',
  cyan: '#97B8C3',
  cyanDeep: '#305B68',
} as const;
const resolveLegacy = (roles: XdsRoleSet): XdsThemeColors =>
  Object.fromEntries(
    Object.entries(legacyRoleMap).map(([legacy, role]) => [legacy, roles[role]]),
  ) as XdsThemeColors;
export const darkTheme: XdsTheme = { name: 'dark', colors: resolveLegacy(pineReserve.dark) };
export const lightTheme: XdsTheme = { name: 'light', colors: resolveLegacy(pineReserve.light) };
export const xdsThemes: Record<XdsThemeName, XdsTheme> = { dark: darkTheme, light: lightTheme };
const kebab = (name: string): string => name.replace(/[A-Z0-9]+/g, (m) => '-' + m.toLowerCase());
export const roleCssVariables = (name: XdsThemeName): Record<string, string> =>
  Object.fromEntries(
    Object.entries(pineReserve[name]).map(([role, value]) => [`--xds-role-${kebab(role)}`, value]),
  );
export const cssVariables = (theme: XdsTheme): Record<string, string> => {
  const color = theme.colors;

  return {
    ...roleCssVariables(theme.name),
    '--xds-background': color.background,
    '--xds-surface': color.surface,
    '--xds-surface-variant': color.surfaceVariant,
    '--xds-surface-container-low': color.surfaceContainerLow,
    '--xds-surface-container': color.surfaceContainer,
    '--xds-surface-container-high': color.surfaceContainerHigh,
    '--xds-surface-container-highest': color.surfaceContainerHighest,
    '--xds-surface-deep': color.surfaceDeep,
    '--xds-surface-low': color.surfaceLow,
    '--xds-surface-panel': color.surfacePanel,
    '--xds-surface-raised': color.surfaceRaised,
    '--xds-surface-high': color.surfaceHigh,
    '--xds-surface-elevated': color.surfaceElevated,
    '--xds-primary': color.primary,
    '--xds-primary-hover': color.primaryHover,
    '--xds-primary-soft': color.primarySoft,
    '--xds-primary-container': color.primaryContainer,
    '--xds-on-primary': color.onPrimary,
    '--xds-on-primary-container': color.onPrimaryContainer,
    '--xds-secondary': color.secondary,
    '--xds-secondary-container': color.secondaryContainer,
    '--xds-on-secondary-container': color.onSecondaryContainer,
    '--xds-accent': color.accent,
    '--xds-accent-strong': color.accentStrong,
    '--xds-success': color.success,
    '--xds-info': color.info,
    '--xds-warning': color.warning,
    '--xds-danger': color.danger,
    '--xds-danger-deep': color.dangerDeep,
    '--xds-error': color.error,
    '--xds-error-container': color.errorContainer,
    '--xds-on-error-container': color.onErrorContainer,
    '--xds-error-soft': color.errorSoft,
    '--xds-danger-bright': color.dangerBright,
    '--xds-on-surface': color.onSurface,
    '--xds-on-surface-variant': color.onSurfaceVariant,
    '--xds-on-surface-strong': color.onSurfaceStrong,
    '--xds-on-surface-muted': color.onSurfaceMuted,
    '--xds-outline': color.outline,
    '--xds-outline-variant': color.outlineVariant,
    '--xds-border': color.border,
    '--xds-scrim': color.scrim,
    '--xds-tertiary-container': color.tertiaryContainer,
    '--xds-text-primary': color.textPrimary,
    '--xds-text-secondary': color.textSecondary,
    '--xds-text-inverse': color.textInverse,
    '--xds-text-accent': color.textAccent,
    '--background': color.background,
    '--bg': color.background,
    '--surface': color.surface,
    '--surface-variant': color.surfaceVariant,
    '--surface-container-lowest': color.background,
    '--surface-container-low': color.surfaceContainerLow,
    '--surface-container': color.surfaceContainer,
    '--surface-container-high': color.surfaceContainerHigh,
    '--surface-container-highest': color.surfaceContainerHighest,
    '--primary': color.primary,
    '--primary-fixed-dim': color.primarySoft,
    '--primary-container': color.primaryContainer,
    '--on-primary': color.onPrimary,
    '--on-primary-container': color.onPrimaryContainer,
    '--secondary': color.secondary,
    '--secondary-container': color.secondaryContainer,
    '--on-secondary-container': color.onSecondaryContainer,
    '--error': color.error,
    '--error-container': color.errorContainer,
    '--on-error-container': color.onErrorContainer,
    '--on-surface': color.onSurface,
    '--on-surface-variant': color.onSurfaceVariant,
    '--outline': color.outline,
    '--outline-variant': color.outlineVariant,
    '--tertiary': color.accent,
    '--tertiary-container': color.tertiaryContainer,
    '--text': color.textPrimary,
    '--text-primary': color.textPrimary,
    '--text-secondary': color.textSecondary,
    '--text-variant': color.textSecondary,
    '--color-success': color.success,
    '--color-info': color.info,
    '--color-warning': color.warning,
    '--color-danger': color.danger,
    '--nav-item-bg': color.navItemBackground,
  };
};
