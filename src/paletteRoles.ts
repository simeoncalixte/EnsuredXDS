// Pine Reserve: the authoritative XDS colour palette (docs/palette.md, AIN-676 owner decision 13190).
// This file is the single source for light/dark values. `palette.ts` derives the legacy theme roles
// and the CSS variables from it, so the runtime theme and `colors.css` cannot drift apart.

export type XdsRoleName =
  | 'bg'
  | 'surface1'
  | 'surface2'
  | 'surface3'
  | 'textPrimary'
  | 'textSecondary'
  | 'textDisabled'
  | 'border'
  | 'focus'
  | 'brand'
  | 'brandHover'
  | 'brandSubtle'
  | 'onFill'
  | 'danger'
  | 'dangerSubtle'
  | 'warning'
  | 'warningSubtle'
  | 'success'
  | 'successSubtle'
  | 'info'
  | 'infoSubtle'
  | 'moneyPositive'
  | 'moneyNegative'
  | 'scrim'
  | 'series1'
  | 'series2'
  | 'series3'
  | 'series4'
  | 'series5'
  | 'series6';

export type XdsRoleSet = Record<XdsRoleName, string>;

export const pineReserve: { light: XdsRoleSet; dark: XdsRoleSet } = {
  light: {
    bg: '#E1E4E3',
    surface1: '#FCFDFD',
    surface2: '#DCE0DF',
    surface3: '#BDC6C3',
    textPrimary: '#191D1C',
    textSecondary: '#3E4945',
    textDisabled: '#6F807A',
    border: '#556963',
    focus: '#055D38',
    brand: '#06653E',
    brandHover: '#04462B',
    brandSubtle: '#DBF5EA',
    onFill: '#FFFFFF',
    danger: '#670505',
    dangerSubtle: '#F9EBEC',
    warning: '#69571D',
    warningSubtle: '#F5EEDC',
    success: '#005D8C',
    successSubtle: '#E3F1F7',
    info: '#023CB8',
    infoSubtle: '#EAEEF9',
    moneyPositive: '#0A405C',
    moneyNegative: '#800E0F',
    scrim: '#0B0D12',
    series1: '#0D5933',
    series2: '#6E4F10',
    series3: '#1C42C2',
    series4: '#A72B18',
    series5: '#0D525A',
    series6: '#911591',
  },
  dark: {
    bg: '#0C0D0D',
    surface1: '#222826',
    surface2: '#323A37',
    surface3: '#424D49',
    textPrimary: '#EFF1F1',
    textSecondary: '#B3BFBB',
    textDisabled: '#6F807A',
    border: '#8DA29B',
    focus: '#0CEC90',
    brand: '#91F8CE',
    brandHover: '#0EE089',
    brandSubtle: '#1E4636',
    onFill: '#080E0C',
    danger: '#FA9C9C',
    dangerSubtle: '#682D2D',
    warning: '#DDC783',
    warningSubtle: '#493F1F',
    success: '#6BCEFF',
    successSubtle: '#244353',
    info: '#81A8FE',
    infoSubtle: '#2C3E67',
    moneyPositive: '#B4E1F7',
    moneyNegative: '#F8C2C2',
    scrim: '#0B0D12',
    series1: '#22C172',
    series2: '#EACA8B',
    series3: '#A1B3EE',
    series4: '#EEABA1',
    series5: '#21AEBD',
    series6: '#F1AEF1',
  },
};

/**
 * Today's role names resolved to their Pine Reserve role (docs/palette.md section 2).
 * Roles the mapping marks "removed" keep resolving, to the nearest readable role, so nothing breaks
 * before EnsuredUI migrates (AIN-679). Removal is a later major version.
 */
export const legacyRoleMap = {
  background: 'bg',
  surface: 'surface1',
  surfaceVariant: 'surface3',
  surfaceContainerLow: 'surface1',
  surfaceContainer: 'surface2',
  surfaceContainerHigh: 'surface2',
  surfaceContainerHighest: 'surface3',
  surfaceDeep: 'surface3',
  surfaceLow: 'surface1',
  surfacePanel: 'surface1',
  surfaceRaised: 'surface1',
  surfaceHigh: 'surface2',
  surfaceElevated: 'surface2', // deviation: keeps status/brand text at 4.5:1 on elevated panels
  primary: 'brand',
  primaryHover: 'brandHover',
  primarySoft: 'brand', // deviation: used as accent text, so it resolves to a text-capable role (docs/palette.md AIN-677 notes)
  primaryContainer: 'brandSubtle',
  onPrimary: 'onFill',
  onPrimaryContainer: 'textPrimary',
  secondary: 'info',
  secondaryContainer: 'infoSubtle',
  onSecondaryContainer: 'textPrimary',
  accent: 'brand',
  accentStrong: 'brandHover',
  success: 'success',
  info: 'info',
  warning: 'warning',
  danger: 'danger',
  dangerDeep: 'danger', // removed in the new set
  error: 'danger',
  errorContainer: 'dangerSubtle',
  onErrorContainer: 'textPrimary',
  errorSoft: 'danger', // used as text (SideNavBar Log out); a Subtle tint is unreadable
  dangerBright: 'danger',
  onSurface: 'textPrimary',
  onSurfaceVariant: 'textSecondary',
  onSurfaceStrong: 'textPrimary',
  onSurfaceMuted: 'textSecondary',
  outline: 'border',
  outlineVariant: 'border',
  border: 'border',
  scrim: 'scrim',
  tertiaryContainer: 'surface2', // removed in the new set
  textPrimary: 'textPrimary',
  textSecondary: 'textSecondary',
  textInverse: 'onFill',
  textAccent: 'brand', // removed in the new set
  navItemBackground: 'surface2',
} as const satisfies Record<string, XdsRoleName>;
