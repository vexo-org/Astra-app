import type { VideoTrack } from './useRNVPlayer';
import type { MaterialIcons } from '@expo/vector-icons';

export type QualityIconName = keyof typeof MaterialIcons.glyphMap;

const positiveHeight = (height?: number) =>
  typeof height === 'number' && Number.isFinite(height) && height > 0
    ? Math.round(height)
    : 0;

const standardHeight = (size?: {height?: number; width?: number} | null): number => {
  const height = positiveHeight(size?.height);
  if (!height) return 0;
  const width = positiveHeight(size?.width);
  const resolution = width
    ? Math.max(Math.min(width, height), Math.max(width, height) * 9 / 16)
    : height;
  const standards = [144, 240, 360, 480, 576, 720, 1080, 1440, 2160, 4320];
  return standards.reduce((nearest, candidate) =>
    Math.abs(candidate - resolution) < Math.abs(nearest - resolution) ? candidate : nearest,
  );
};

export function getPlaybackQuality(
  tracks: VideoTrack[],
  decodedSize: {height?: number; width?: number} | null,
  sourceQuality?: string,
): {height: number; label: string} {
  // Prefer the track the decoder is actually rendering (RNV flags it `selected`,
  // even in Auto), matching Vega's "actual playback wins" rule. Fall back to the
  // supplied decoded size, then a single-track stream.
  const active = tracks.find(
    track => track.selected && positiveHeight(track.size.height),
  );
  const height =
    standardHeight(active?.size) ||
    standardHeight(decodedSize) ||
    (tracks.length === 1 ? standardHeight(tracks[0].size) : 0);
  if (height) return {height, label: `${height}p`};

  const quality = sourceQuality?.trim() || '';
  const dimensions = quality.match(/\b(\d{2,5})\s*[x×]\s*(\d{2,5})\b/i);
  const pixels = quality.match(/^(\d{3,4})p?$/i);
  const k = quality.match(/^(2|4|8)k$/i);
  const fallback = dimensions
    ? standardHeight({width: Number(dimensions[1]), height: Number(dimensions[2])})
    : pixels
      ? Number(pixels[1])
      : k
        ? {2: 1440, 4: 2160, 8: 4320}[Number(k[1]) as 2 | 4 | 8]
        : 0;
  const fallbackHeight = standardHeight({height: fallback});
  return fallbackHeight
    ? {height: fallbackHeight, label: `${fallbackHeight}p`}
    : {height: 0, label: 'Auto'};
}

export function getQualityIconName(height?: number | string | null): QualityIconName {
  const h = typeof height === 'string' ? parseInt(height, 10) : height;
  if (!h || !Number.isFinite(h)) return 'video-settings';
  if (h >= 3000) return '8k';
  if (h >= 1500) return '4k';
  if (h >= 1200) return '2k';
  if (h >= 500) return 'hd';
  return 'sd';
}

export function formatBitrate(bitrate?: number | null): string | undefined {
  if (!bitrate || !Number.isFinite(bitrate) || bitrate <= 0) return undefined;
  if (bitrate >= 1_000_000) {
    return `${(bitrate / 1_000_000).toFixed(1)} Mbps`;
  }
  return `${Math.round(bitrate / 1000)} kbps`;
}

export function formatTrackDetail(track: VideoTrack): string {
  const bitrate = formatBitrate(track.peakBitrate ?? track.averageBitrate ?? track.bitrate);
  const dims =
    track.size.width && track.size.height
      ? `${track.size.width}×${track.size.height}`
      : undefined;
  const fps = track.frameRate
    ? `${Math.round(track.frameRate)} fps`
    : undefined;
  const range =
    track.videoRange && track.videoRange !== 'sdr'
      ? track.videoRange.toUpperCase()
      : undefined;

  return [bitrate, dims, fps, track.mimeType, range]
    .filter(Boolean)
    .join(' · ');
}