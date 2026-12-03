import type { AccentName, ThemeMode } from '../types';

export const accents: Record<
  AccentName,
  { label: string; color: string; soft: string; gradient: [string, string] }
> = {
  white: {
    label: 'White',
    color: '#FFFFFF',
    soft: 'rgba(255, 255, 255, 0.16)',
    gradient: ['#FFFFFF', '#9E9E9E'],
  },
  tomato: {
    label: 'Tomato',
    color: '#FF6347',
    soft: 'rgba(255, 99, 71, 0.16)',
    gradient: ['#FF6347', '#93000A'],
  },
  gray: {
    label: 'Gray',
    color: '#9E9E9E',
    soft: 'rgba(158, 158, 158, 0.16)',
    gradient: ['#9E9E9E', '#424242'],
  },
  blue: {
    label: 'Blue',
    color: '#2196F3',
    soft: 'rgba(33, 150, 243, 0.14)',
    gradient: ['#2196F3', '#0D47A1'],
  },
  lavender: {
    label: 'Lavender',
    color: '#B2A4D4',
    soft: 'rgba(178, 164, 212, 0.16)',
    gradient: ['#B2A4D4', '#4A3B6B'],
  },
};

export const darkColors = {
  background: '#000000',
  surface: '#000000',
  surfaceAlt: '#1A1A1A',
  elevated: '#1E1E1E',
  card: '#1A1A1A',
  text: '#F1DEDA',
  textMuted: '#D8C2BD',
  textFaint: '#A08C87',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)',
  danger: '#FFB4AB',
  success: '#9CD49F',
  warning: '#DEC48C',
  overlay: 'rgba(0,0,0,0.72)',
  input: '#1A1A1A',
  primary: '#FFB4A8',
  onPrimary: '#561F17',
  primaryContainer: '#73342A',
  onPrimaryContainer: '#FFDAD4',
  secondaryContainer: '#5D3F3A',
  onSecondaryContainer: '#FFDAD4',
  surfaceContainerLow: '#161616',
  surfaceContainer: '#1A1A1A',
  surfaceContainerHigh: '#1E1E1E',
  surfaceContainerHighest: '#272727',
  outline: '#A08C87',
  error: '#FFB4AB',
  onError: '#690005',
  errorContainer: '#93000A',
  onErrorContainer: '#FFDAD6',
};

export const lightColors = {
  background: '#F6F6FB',
  surface: '#FFFFFF',
  surfaceAlt: '#EEEEF6',
  elevated: '#FFFFFF',
  card: '#FFFFFF',
  text: '#141420',
  textMuted: '#5E5E75',
  textFaint: '#9292A6',
  border: 'rgba(20,20,32,0.10)',
  borderStrong: 'rgba(20,20,32,0.18)',
  danger: '#BA1A1A',
  success: '#006E1B',
  warning: '#7A5900',
  overlay: 'rgba(0,0,0,0.54)',
  input: '#EEEEF6',
  primary: '#73342A',
  onPrimary: '#FFFFFF',
  primaryContainer: '#FFDAD4',
  onPrimaryContainer: '#3A0905',
  secondaryContainer: '#FFDAD4',
  onSecondaryContainer: '#2C1511',
  surfaceContainerLow: '#F2F2F8',
  surfaceContainer: '#EEEEF6',
  surfaceContainerHigh: '#E8E8F0',
  surfaceContainerHighest: '#E2E2EA',
  outline: '#53433F',
  error: '#BA1A1A',
  onError: '#FFFFFF',
  errorContainer: '#FFDAD6',
  onErrorContainer: '#410002',
};

export type ThemeColors = typeof darkColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const M3_SHAPES = {
  none: 0,
  extraSmall: 4,
  small: 8,
  medium: 12,
  large: 16,
  largeIncreased: 20,
  extraLarge: 28,
  extraLargeIncreased: 32,
  extraExtraLarge: 48,
  full: 9999,
} as const;

const brand = (fontSize: number, lineHeight: number, emphasized = false) => ({
  fontFamily: emphasized ? 'Inter_500Medium' : 'Inter_400Regular',
  fontSize,
  lineHeight,
  letterSpacing: 0,
  fontWeight: emphasized ? ('500' as const) : ('400' as const),
});

const plain = (
  fontSize: number,
  lineHeight: number,
  letterSpacing: number,
  fontWeight: '400' | '500' | '700' = '400',
) => ({
  fontFamily:
    fontWeight === '700'
      ? 'Inter_700Bold'
      : fontWeight === '500'
        ? 'Inter_500Medium'
        : 'Inter_400Regular',
  fontSize,
  lineHeight,
  letterSpacing,
  fontWeight,
});

export const M3_TYPE = {
  displayLarge: brand(57, 64),
  displayMedium: brand(45, 52),
  displaySmall: brand(36, 44),
  headlineLarge: brand(32, 40),
  headlineMedium: brand(28, 36),
  headlineSmall: brand(24, 32),
  titleLarge: brand(22, 28),
  titleMedium: plain(16, 24, 0.2, '500'),
  titleSmall: plain(14, 20, 0.1, '500'),
  bodyLarge: plain(16, 24, 0.5),
  bodyMedium: plain(14, 20, 0.2),
  bodySmall: plain(12, 16, 0.4),
  labelLarge: plain(14, 20, 0.1, '500'),
  labelMedium: plain(12, 16, 0.5, '500'),
  labelSmall: plain(11, 16, 0.5, '500'),
  displayLargeEmphasized: brand(57, 64, true),
  displayMediumEmphasized: brand(45, 52, true),
  displaySmallEmphasized: brand(36, 44, true),
  headlineLargeEmphasized: brand(32, 40, true),
  headlineMediumEmphasized: brand(28, 36, true),
  headlineSmallEmphasized: brand(24, 32, true),
  titleLargeEmphasized: brand(22, 28, true),
  titleMediumEmphasized: plain(16, 24, 0.15, '700'),
  titleSmallEmphasized: plain(14, 20, 0.1, '700'),
  bodyLargeEmphasized: plain(16, 24, 0.15, '500'),
  bodyMediumEmphasized: plain(14, 20, 0.25, '500'),
  bodySmallEmphasized: plain(12, 16, 0.4, '500'),
  labelLargeEmphasized: plain(14, 20, 0.1, '700'),
  labelMediumEmphasized: plain(12, 16, 0.5, '700'),
  labelSmallEmphasized: plain(11, 16, 0.5, '700'),
} as const;

export type M3TypeRole = keyof typeof M3_TYPE;

export const themeModes: { key: ThemeMode; label: string }[] = [
  { key: 'dark', label: 'Dark' },
  { key: 'light', label: 'Light' },
  { key: 'system', label: 'System' },
];