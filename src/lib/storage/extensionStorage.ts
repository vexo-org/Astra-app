import { mainStorage } from './storageService';

/**
 * A configured provider source. `author` is the source key and is used to
 * scope installed providers, cached modules, and manifest caches.
 */
export interface ProviderSource {
  author: string;
  url: string;
  manifestUrl?: string;
  isDefault?: boolean;
}

export interface ProviderExtension {
  value: string;
  display_name: string;
  source: { author: string; url: string };
  version: string;
  icon: string;
  type: 'global' | 'english' | 'india' | 'italy' | 'anime' | 'drama';
  disabled: boolean;
  path?: string;
  installed?: boolean;
  installedAt?: number;
  lastUpdated?: number;
  hasSettings?: boolean;
}

export interface ProviderModule {
  value: string;
  sourceAuthor?: string;
  version: string;
  modules: {
    posts: string;
    meta: string;
    stream: string;
    catalog: string;
    episodes?: string;
    settings?: string;
  };
  cachedAt: number;
}

export enum ExtensionKeys {
  INSTALLED_PROVIDERS = 'installed_providers',
  AVAILABLE_PROVIDERS = 'available_providers',
  PROVIDER_SOURCES = 'provider_sources',
  PROVIDER_MODULES = 'provider_modules',
  MANIFEST_CACHE = 'manifest_cache',
  LAST_MANIFEST_FETCH = 'last_manifest_fetch',
}

export class ProviderResult {
  manifest: ProviderExtension[];
  providers: ProviderExtension[];

  constructor(manifest: ProviderExtension[], providers: ProviderExtension[]) {
    this.manifest = manifest;
    this.providers = providers;
  }
}

const GITHUB_RAW_PREFIX = 'https://raw.githubusercontent.com/';
const GITHUB_REF_PREFIX = 'https://github.com/';
const CODEBERG_RAW_PREFIX = 'https://codeberg.org/';
const GITLAB_RAW_PREFIX = 'https://gitlab.com/';
const BITBUCKET_RAW_PREFIX = 'https://bitbucket.org/';

// Prefer the original source URL (raw.githubusercontent.com etc.) like Vega.
// jsDelivr was previously forced here, which caused "Network Error" on networks
// where the raw host works fine; keep the direct source URL instead.
export const toReachableSourceUrl = (url: string): string => url;

export const getManifestUrl = (sourceUrl: string): string =>
  `${toReachableSourceUrl(sourceUrl)}/manifest.json`;

export const isValidProviderPath = (path: string): boolean => {
  if (!path || path.includes('..')) return false;
  const normalized = path.startsWith('/') ? path.slice(1) : path;
  return (
    normalized.length > 0 &&
    !normalized.split('/').some(segment => segment === '..' || segment === '.')
  );
};

export const getProviderFilesUrl = (
  sourceUrl: string,
  providerValue: string,
  path?: string,
): string => {
  const reachableRoot = toReachableSourceUrl(sourceUrl).replace(/\/+$/, '');
  if (path) return `${reachableRoot}/${path.replace(/^\/+|\/+$/g, '')}`;

  return `${reachableRoot}/dist/${providerValue}`;
};

/**
 * Turns user input into a ProviderSource.
 *
 * Accepts:
 *   - GitHub repo URL (https://github.com/author/vega-providers)
 *   - raw GitHub URL (https://raw.githubusercontent.com/author/vega-providers/refs/heads/main)
 *   - Codeberg URL (https://codeberg.org/author/vega-providers)
 *   - GitLab URL (https://gitlab.com/author/vega-providers)
 *   - Bitbucket URL (https://bitbucket.org/author/vega-providers)
 *   - Short author name (e.g. " bolster19")
 *   - Host-qualified author (e.g. " bolster19@cb", " bolster19@gl", " bolster19@bb")
 *   - Custom manifest URL (any http/https URL)
 */
export const createProviderSource = (
  input: string,
  token?: string,
  existingSources: ProviderSource[] = [],
): ProviderSource | null => {
  const trimmed = input.trim();
  if (!trimmed) return null;

  let isPrivate = false;
  let rawInput = trimmed;
  if (token && token.trim() && !isSourceAuthUrl('', rawInput)) {
    isPrivate = true;
  }

  // 1. Codeberg URL (https://codeberg.org/author/vega-providers)
  if (rawInput.startsWith(CODEBERG_RAW_PREFIX)) {
    const relative = rawInput.slice(CODEBERG_RAW_PREFIX.length);
    const segments = relative.split('/').filter(Boolean);
    const author = segments[0] ?? '';
    const repo = segments[1] ?? 'vega-providers';
    if (!author || author === 'api' || author === 'explore') return null;
    return {
      author: `${author}@cb`,
      url: `https://codeberg.org/${author}/${repo}`,
      manifestUrl: isPrivate ? rawInput : undefined,
    };
  }

  // 2. GitLab URL (https://gitlab.com/author/vega-providers)
  if (rawInput.startsWith(GITLAB_RAW_PREFIX)) {
    const relative = rawInput.slice(GITLAB_RAW_PREFIX.length);
    const segments = relative.split('/').filter(Boolean);
    const author = segments[0] ?? '';
    const repo = segments[1] ?? 'vega-providers';
    if (!author || author === 'api' || author === 'explore' || author === '-') return null;
    return {
      author: `${author}@gl`,
      url: `https://gitlab.com/${author}/${repo}`,
      manifestUrl: isPrivate ? rawInput : undefined,
    };
  }

  // 3. Bitbucket URL (https://bitbucket.org/author/vega-providers)
  if (rawInput.startsWith(BITBUCKET_RAW_PREFIX)) {
    const relative = rawInput.slice(BITBUCKET_RAW_PREFIX.length);
    const segments = relative.split('/').filter(Boolean);
    const author = segments[0] ?? '';
    const repo = segments[1] ?? 'vega-providers';
    if (!author) return null;
    return {
      author: `${author}@bb`,
      url: `https://bitbucket.org/${author}/${repo}`,
      manifestUrl: isPrivate ? rawInput : undefined,
    };
  }

  // 4. Raw GitHub URL
  if (rawInput.startsWith(GITHUB_RAW_PREFIX)) {
    const relative = rawInput.slice(GITHUB_RAW_PREFIX.length);
    const segments = relative.split('/').filter(Boolean);
    const author = segments[0] ?? '';
    const repo = segments[1] ?? 'vega-providers';
    if (!author) return null;
    return {
      author,
      url: `https://raw.githubusercontent.com/${author}/${repo}/refs/heads/main`,
      manifestUrl: isPrivate ? rawInput : undefined,
    };
  }

  // 5. GitHub URL (https://github.com/author/vega-providers)
  if (rawInput.startsWith(GITHUB_REF_PREFIX)) {
    const relative = rawInput.slice(GITHUB_REF_PREFIX.length);
    const segments = relative.split('/').filter(Boolean);
    const author = segments[0] ?? '';
    const repo = segments[1] ?? 'vega-providers';
    if (!author) return null;
    return {
      author,
      url: `https://raw.githubusercontent.com/${author}/${repo}/refs/heads/main`,
      manifestUrl: isPrivate ? rawInput : undefined,
    };
  }

  // 6. Host-qualified author (author@gl, author@cb, author@bb)
  if (rawInput.includes('@') && !rawInput.includes('://') && !rawInput.includes('/')) {
    const [author, hostCode] = rawInput.split('@').map(s => s.trim());
    if (!author) return null;
    if (hostCode === 'gl') {
      return {
        author: `${author}@gl`,
        url: `https://gitlab.com/${author}/vega-providers`,
        manifestUrl: isPrivate ? rawInput : undefined,
      };
    }
    if (hostCode === 'cb') {
      return {
        author: `${author}@cb`,
        url: `https://codeberg.org/${author}/vega-providers`,
        manifestUrl: isPrivate ? rawInput : undefined,
      };
    }
    if (hostCode === 'bb') {
      return {
        author: `${author}@bb`,
        url: `https://bitbucket.org/${author}/vega-providers`,
        manifestUrl: isPrivate ? rawInput : undefined,
      };
    }
  }

  // 7. Custom Manifest URL (http/https)
  try {
    const urlObj = new URL(trimmed);
    if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return null;
    const hostname = urlObj.hostname.toLowerCase();
    const pathParts = urlObj.pathname.split('/').filter(Boolean);
    const folder = pathParts.length > 0 ? pathParts[pathParts.length - 1] : hostname;
    const author = `custom/${hostname}/${folder}`;

    return {
      author,
      url: trimmed,
      manifestUrl: trimmed,
    };
  } catch {
    // 8. Short GitHub author name (e.g. "bolster19")
    const author = rawInput;
    if (!/^[a-zA-Z0-9_-]+$/.test(author)) return null;
    return {
      author,
      url: `https://raw.githubusercontent.com/${author}/vega-providers/refs/heads/main`,
      manifestUrl: isPrivate ? rawInput : undefined,
    };
  }
};

function isSourceAuthUrl(author: string, url: string): boolean {
  return url.startsWith(GITHUB_RAW_PREFIX) || url.startsWith(`https://${author}/`);
}

class ExtensionStorage {
  /**
   * Provider sources (multiple)
   */
  getProviderSources(): ProviderSource[] {
    return mainStorage.getArray<ProviderSource>(ExtensionKeys.PROVIDER_SOURCES) || [];
  }

  setProviderSources(sources: ProviderSource[]): void {
    mainStorage.setArray(ExtensionKeys.PROVIDER_SOURCES, sources);
  }

  addProviderSources(author: string, url: string, manifestUrl?: string): void {
    const existing = this.getProviderSources();
    const sourceIndex = existing.findIndex(s => s.author === author);
    if (sourceIndex !== -1) {
      existing[sourceIndex] = { author, url, manifestUrl };
    } else {
      existing.push({ author, url, manifestUrl });
    }
    this.setProviderSources(existing);
  }

  removeProviderSource(author: string): void {
    const filtered = this.getProviderSources().filter(s => s.author !== author);
    this.setProviderSources(filtered);
    mainStorage.delete(this.scopedKey(ExtensionKeys.AVAILABLE_PROVIDERS, author));
    mainStorage.delete(this.scopedKey(ExtensionKeys.MANIFEST_CACHE, author));
    mainStorage.delete(this.scopedKey(ExtensionKeys.LAST_MANIFEST_FETCH, author));
  }

  /**
   * Get active provider source
   */
  getProviderSource(getDefault = true): ProviderSource | undefined {
    const sources = this.getProviderSources();
    if (sources.length === 0) return undefined;
    return getDefault ? sources.find(s => s.isDefault) || sources[0] : sources[0];
  }

  setProviderSource(source: ProviderSource): void {
    this.setDefaultProviderSource(source.author);
  }

  setDefaultProviderSource(author: string): void {
    const sources = this.getProviderSources();
    if (!sources.some(s => s.author === author)) {
      return;
    }
    const updated = sources.map(s => ({
      ...s,
      isDefault: s.author === author,
    }));
    mainStorage.setArray(ExtensionKeys.PROVIDER_SOURCES, updated);
  }

  /**
   * Get installed providers
   */
  getInstalledProviders(): ProviderExtension[] {
    return mainStorage.getArray<ProviderExtension>(ExtensionKeys.INSTALLED_PROVIDERS) || [];
  }

  /**
   * Set installed providers
   */
  setInstalledProviders(providers: ProviderExtension[]): void {
    mainStorage.setArray(ExtensionKeys.INSTALLED_PROVIDERS, providers);
  }

  /**
   * Get available providers
   */
  getAvailableProviders(author = ''): ProviderExtension[] {
    return (
      mainStorage.getArray<ProviderExtension>(
        this.scopedKey(ExtensionKeys.AVAILABLE_PROVIDERS, author),
      ) || []
    );
  }

  /**
   * Set available providers
   */
  setAvailableProviders(author: string, providers: ProviderExtension[]): void {
    mainStorage.setArray(
      this.scopedKey(ExtensionKeys.AVAILABLE_PROVIDERS, author),
      providers,
    );
  }

  /**
   * Install a provider
   */
  installProvider(provider: ProviderExtension): void {
    const installed = this.getInstalledProviders();
    const existing = installed.find(
      p =>
        p.value === provider.value &&
        p.source?.author === provider.source?.author,
    );

    if (existing) {
      existing.version = provider.version;
      existing.source = provider.source;
      existing.hasSettings = provider.hasSettings ?? existing.hasSettings;
      existing.path = provider.path;
      existing.lastUpdated = Date.now();
    } else {
      installed.push({
        ...provider,
        source: {
          author: provider.source.author,
          url: provider.source.url,
        },
        installed: true,
        installedAt: Date.now(),
      });
    }

    this.setInstalledProviders(installed);
  }

  /**
   * Uninstall a provider
   */
  uninstallProvider(providerValue: string, sourceAuthor?: string): void {
    const installed = this.getInstalledProviders();
    const filtered = installed.filter(
      p => !this.isProviderMatch(p, providerValue, sourceAuthor),
    );
    this.setInstalledProviders(filtered);

    this.removeProviderModules(providerValue, sourceAuthor);
  }

  /**
   * Check if provider is installed
   */
  isProviderInstalled(providerValue: string, sourceAuthor?: string): boolean {
    const installed = this.getInstalledProviders();
    return installed.some(p =>
      this.isProviderMatch(p, providerValue, sourceAuthor),
    );
  }

  /**
   * Get provider modules cache
   */
  getProviderModules(
    providerValue: string,
    sourceAuthor?: string,
  ): ProviderModule | undefined {
    const result = this.resolveProviderModules(providerValue, sourceAuthor);
    return result ? this.applyProviderPatches(result) : undefined;
  }

  /**
   * YouTube now serves search results in the `lockupViewModel` shape instead of
   * `videoRenderer`. The published module (v1.4) only walks `videoRenderer`, so
   * every search/home grid comes back empty. Rewrite the cached `posts` module to
   * also convert a `lockupViewModel` node into the `videoRenderer` shape the
   * extractor already understands. Idempotent: the marker only matches the
   * unpatched source.
   */
  private applyProviderPatches(module: ProviderModule): ProviderModule {
    if (module.value !== 'youtube' || !module.modules?.posts) {
      return module;
    }
    const posts = module.modules.posts;
    const marker = 'if(obj.videoRenderer){const vr=obj.videoRenderer,';
    if (!posts.includes(marker)) {
      return module;
    }
    const replacement =
      'if(obj.videoRenderer||obj.lockupViewModel){const vr=obj.videoRenderer||((lv)=>({videoId:lv.contentId,title:{runs:[{text:(lv.metadata&&lv.metadata.lockupMetadataViewModel&&lv.metadata.lockupMetadataViewModel.title&&lv.metadata.lockupMetadataViewModel.title.content)||\'\'}]},ownerText:{runs:[{text:(lv.metadata&&lv.metadata.lockupMetadataViewModel&&lv.metadata.lockupMetadataViewModel.metadata&&lv.metadata.lockupMetadataViewModel.metadata.content)||\'\'}]},shortViewCountText:{simpleText:\'\'},lengthText:{simpleText:\'\'}}))(obj.lockupViewModel),';
    return {
      ...module,
      modules: {
        ...module.modules,
        posts: posts.split(marker).join(replacement),
      },
    };
  }

  private resolveProviderModules(
    providerValue: string,
    sourceAuthor?: string,
  ): ProviderModule | undefined {
    const providerMatches = this.getIndexedModules(providerValue);

    if (providerMatches.length === 0) {
      return undefined;
    }

    if (sourceAuthor) {
      const exactMatch = providerMatches.find(
        m => m.sourceAuthor === sourceAuthor,
      );
      if (exactMatch) {
        return exactMatch;
      }

      return providerMatches.find(m => !m.sourceAuthor);
    }

    const activeSourceAuthor = this.getProviderSource()?.author;
    if (activeSourceAuthor) {
      const activeSourceMatch = providerMatches.find(
        m => m.sourceAuthor === activeSourceAuthor,
      );
      if (activeSourceMatch) {
        return activeSourceMatch;
      }
    }

    const scopedMatches = providerMatches.filter(m => !!m.sourceAuthor);
    if (scopedMatches.length > 0) {
      return scopedMatches.reduce((latest, current) =>
        current.cachedAt > latest.cachedAt ? current : latest,
      );
    }

    return providerMatches.reduce((latest, current) =>
      current.cachedAt > latest.cachedAt ? current : latest,
    );
  }

  /**
   * Cache provider modules
   */
  cacheProviderModules(modules: ProviderModule): void {
    const allModules =
      mainStorage.getArray<ProviderModule>(ExtensionKeys.PROVIDER_MODULES) ||
      [];

    const existingIndex = allModules.findIndex(
      m =>
        m.value === modules.value &&
        (m.sourceAuthor || '') === (modules.sourceAuthor || ''),
    );

    if (existingIndex >= 0) {
      allModules[existingIndex] = modules;
    } else {
      allModules.push(modules);
    }

    mainStorage.setArray(ExtensionKeys.PROVIDER_MODULES, allModules);
  }

  /**
   * Remove provider modules from cache
   */
  removeProviderModules(providerValue: string, sourceAuthor?: string): void {
    const allModules =
      mainStorage.getArray<ProviderModule>(ExtensionKeys.PROVIDER_MODULES) ||
      [];

    const filtered = allModules.filter(
      m => !this.isModuleMatch(m, providerValue, sourceAuthor),
    );
    mainStorage.setArray(ExtensionKeys.PROVIDER_MODULES, filtered);
  }

  /**
   * Get manifest cache
   */
  getManifestCache(author?: string): ProviderExtension[] {
    return (
      mainStorage.getArray<ProviderExtension>(
        this.scopedKey(ExtensionKeys.MANIFEST_CACHE, author),
      ) || []
    );
  }

  /**
   * Set manifest cache
   */
  setManifestCache(manifest: ProviderExtension[], author?: string): void {
    mainStorage.setArray(
      this.scopedKey(ExtensionKeys.MANIFEST_CACHE, author),
      manifest,
    );
    mainStorage.setNumber(
      this.scopedKey(ExtensionKeys.LAST_MANIFEST_FETCH, author),
      Date.now(),
    );
  }

  /**
   * Get last manifest fetch time
   */
  getLastManifestFetch(author?: string): number {
    return (
      mainStorage.getNumber(
        this.scopedKey(ExtensionKeys.LAST_MANIFEST_FETCH, author),
      ) || 0
    );
  }

  /**
   * Check if manifest cache is expired (24 hours)
   */
  isManifestCacheExpired(author?: string): boolean {
    const lastFetch = this.getLastManifestFetch(author);
    const now = Date.now();
    const twentyFourHours = 24 * 60 * 60 * 1000;
    return now - lastFetch > twentyFourHours;
  }

  /**
   * Get providers that need updates
   */
  getProvidersNeedingUpdate(author: string): ProviderExtension[] {
    const installed = this.getInstalledProviders().filter(
      p => p.source?.author === author,
    );
    const available = this.getAvailableProviders(author);

    return installed.filter(installedProvider => {
      const availableProvider = available.find(
        p => p.value === installedProvider.value,
      );
      return (
        availableProvider &&
        availableProvider.version !== installedProvider.version
      );
    });
  }

  /**
   * Clear all extension data
   */
  clearAll(): void {
    const sources = this.getProviderSources();

    mainStorage.delete(ExtensionKeys.INSTALLED_PROVIDERS);
    mainStorage.delete(ExtensionKeys.AVAILABLE_PROVIDERS);
    mainStorage.delete(ExtensionKeys.PROVIDER_MODULES);
    mainStorage.delete(ExtensionKeys.MANIFEST_CACHE);
    mainStorage.delete(ExtensionKeys.LAST_MANIFEST_FETCH);

    sources.forEach(source => {
      mainStorage.delete(
        this.scopedKey(ExtensionKeys.AVAILABLE_PROVIDERS, source.author),
      );
      mainStorage.delete(
        this.scopedKey(ExtensionKeys.MANIFEST_CACHE, source.author),
      );
      mainStorage.delete(
        this.scopedKey(ExtensionKeys.LAST_MANIFEST_FETCH, source.author),
      );
    });

    mainStorage.delete(ExtensionKeys.PROVIDER_SOURCES);
  }

  /**
   * Scoped key per author
   */
  private scopedKey(key: ExtensionKeys, author?: string): string {
    return author ? `${key}:${author}` : key;
  }

  /**
   * Indexed modules lookup
   */
  private getIndexedModules(providerValue: string): ProviderModule[] {
    const allModules =
      mainStorage.getArray<ProviderModule>(ExtensionKeys.PROVIDER_MODULES) ||
      [];
    return allModules.filter(m => m.value === providerValue);
  }

  /**
   * Match provider identity (value + optional source author)
   */
  private isProviderMatch(
    provider: ProviderExtension,
    value: string,
    author?: string,
  ): boolean {
    return provider.value === value && (!author || provider.source?.author === author);
  }

  /**
   * Match module identity (value + optional source author)
   */
  private isModuleMatch(
    module: ProviderModule,
    value: string,
    author?: string,
  ): boolean {
    return module.value === value && (!author || module.sourceAuthor === author);
  }
}

export const extensionStorage = new ExtensionStorage();