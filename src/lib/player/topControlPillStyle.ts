export const TOP_CONTROL_PILL_SCALE = 0.8;

export const topControlPillStyle = (scale: number) => {
  const s = Math.max(0.6, scale * TOP_CONTROL_PILL_SCALE);
  return {
    width: 36 * s,
    height: 36 * s,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: 18 * s,
    backgroundColor: 'rgba(0,0,0,0.55)',
  };
};