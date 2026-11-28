import { cache, getColors } from 'react-native-image-colors';
import { mixHex } from '../theme/seeds';
import { cacheStorage } from './storage/storageService';

const IMAGE_COLOR_FALLBACK = '#FFFFFF';
const accentCache = new Map<string, Promise<string>>();
const inFlightExtractions = new Map<string, Promise<string | undefined>>();
let cacheGeneration = 0;

export const clearImageAccentCache = (): void => {
  cacheGeneration++;
  accentCache.clear();
  inFlightExtractions.clear();
};

export const getCachedImageAccent = (cacheKey: string): string | undefined => {
  if (!cacheKey) return undefined;
  return cacheStorage.getString(`accent:${cacheKey}`);
};

export const scoreHexColor = (hex?: string): number => {
  if (!hex || typeof hex !== 'string') return -1;
  const clean = hex.trim();
  if (!clean.startsWith('#') || clean.length < 7) return -1;
  if (clean.toUpperCase() === IMAGE_COLOR_FALLBACK.toUpperCase()) return -1;

  const red = parseInt(clean.slice(1, 3), 16);
  const green = parseInt(clean.slice(3, 5), 16);
  const blue = parseInt(clean.slice(5, 7), 16);
  if (isNaN(red) || isNaN(green) || isNaN(blue)) return -1;

  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const saturation = max ? (max - min) / max : 0;
  const brightness = max / 255;

  if (brightness < 0.14 || brightness > 0.96 || saturation < 0.12) {
    return -1;
  }

  return 1 + saturation * 5 + (1 - Math.abs(brightness - 0.62)) * 3;
};

export const selectImageAccent = (
  imageColors: Awaited<ReturnType<typeof getColors>>,
): string | undefined => {
  let rawCandidates: (string | undefined)[] = [];

  if (imageColors.platform === 'android') {
    rawCandidates = [
      imageColors.vibrant,
      imageColors.dominant,
      imageColors.darkVibrant,
      imageColors.lightVibrant,
      imageColors.muted,
      imageColors.darkMuted,
      imageColors.lightMuted,
      imageColors.average,
    ];
  } else if (imageColors.platform === 'ios') {
    rawCandidates = [
      imageColors.primary,
      imageColors.secondary,
      imageColors.detail,
      imageColors.background,
    ];
  } else {
    rawCandidates = [
      imageColors.vibrant,
      imageColors.dominant,
      imageColors.darkVibrant,
      imageColors.lightVibrant,
      imageColors.muted,
    ];
  }

  const validCandidates = rawCandidates.filter(
    (c): c is string =>
      typeof c === 'string' && c.toUpperCase() !== IMAGE_COLOR_FALLBACK.toUpperCase(),
  );

  if (validCandidates.length === 0) return undefined;

  const scored = validCandidates
    .map((hex) => ({ hex, score: scoreHexColor(hex) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length > 0) {
    return scored[0].hex;
  }

  return validCandidates[0];
};

export const extractImageAccent = async (
  imageUri: string,
  cacheKey: string,
): Promise<string | undefined> => {
  if (!imageUri) return undefined;

  const cachedAccent = getCachedImageAccent(cacheKey) || getCachedImageAccent(`image:${imageUri}`);
  if (cachedAccent) {
    return cachedAccent;
  }

  const inFlight = inFlightExtractions.get(cacheKey);
  if (inFlight) {
    return inFlight;
  }

  if (inFlightExtractions.size >= 128) return undefined;
  const generation = cacheGeneration;

  const extractionPromise = new Promise<string | undefined>((resolve) => {
    let resolved = false;
    const finish = (value: string | undefined) => {
      if (resolved) return;
      resolved = true;
      resolve(value);
    };
    const timeout = setTimeout(() => finish(undefined), 3500);
    void (async () => {
      try {
        if (generation !== cacheGeneration) return;
        const imageColors = await getColors(imageUri, {
          cache: false,
          fallback: IMAGE_COLOR_FALLBACK,
          key: cacheKey,
          pixelSpacing: 8,
        });
        if (generation !== cacheGeneration) return;
        const accent = selectImageAccent(imageColors);
        if (accent) {
          cacheStorage.setString('accent:' + cacheKey, accent);
          cacheStorage.setString(`accent:image:${imageUri}`, accent);
        } else cache.removeItem(cacheKey);
        finish(accent);
      } catch {
        cache.removeItem(cacheKey);
      } finally {
        clearTimeout(timeout);
        finish(undefined);
        if (inFlightExtractions.get(cacheKey) === extractionPromise)
          inFlightExtractions.delete(cacheKey);
      }
    })();
  });
  inFlightExtractions.set(cacheKey, extractionPromise);
  return extractionPromise;
};

export const getImageAccent = (
  imageUri: string | undefined,
  fallback: string,
): Promise<string> => {
  if (!imageUri) {
    return Promise.resolve(fallback);
  }

  const cached = accentCache.get(imageUri);
  if (cached) {
    return cached;
  }

  const cacheKey = `shared-image-accent-v3:${imageUri}`;
  const accent = extractImageAccent(imageUri, cacheKey).then((extractedColor) => {
    if (!extractedColor && accentCache.get(imageUri) === accent) accentCache.delete(imageUri);
    return extractedColor ? mixHex(extractedColor, '#FFFFFF', 0.35) : fallback;
  });

  accentCache.set(imageUri, accent);
  if (accentCache.size > 128) accentCache.delete(accentCache.keys().next().value!);
  return accent;
};