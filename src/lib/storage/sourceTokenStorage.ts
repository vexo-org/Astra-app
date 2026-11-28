import { mainStorage } from './storageService';

const RAW_GITHUB_ORIGIN = 'https://raw.githubusercontent.com/';
const MAX_TOKEN_LENGTH = 255;

export const normalizeSourceToken = (token: string): string | undefined => {
  const trimmed = token.trim();
  if (!trimmed || trimmed.length > MAX_TOKEN_LENGTH || /\s/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
};

const TOKEN_PREFIX = 'provider_source_token:';

export const sourceTokenStorage = {
  get(author: string): string | undefined {
    return mainStorage.getString(`${TOKEN_PREFIX}${author}`);
  },

  set(author: string, token: string): void {
    const normalized = normalizeSourceToken(token);
    if (!normalized) {
      this.delete(author);
      return;
    }
    mainStorage.setString(`${TOKEN_PREFIX}${author}`, btoa(unescape(encodeURIComponent(normalized))));
  },

  delete(author: string): void {
    mainStorage.delete(`${TOKEN_PREFIX}${author}`);
  },

  has(author: string): boolean {
    return Boolean(this.get(author));
  },
};

export const isSourceAuthUrl = (author: string, url: string): boolean =>
  url.startsWith(RAW_GITHUB_ORIGIN) || url.startsWith(`https://${author}/`);

export const getSourceAuthHeaders = (
  author: string | undefined,
  url: string,
): Record<string, string> => {
  if (!author || !isSourceAuthUrl(author, url)) {
    return {};
  }
  const token = sourceTokenStorage.get(author);
  return token ? { Authorization: `token ${token}` } : {};
};