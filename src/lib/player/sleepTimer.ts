export type SleepTimerOption = 'off' | number | 'episode';
export const MAX_SLEEP_MINUTES = 120;

export const SLEEP_TIMER_OPTIONS: SleepTimerOption[] = [
  'off',
  5,
  15,
  30,
  45,
  60,
  90,
  120,
  'episode',
];

export interface SleepTimerState {
  option: SleepTimerOption;
  deadline: number | null;
}

export const SLEEP_TIMER_OFF: SleepTimerState = { option: 'off', deadline: null };

export function startSleepTimer(
  option: SleepTimerOption,
  now: number = Date.now(),
): SleepTimerState {
  if (typeof option === 'number') {
    if (!Number.isFinite(option) || option <= 0) return SLEEP_TIMER_OFF;
    const minutes = Math.min(option, MAX_SLEEP_MINUTES);
    return { option: minutes, deadline: now + minutes * 60_000 };
  }
  return { option, deadline: null };
}

export function adjustSleepTimer(
  state: SleepTimerState,
  deltaMinutes: number,
  now: number = Date.now(),
): SleepTimerState {
  if (!Number.isFinite(deltaMinutes)) return state;
  const remaining = Math.max(0, (state.deadline ?? now) - now);
  const duration = Math.min(
    MAX_SLEEP_MINUTES * 60_000,
    remaining + deltaMinutes * 60_000,
  );
  if (duration <= 0) return SLEEP_TIMER_OFF;
  return {
    option: Math.ceil(duration / 60_000),
    deadline: now + duration,
  };
}

export function isSleepDeadlineReached(
  state: SleepTimerState,
  now: number = Date.now(),
): boolean {
  return state.deadline !== null && now >= state.deadline;
}

export function shouldStopAtEpisodeEnd(state: SleepTimerState): boolean {
  return state.option === 'episode';
}

export function getSleepMinutesLeft(
  state: SleepTimerState,
  now: number = Date.now(),
): number | null {
  if (state.deadline === null) return null;
  return Math.max(0, Math.ceil((state.deadline - now) / 60_000));
}

export function getSleepOptionLabel(option: SleepTimerOption): string {
  if (option === 'off') return 'Off';
  if (option === 'episode') return 'End of episode';
  return `${option} minutes`;
}

export function formatSleepRemaining(minutesLeft: number | null): string {
  if (minutesLeft === null) return '';
  return minutesLeft <= 1 ? 'Less than 1 min left' : `${minutesLeft} min left`;
}