export type TorrentStatus = 'unsupported' | 'queued' | 'active' | 'completed' | 'failed';

export interface TorrentDownload {
  id: string;
  infoHash: string;
  status: TorrentStatus;
  progress: number;
  error?: string;
}

export function createTorrentDownload(infoHash: string): TorrentDownload {
  return {
    id: `torrent_${infoHash}_${Date.now().toString(36)}`,
    infoHash,
    status: 'unsupported',
    progress: 0,
    error: 'Torrent downloads require a native torrent engine that is not included in this build.',
  };
}