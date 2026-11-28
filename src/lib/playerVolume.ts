/**
 * Volume is modelled like Vega: the device (system) volume stays capped at
 * 100%, and any extra gain above that is applied only to the local player.
 *
 * getPlayerVolumeLevels(1.5, 2) -> { level: 1.5, system: 1, boost: 1.5 }
 * getPlayerVolumeLevels(0.4, 2) -> { level: 0.4, system: 0.4, boost: 1 }
 */
export const getPlayerVolumeLevels = (value: number, maximum: number) => {
  const level =
    Math.round(
      Math.max(0, Math.min(maximum, Number.isFinite(value) ? value : 0)) * 100,
    ) / 100;
  return { level, system: Math.min(1, level), boost: Math.max(1, level) };
};