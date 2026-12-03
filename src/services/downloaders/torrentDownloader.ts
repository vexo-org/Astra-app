export type TorrentStatus = 'unsupported' | 'queued' | 'active' | 'completed' | 'failed';

export interface TorrentDownload {
  id: string;
  infoHash: string;
  status: TorrentStatus;
  progress: number;
  /** Vega parity (torrentManager.ts `fullDownload`): when true the whole file
   * is downloaded before playback (file priorities = all pieces); when false
   * only the pieces around the current playback position are fetched. */
  fullDownload: boolean;
  error?: string;
}

// Astra does not ship a native torrent engine (libtorrent) in this build, so a
// torrent is reported as `unsupported`. The `fullDownload` flag is threaded
// through exactly like Vega's TorrentManager so a future engine honours the
// "Download full torrent" setting without further changes here.
export function createTorrentDownload(
  infoHash: string,
  fullDownload = false,
): TorrentDownload {
  return {
    id: `torrent_${infoHash}_${Date.now().toString(36)}`,
    infoHash,
    status: 'unsupported',
    progress: 0,
    fullDownload,
    error: 'Torrent downloads require a native torrent engine that is not included in this build.',
  };
}