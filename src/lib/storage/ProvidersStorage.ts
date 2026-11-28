import { mainStorage } from './storageService';
import { extensionStorage, type ProviderExtension } from './extensionStorage';
import { providerOrderKey, sortInstalledProviders } from '../providerOrder';

export enum ProvidersKeys {
  DISABLED_PROVIDERS = 'disabledProviders',
  PROVIDER_AUTO_UPDATE = 'providerAutoUpdate',
  PROVIDER_ORDER = 'providerOrder',
  ACTIVE_PROVIDER = 'activeProvider',
}

export class ProvidersStorage {
  getDisabledProviders(): string[] {
    const saved = mainStorage.getObject<string[]>(ProvidersKeys.DISABLED_PROVIDERS);
    if (!saved || saved.length === 0) {
      const allProviders = extensionStorage
        .getInstalledProviders()
        .map(provider => provider.value);
      this.setDisabledProviders(allProviders);
      return allProviders;
    }
    return saved;
  }

  setDisabledProviders(providers: string[]): void {
    mainStorage.setObject(ProvidersKeys.DISABLED_PROVIDERS, providers);
  }

  enableAllProviders(): void {
    mainStorage.setObject(ProvidersKeys.DISABLED_PROVIDERS, []);
  }

  toggleProvider(providerId: string): string[] {
    const disabledProviders = this.getDisabledProviders();
    const newDisabled = disabledProviders.includes(providerId)
      ? disabledProviders.filter(id => id !== providerId)
      : [...disabledProviders, providerId];
    this.setDisabledProviders(newDisabled);
    return newDisabled;
  }

  isProviderDisabled(providerId: string): boolean {
    const disabledProviders = this.getDisabledProviders();
    return disabledProviders.includes(providerId);
  }

  isProviderAutoUpdateEnabled(): boolean {
    return mainStorage.getBool(ProvidersKeys.PROVIDER_AUTO_UPDATE, true);
  }

  setProviderAutoUpdateEnabled(enabled: boolean): void {
    mainStorage.setBool(ProvidersKeys.PROVIDER_AUTO_UPDATE, enabled);
  }

  getProviderOrder(): string[] {
    return mainStorage.getArray<string>(ProvidersKeys.PROVIDER_ORDER) || [];
  }

  setProviderOrder(keys: string[]): void {
    mainStorage.setArray(ProvidersKeys.PROVIDER_ORDER, keys);
  }

  getSortedInstalledProviders(): ProviderExtension[] {
    return sortInstalledProviders(
      extensionStorage.getInstalledProviders(),
      this.getProviderOrder(),
    );
  }

  setInstalledProvidersOrder(ordered: ProviderExtension[]): void {
    this.setProviderOrder(ordered.map(providerOrderKey));
  }

  getActiveProvider(fallbackToFirst = true): ProviderExtension | null {
    const installed = this.getSortedInstalledProviders();
    if (installed.length === 0) {
      return null;
    }
    const stored = mainStorage.getObject<ProviderExtension>(ProvidersKeys.ACTIVE_PROVIDER);
    if (stored?.value) {
      const match = installed.find(
        p => p.value === stored.value && p.source?.author === stored.source?.author,
      );
      if (match) return match;
      const valueMatch = installed.find(p => p.value === stored.value);
      if (valueMatch) return valueMatch;
    }
    return fallbackToFirst ? installed[0] : null;
  }

  setActiveProvider(provider: ProviderExtension | null): void {
    if (!provider?.value) {
      mainStorage.delete(ProvidersKeys.ACTIVE_PROVIDER);
      return;
    }
    mainStorage.setObject(ProvidersKeys.ACTIVE_PROVIDER, provider);
  }

  clearActiveProviderIfMatches(providerValue: string, sourceAuthor?: string): void {
    const current = this.getActiveProvider(false);
    if (
      current &&
      current.value === providerValue &&
      (!sourceAuthor || current.source?.author === sourceAuthor)
    ) {
      this.setActiveProvider(this.getSortedInstalledProviders()[0] ?? null);
    }
  }
}

export const providersStorage = new ProvidersStorage();
export const settingsStorage = providersStorage;