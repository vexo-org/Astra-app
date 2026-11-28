import type { MediaSource, SkipInterval } from '../../types';

export const WATCHED_FRACTION = 0.85;

export interface PlayerEpisodeItem {
  id: string;
  title: string;
  description?: string;
  thumbnailUri?: string;
  episodeNumber?: number;
  seasonNumber?: number;
  durationSeconds?: number;
  link?: string;
  source?: MediaSource;
  skip?: SkipInterval[];
}

export const isWatched = (position = 0, duration = 0): boolean =>
  Number.isFinite(position) &&
  Number.isFinite(duration) &&
  duration > 0 &&
  position / duration > WATCHED_FRACTION;

export function getNextEpisode<T extends { id: string; title: string }>(
  episodes: T[] | undefined,
  currentId: string | undefined,
): T | undefined {
  if (!episodes || episodes.length === 0 || !currentId) {
    return undefined;
  }
  const index = episodes.findIndex((ep) => ep.id === currentId);
  if (index < 0 || index >= episodes.length - 1) return undefined;
  return episodes[index + 1];
}

export function getPreviousEpisode<T extends { id: string; title: string }>(
  episodes: T[] | undefined,
  currentId: string | undefined,
): T | undefined {
  if (!episodes || episodes.length === 0 || !currentId) {
    return undefined;
  }
  const index = episodes.findIndex((ep) => ep.id === currentId);
  if (index <= 0) return undefined;
  return episodes[index - 1];
}