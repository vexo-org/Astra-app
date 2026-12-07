export interface AppRelease {
  tag_name: string;
  name?: string | null;
  draft?: boolean;
  prerelease?: boolean;
  body?: string | null;
  html_url: string;
  assets?: Array<{ name: string; browser_download_url: string }>;
}

const VERSION = /^v?(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+[\w.-]+)?$/;

function compareVersions(a: RegExpMatchArray, b: RegExpMatchArray): number {
  for (const index of [1, 2, 3]) {
    const difference = Number(a[index]) - Number(b[index]);
    if (difference) return difference;
  }
  const rank = (suffix?: string) => (suffix ? 0 : 1);
  const difference = rank(a[4]) - rank(b[4]);
  if (difference) return difference;
  return (a[4] ?? '').localeCompare(b[4] ?? '');
}

export function compareAppVersions(left: string, right: string): number | undefined {
  const a = left.match(VERSION);
  const b = right.match(VERSION);
  return a && b ? compareVersions(a, b) : undefined;
}

/** Picks the newest release newer than the installed version for the channel. */
export function selectUpdate(
  releases: AppRelease[],
  installedVersion: string,
  beta: boolean,
): AppRelease | undefined {
  let version = installedVersion.match(VERSION);
  if (!version) return undefined;

  let selected: AppRelease | undefined;
  for (const release of releases) {
    if (!release?.tag_name || release.draft || (!beta && release.prerelease)) continue;
    if (release.tag_name.startsWith('ota-')) continue;
    const candidate = release.tag_name.match(VERSION);
    if (candidate && compareVersions(candidate, version) > 0) {
      selected = release;
      version = candidate;
    }
  }
  return selected;
}