import type { Catalog, Post } from './providers/types';
import { deduplicatePosts } from './providers/deduplicatePosts';
import { providerManager } from './services/ProviderManager';
import { throwIfProviderAborted } from './sandbox/abort';

export interface HomePageData {
  title: string;
  filter: string;
  Posts: Post[];
  error?: string;
  isLoading?: boolean;
}

interface HomeLoadOptions {
  catalogs?: Catalog[];
  previousData?: HomePageData[];
  onCategory?: (data: HomePageData[]) => void;
  maxConcurrency?: number;
}

/**
 * Loads all catalog rows for the active provider with bounded concurrency (default 2),
 * publishing each category as soon as it resolves.
 */
export const getHomePageData = async (
  activeProviderValue: string,
  signal: AbortSignal,
  options: HomeLoadOptions = {},
): Promise<HomePageData[]> => {
  throwIfProviderAborted(signal);
  const catalogs =
    options.catalogs ??
    (await providerManager.getCatalog({
      providerValue: activeProviderValue,
      signal,
    }));
  throwIfProviderAborted(signal);

  const rows: HomePageData[] = catalogs.map((item) => {
    const previous = options.previousData?.find(
      (row) => row.filter === item.filter,
    );
    return {
      title: item.title,
      filter: item.filter,
      Posts: previous?.Posts ? deduplicatePosts(previous.Posts) : [],
      isLoading: !previous || previous.isLoading === true,
    };
  });

  let cursor = 0;
  let successes = 0;
  const publish = () => {
    throwIfProviderAborted(signal);
    options.onCategory?.([...rows]);
  };
  publish();

  const worker = async () => {
    while (cursor < catalogs.length) {
      throwIfProviderAborted(signal);
      const index = cursor++;
      const catalog = catalogs[index];
      // Vega parity (useHomePageData retry count < 2): transient network
      // errors are retried before the row is marked failed, so a brief blip
      // does not surface as a permanent "Network Error".
      let posts: Post[] | null = null;
      let lastError: unknown = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          posts = await providerManager.getPosts({
            filter: catalog.filter,
            page: 1,
            providerValue: activeProviderValue,
            signal,
          });
          lastError = null;
          break;
        } catch (error) {
          throwIfProviderAborted(signal);
          lastError = error;
          if (attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
            throwIfProviderAborted(signal);
          }
        }
      }
      throwIfProviderAborted(signal);
      if (posts) {
        const deduped = deduplicatePosts(posts);
        if (deduped.length > 0) successes++;
        rows[index] = {
          title: catalog.title,
          filter: catalog.filter,
          Posts: deduped,
        };
      } else {
        rows[index] = {
          title: catalog.title,
          filter: catalog.filter,
          Posts: rows[index].Posts,
          error:
            lastError instanceof Error
              ? lastError.message
              : 'Failed to load category',
        };
      }
      publish();
    }
  };

  const concurrency = Math.min(options.maxConcurrency ?? 2, catalogs.length);
  if (concurrency > 0) {
    await Promise.all(Array.from({ length: concurrency }, worker));
  }
  throwIfProviderAborted(signal);
  if (successes === 0 && catalogs.length > 0) {
    throw new Error('Failed to load any content categories');
  }
  return rows;
};