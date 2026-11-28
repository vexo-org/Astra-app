import { moveItem, providerOrderKey, sortInstalledProviders } from '../providerOrder';
import type { ProviderExtension } from '../storage/extensionStorage';

const makeProvider = (
  value: string,
  author = 'author',
  displayName = value.toUpperCase(),
): ProviderExtension =>
  ({
    value,
    display_name: displayName,
    version: '1.0.0',
    icon: '',
    source: { author, url: `https://${author}.test` },
  }) as ProviderExtension;

test('providerOrderKey formats author/value correctly', () => {
  expect(providerOrderKey({ value: 'p1', source: { author: 'auth' } as any })).toBe(
    'auth/p1',
  );
  expect(providerOrderKey({ value: 'p2', source: undefined as any })).toBe('/p2');
});

test('sortInstalledProviders respects explicit order and falls back to display_name', () => {
  const p1 = makeProvider('p1', 'auth', 'Charlie');
  const p2 = makeProvider('p2', 'auth', 'Alpha');
  const p3 = makeProvider('p3', 'auth', 'Bravo');

  const sorted = sortInstalledProviders([p3, p2, p1], ['auth/p1', 'auth/p3']);
  expect(sorted.map((p) => p.value)).toEqual(['p1', 'p3', 'p2']);
});

test('moveItem moves array element between valid indexes', () => {
  expect(moveItem(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
  expect(moveItem(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  expect(moveItem(['a', 'b', 'c'], -1, 1)).toEqual(['a', 'b', 'c']);
});