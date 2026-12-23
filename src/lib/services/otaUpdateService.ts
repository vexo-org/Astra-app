import * as Updates from 'expo-updates';
import { Linking } from 'react-native';

export type OtaMetadata = {
  commitSha?: string;
  shortSha?: string;
  commitUrl?: string;
  runId?: string;
  runUrl?: string;
  releaseTag?: string;
  releaseUrl?: string;
  releaseNotes?: string;
  channel?: string;
  bundleSha256?: string;
};

const REPO_URL = 'https://github.com/vexo-org/Astra-app';

let checkInFlight: Promise<OtaCheckResult> | null = null;
let downloadInFlight = false;

export type OtaCheckResult =
  | { status: 'unavailable'; reason: string }
  | { status: 'up-to-date' }
  | { status: 'available'; ota?: OtaMetadata; manifestId?: string };

function readOtaMetadata(manifest: unknown): OtaMetadata | undefined {
  if (!manifest || typeof manifest !== 'object') return undefined;
  const extra = (manifest as { extra?: unknown }).extra;
  if (!extra || typeof extra !== 'object') return undefined;
  const vedaOta = (extra as { vedaOta?: unknown }).vedaOta;
  if (!vedaOta || typeof vedaOta !== 'object') return undefined;
  return vedaOta as OtaMetadata;
}

export function getInstalledOtaMetadata(): OtaMetadata | undefined {
  if (!Updates.isEnabled || Updates.isEmbeddedLaunch) return undefined;
  return readOtaMetadata(Updates.manifest);
}

export function formatOtaProvenance(ota: OtaMetadata | undefined): string {
  const lines: string[] = [];
  if (ota?.releaseNotes) lines.push(ota.releaseNotes, '');
  lines.push('**Source & Verification**');
  if (ota?.commitSha && ota.commitUrl) {
    const label = ota.shortSha || ota.commitSha.slice(0, 7);
    lines.push(`- Commit: [\`${label}\`](${ota.commitUrl})`);
  }
  if (ota?.runUrl) lines.push(`- Build log: [GitHub Actions run](${ota.runUrl})`);
  if (ota?.releaseUrl) lines.push(`- Release: [${ota.releaseTag || 'GitHub Release'}](${ota.releaseUrl})`);
  if (ota?.bundleSha256) lines.push(`- Bundle SHA-256: \`${ota.bundleSha256.slice(0, 16)}...\``);
  return lines.join('\n');
}

export async function downloadAndApplyOta(): Promise<void> {
  if (downloadInFlight) return;
  downloadInFlight = true;
  try {
    if (typeof Updates.fetchUpdateAsync !== 'function') {
      console.warn('[OTA] fetchUpdateAsync is not available');
      return;
    }
    const fetched = await Updates.fetchUpdateAsync();
    if (!fetched.isNew) return;
    if (typeof Updates.reloadAsync === 'function') {
      await Updates.reloadAsync();
    }
  } finally {
    downloadInFlight = false;
  }
}

export async function checkForOtaUpdate(options: {
  manual: boolean;
  setLoading?: (loading: boolean) => void;
}): Promise<OtaCheckResult> {
  const { manual, setLoading } = options;

  try {
    if (typeof Updates.isEnabled !== 'undefined' && !Updates.isEnabled) {
      return { status: 'unavailable', reason: 'OTA updates are not enabled in this build' };
    }
  } catch {
    return { status: 'unavailable', reason: 'OTA updates are not available in this build' };
  }

  if (typeof Updates.checkForUpdateAsync !== 'function') {
    return { status: 'unavailable', reason: 'OTA updates are not available' };
  }

  if (checkInFlight) return checkInFlight;

  const runCheck = async (): Promise<OtaCheckResult> => {
    setLoading?.(true);
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) return { status: 'up-to-date' };
      const ota = readOtaMetadata(result.manifest);
      return { status: 'available', ota, manifestId: (result.manifest as any)?.id };
    } catch (error) {
      console.warn('[OTA] Check failed:', error);
      return { status: 'unavailable', reason: 'Failed to check for OTA update' };
    } finally {
      checkInFlight = null;
      setLoading?.(false);
    }
  };

  checkInFlight = runCheck();
  return checkInFlight;
}

export function openOtaOnGitHub(ota?: OtaMetadata): void {
  const url = ota?.releaseUrl || ota?.commitUrl || `${REPO_URL}/releases`;
  void Linking.openURL(url).catch(() => {});
}