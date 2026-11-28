import type { ProviderConfig } from '../types';

export interface ProviderSource {
  id: string;
  title: string;
  url: string;
  type?: 'hls' | 'http' | 'dash';
  qualities?: string[];
}

export interface ProviderCatalogItem {
  id: string;
  title: string;
  description?: string;
  year?: number;
  poster?: string;
  backdrop?: string;
  kind: 'movie' | 'series' | 'video';
  sources: ProviderSource[];
}

export interface ProviderCatalog {
  provider: string;
  items: ProviderCatalogItem[];
}

export async function fetchProviderCatalog(provider: ProviderConfig): Promise<ProviderCatalog> {
  const response = await fetch(provider.baseUrl, {
    headers: {
      'User-Agent': 'ASTRA/1.0',
      Accept: 'application/json',
    },
  });
  if (!response.ok) {
    throw new Error(`Provider ${provider.name} returned ${response.status}`);
  }
  const data = await response.json();
  const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
  return { provider: provider.id, items };
}