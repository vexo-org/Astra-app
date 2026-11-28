import { File } from 'expo-file-system';

export interface HlsSegment {
  url: string;
  duration?: number;
  title?: string;
}

export interface HlsManifest {
  segments: HlsSegment[];
  duration?: number;
}

export function parseHlsManifest(manifestText: string, baseUrl: string): HlsManifest {
  const lines = manifestText.split(/\r?\n/);
  const segments: HlsSegment[] = [];
  let pendingDuration: number | undefined;
  let pendingTitle: string | undefined;

  const resolveUrl = (line: string) => {
    if (/^https?:\/\//i.test(line)) return line;
    return new URL(line, baseUrl).toString();
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) continue;
    if (line.startsWith('#EXTINF:')) {
      const value = line.slice('#EXTINF:'.length).split(',')[0];
      const duration = Number(value);
      pendingDuration = Number.isFinite(duration) ? duration : undefined;
      const next = lines[index + 1]?.trim();
      if (next && !next.startsWith('#')) {
        pendingTitle = next;
      }
    } else if (!line.startsWith('#')) {
      segments.push({
        url: resolveUrl(line),
        duration: pendingDuration,
        title: pendingTitle,
      });
      pendingDuration = undefined;
      pendingTitle = undefined;
    }
  }

  return { segments };
}

export async function downloadHlsSegment(segmentUrl: string, destinationUri: string): Promise<void> {
  const response = await fetch(segmentUrl);
  if (!response.ok) {
    throw new Error(`Failed to download segment ${segmentUrl}: ${response.status}`);
  }
  const blob = await response.blob();
  const buffer = await blob.arrayBuffer();
  const file = new File(destinationUri);
  file.create({ overwrite: true });
  file.write(new Uint8Array(buffer));
}