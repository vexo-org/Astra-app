import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as LegacyFS from 'expo-file-system/legacy';
import type { MediaItem, MediaKind, MediaSource } from '../types';
import { makeId, safeFileName } from '../utils';

const MEDIA_DIRECTORY_NAME = 'media';
const DOWNLOAD_DIRECTORY_NAME = 'downloads';

function getMediaDirectory() {
  const directory = new Directory(Paths.document, MEDIA_DIRECTORY_NAME);
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  return directory;
}

function getDownloadDirectory() {
  const directory = new Directory(Paths.document, DOWNLOAD_DIRECTORY_NAME);
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  return directory;
}

export function getMediaDirectoryUri() {
  return getMediaDirectory().uri;
}

export function getDownloadDirectoryUri() {
  return getDownloadDirectory().uri;
}

export async function pickVideoFile() {
  return DocumentPicker.getDocumentAsync({
    type: 'video/*',
    copyToCacheDirectory: true,
    multiple: false,
  });
}

const VIDEO_EXTENSION = /\.(mp4|mkv|mov|avi|webm|m4v|ts|flv|wmv|mpeg|mpg|3gp|mp3|m4a|aac|wav|flac|ogg)$/i;

function baseName(uri: string) {
  const clean = uri.split('?')[0];
  return decodeURIComponent(clean.slice(clean.lastIndexOf('/') + 1)) || 'video.mp4';
}

export async function pickLocalFolder(): Promise<{ uri: string; name: string } | undefined> {
  const result = await LegacyFS.StorageAccessFramework.requestDirectoryPermissionsAsync();
  if (!result.granted) return undefined;
  const uri = result.directoryUri;
  return { uri, name: baseName(uri) || 'Local content' };
}

export async function listLocalVideos(folderUri: string): Promise<string[]> {
  const entries = await LegacyFS.StorageAccessFramework.readDirectoryAsync(folderUri);
  return entries.filter((uri) => VIDEO_EXTENSION.test(uri.split('?')[0]));
}

export async function importLocalFolder(folderUri: string): Promise<MediaItem[]> {
  const uris = await listLocalVideos(folderUri);
  const directory = getMediaDirectory();
  const items: MediaItem[] = [];
  for (const uri of uris) {
    const fileName = baseName(uri);
    const extension = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.')) : '.mp4';
    const destination = new File(
      directory,
      `${makeId('media')}-${safeFileName(fileName.replace(/\.[^.]+$/, ''))}${extension}`,
    );
    if (!destination.exists) {
      await LegacyFS.copyAsync({ from: uri, to: destination.uri });
    }
    const now = Date.now();
    items.push({
      id: makeId('media'),
      title: fileName.replace(/\.[^.]+$/, '').replace(/[._-]+/g, ' ').trim() || 'Untitled video',
      kind: 'video',
      source: { type: 'local', uri: destination.uri, fileName },
      sizeBytes: destination.size || undefined,
      createdAt: now,
      updatedAt: now,
    });
  }
  return items;
}

export async function importLocalVideo(fileName: string, sourceUri: string): Promise<MediaItem> {
  const directory = getMediaDirectory();
  const extension = fileName.includes('.') ? fileName.slice(fileName.lastIndexOf('.')) : '.mp4';
  const destination = new File(directory, `${makeId('media')}-${safeFileName(fileName.replace(/\.[^.]+$/, ''))}${extension}`);
  const source = new File(sourceUri);

  if (!destination.exists) {
    await source.copy(destination);
  }

  const now = Date.now();
  return {
    id: makeId('media'),
    title: fileName.replace(/\.[^.]+$/, '').replace(/[._-]+/g, ' ').trim() || 'Untitled video',
    kind: 'video',
    source: { type: 'local', uri: destination.uri, fileName },
    sizeBytes: destination.size || undefined,
    createdAt: now,
    updatedAt: now,
  };
}

export function createUrlMedia(input: {
  title: string;
  url: string;
  kind?: MediaKind;
  description?: string;
  posterUri?: string;
  year?: number;
  genres?: string[];
  providerId?: string;
}): MediaItem {
  const now = Date.now();
  return {
    id: makeId('media'),
    title: input.title.trim() || 'Untitled stream',
    kind: input.kind ?? 'video',
    description: input.description?.trim() || undefined,
    source: { type: 'url', uri: input.url.trim() } satisfies MediaSource,
    posterUri: input.posterUri?.trim() || undefined,
    year: input.year,
    genres: input.genres,
    providerId: input.providerId?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };
}

export function deleteLocalMediaFile(media: MediaItem) {
  if (media.source.type !== 'local') return;
  try {
    const file = new File(media.source.uri);
    if (file.exists) file.delete();
  } catch (error) {
    console.warn('[ASTRA] Failed to delete local media file', error);
  }
}

export function createDownloadDestination(title: string) {
  const directory = getDownloadDirectory();
  return new File(directory, `${makeId('download')}-${safeFileName(title)}.mp4`);
}

export function downloadDestinationFromUri(uri: string) {
  return new File(uri);
}