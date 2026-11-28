import type { ProviderExtension } from './storage/extensionStorage';

export const providerOrderKey = (
  provider: Pick<ProviderExtension, 'value' | 'source'>,
): string => `${provider.source?.author ?? ''}/${provider.value}`;

export const sortInstalledProviders = (
  providers: ProviderExtension[],
  order: string[],
): ProviderExtension[] => {
  const rank = new Map(order.map((key, index) => [key, index]));
  return [...providers].sort((a, b) => {
    const rankA = rank.get(providerOrderKey(a));
    const rankB = rank.get(providerOrderKey(b));
    if (rankA !== undefined && rankB !== undefined) {
      return rankA - rankB;
    }
    if (rankA !== undefined) {
      return -1;
    }
    if (rankB !== undefined) {
      return 1;
    }
    return a.display_name.localeCompare(b.display_name);
  });
};

export const moveItem = <T>(list: T[], from: number, to: number): T[] => {
  const next = [...list];
  const inRange = (i: number) =>
    Number.isInteger(i) && i >= 0 && i < list.length;
  if (!inRange(from) || !inRange(to)) {
    return next;
  }
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};