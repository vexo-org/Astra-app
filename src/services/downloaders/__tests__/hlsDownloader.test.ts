import { parseHlsManifest } from '../hlsDownloader';

describe('parseHlsManifest', () => {
  it('parses a simple media playlist', () => {
    const manifest = `#EXTM3U
#EXTINF:10,
segment1.ts
#EXTINF:8,
segment2.ts
#EXT-X-ENDLIST`;
    const result = parseHlsManifest(manifest, 'https://example.com/video.m3u8');
    expect(result.segments).toHaveLength(2);
    expect(result.segments[0].url).toBe('https://example.com/segment1.ts');
    expect(result.segments[0].duration).toBe(10);
  });

  it('handles absolute segment URLs', () => {
    const manifest = `#EXTM3U
#EXTINF:5,
https://cdn.example.com/segment.ts`;
    const result = parseHlsManifest(manifest, 'https://example.com/video.m3u8');
    expect(result.segments[0].url).toBe('https://cdn.example.com/segment.ts');
  });
});