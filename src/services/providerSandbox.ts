import type { ProviderConfig } from '../types';
import { fetchProviderCatalog, type ProviderCatalog, type ProviderCatalogItem } from './providers';

export class ProviderSandbox {
  async fetchCatalog(provider: ProviderConfig): Promise<ProviderCatalog> {
    return fetchProviderCatalog(provider);
  }

  async searchAll(providers: ProviderConfig[], query: string): Promise<ProviderCatalogItem[]> {
    const enabled = providers.filter((provider) => provider.enabled);
    const results = await Promise.all(enabled.map((provider) => this.fetchCatalog(provider)));
    const all = results.flatMap((result) => result.items);
    if (!query.trim()) return all;
    const normalized = query.trim().toLowerCase();
    return all.filter((item) => {
      const haystack = [item.title, item.description, item.year].filter(Boolean).join(' ').toLowerCase();
      return haystack.includes(normalized);
    });
  }
}