import { extensionStorage } from '../storage/extensionStorage';

export const LOCAL_AUTHOR = 'local';

export const providerAuthor = (author?: string | null): string =>
  author?.trim() || LOCAL_AUTHOR;

export const providerScopeId = (
  author: string | undefined | null,
  providerValue: string,
): string =>
  `${encodeURIComponent(providerAuthor(author))}/${encodeURIComponent(providerValue)}`;

export const getScopedKvKey = (
  author: string | undefined | null,
  providerValue: string,
  key: string,
): string => `${providerScopeId(author, providerValue)}:${key}`;

export const getProviderKvPrefix = (
  author: string | undefined | null,
  providerValue: string,
): string => `${providerScopeId(author, providerValue)}:`;

export const migrateLegacyProviderKv = (): Promise<void> => {
  void extensionStorage;
  return Promise.resolve();
};