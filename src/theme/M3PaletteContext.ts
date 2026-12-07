// Astra has no M3 palette context, so map Astra's theme onto the M3 role names.
import { useMemo } from 'react';
import { useTheme } from '../context/AppContext';
import type { MaterialColors } from './colors';

export function useM3Colors(): MaterialColors {
  const { colors, accent } = useTheme();
  return useMemo<MaterialColors>(
    () => ({
      background: colors.background,
      onBackground: colors.text,
      onSurface: colors.text,
      onSurfaceVariant: colors.textMuted,
      primary: accent.color,
      onPrimary: colors.onPrimary,
      error: colors.error,
      onError: colors.onError,
      outline: colors.outline,
      outlineVariant: colors.borderStrong,
      surfaceContainer: colors.surfaceContainer,
      surfaceContainerHigh: colors.surfaceContainerHigh,
      surfaceContainerHighest: colors.elevated,
      surfaceContainerLow: colors.surfaceContainerLow,
    }),
    [colors, accent],
  );
}

// The native Host works without an explicit theme; return an empty object.
export function useM3HostTheme(): Record<string, unknown> {
  return {};
}
