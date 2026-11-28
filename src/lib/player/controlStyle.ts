export const PLAYER_CONTROL_COLOR = 'rgba(255,255,255,0.6)';
export const PLAYER_CONTROL_ACTIVE_COLOR = '#FFFFFF';

export interface PlayerControlAppearance {
  scale: number;
  seekbarScale: number;
  labels: 'hidden' | 'short' | 'full';
  backgroundOpacity: number;
  titleBackground: boolean;
}

export const defaultPlayerControlAppearance = (): PlayerControlAppearance => ({
  scale: 1,
  seekbarScale: 1,
  labels: 'short',
  backgroundOpacity: 0.6,
  titleBackground: true,
});

export const normalizePlayerControlAppearance = (
  appearance?: Partial<PlayerControlAppearance> | null,
): PlayerControlAppearance => {
  const defaults = defaultPlayerControlAppearance();
  if (!appearance) return defaults;
  return {
    scale:
      typeof appearance.scale === 'number' && Number.isFinite(appearance.scale)
        ? Math.max(0.6, Math.min(2, appearance.scale))
        : defaults.scale,
    seekbarScale:
      typeof appearance.seekbarScale === 'number' &&
      Number.isFinite(appearance.seekbarScale)
        ? Math.max(0.6, Math.min(2, appearance.seekbarScale))
        : defaults.seekbarScale,
    labels:
      appearance.labels === 'hidden' ||
      appearance.labels === 'short' ||
      appearance.labels === 'full'
        ? appearance.labels
        : defaults.labels,
    backgroundOpacity:
      typeof appearance.backgroundOpacity === 'number' &&
      Number.isFinite(appearance.backgroundOpacity)
        ? Math.max(0, Math.min(1, appearance.backgroundOpacity))
        : defaults.backgroundOpacity,
    titleBackground:
      typeof appearance.titleBackground === 'boolean'
        ? appearance.titleBackground
        : defaults.titleBackground,
  };
};