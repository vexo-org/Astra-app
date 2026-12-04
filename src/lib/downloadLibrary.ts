import { Alert } from 'react-native';
import { File } from 'expo-file-system';
import type { DownloadRecord } from '../types';
import { navigationRef } from './navigation/navigationRef';

export interface DownloadedMediaGroup {
  id: string;
  title: string;
  posterUri?: string;
  background?: string;
  synopsis?: string;
  items: DownloadRecord[];
}

const normalizeTitle = (title: string): string =>
  title
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const getGroupId = (record: DownloadRecord): string =>
  `media:${normalizeTitle(record.title) || record.id}`;

export const groupCompletedDownloads = (
  records: DownloadRecord[],
): DownloadedMediaGroup[] => {
  const groups = new Map<string, DownloadedMediaGroup>();
  records
    .filter((record) => record.status === 'completed')
    .forEach((record) => {
      const groupId = getGroupId(record);
      const existing = groups.get(groupId);
      if (existing) {
        existing.items.push(record);
        return;
      }
      groups.set(groupId, {
        id: groupId,
        title: record.title,
        posterUri: record.posterUri,
        background: record.background,
        synopsis: record.synopsis,
        items: [record],
      });
    });
  return [...groups.values()].sort((a, b) => {
    const aDone = Math.max(...a.items.map((item) => item.updatedAt || 0));
    const bDone = Math.max(...b.items.map((item) => item.updatedAt || 0));
    return bDone - aDone;
  });
};

export const groupSubtitle = (group: DownloadedMediaGroup): string => {
  const count = group.items.length;
  return `${count} ${count === 1 ? 'Download' : 'Downloads'}`;
};

export const getDownloadSeasonTitle = (record: DownloadRecord): string =>
  record.seasonTitle || 'Downloaded';

export const sortDownloadedEpisodes = (
  records: DownloadRecord[],
): DownloadRecord[] =>
  [...records].sort((a, b) => {
    const aSeason = a.seasonTitle || '';
    const bSeason = b.seasonTitle || '';
    if (aSeason !== bSeason) return aSeason.localeCompare(bSeason);
    return (a.episodeName || a.title).localeCompare(b.episodeName || b.title);
  });

export const openDownloadRecord = async (record: DownloadRecord): Promise<void> => {
  if (record.mediaId) {
    (navigationRef.navigate as (...args: any[]) => void)('TabStack', {
      screen: 'HomeStack',
      params: { screen: 'Info', params: { id: record.mediaId } },
    });
    return;
  }
  if (!record.destinationUri) return;
  try {
    await File.preview(new File(record.destinationUri), {
      title: record.title || 'Downloaded media',
    });
  } catch (error) {
    Alert.alert(
      'Cannot open file',
      error instanceof Error ? error.message : 'No app can preview this file.',
    );
  }
};