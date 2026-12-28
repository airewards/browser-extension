import { getUiPreferences, setUiPreferences } from './storage';

declare const __AIREWARDS_WEB_APP_URL__: string | undefined;
declare const __AIREWARDS_EXTENSION_VERSION__: string | undefined;

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1_000;
const TRUSTED_DOWNLOAD_HOSTS = new Set([
  'airewards.tech',
  'www.airewards.tech',
  'airewards.codermillat.workers.dev',
]);

interface VersionsManifest {
  browserExtension?: {
    version?: string;
    downloadUrl?: string;
    releaseNotes?: string;
  };
}

export interface ExtensionUpdateInfo {
  readonly available: boolean;
  readonly currentVersion: string;
  readonly latestVersion?: string;
  readonly downloadUrl?: string;
  readonly releaseNotes?: string;
  readonly skipped?: boolean;
  readonly error?: string;
}

export function compareSemver(a: string, b: string): number {
  const pa = a
    .replace(/^v/i, '')
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);
  const pb = b
    .replace(/^v/i, '')
    .split('.')
    .map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function isTrustedDownloadUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === 'https:' &&
      !parsed.username &&
      !parsed.password &&
      TRUSTED_DOWNLOAD_HOSTS.has(parsed.hostname)
    );
  } catch {
    return false;
  }
}

function getCurrentVersion(): string {
  try {
    const manifestVersion = chrome.runtime?.getManifest?.()?.version;
    if (typeof manifestVersion === 'string' && manifestVersion.length > 0) {
      return manifestVersion;
    }
  } catch {
    // Fallback to build-time version
  }
  return typeof __AIREWARDS_EXTENSION_VERSION__ === 'string'
    ? __AIREWARDS_EXTENSION_VERSION__
    : '1.0.0';
}

function getManifestUrl(): string | null {
  if (typeof __AIREWARDS_WEB_APP_URL__ !== 'string' || __AIREWARDS_WEB_APP_URL__.length === 0) {
    return null;
  }
  return `${__AIREWARDS_WEB_APP_URL__.replace(/\/+$/, '')}/downloads/versions.json`;
}

export async function checkForExtensionUpdate(
  options: { manual?: boolean } = {},
): Promise<ExtensionUpdateInfo> {
  const currentVersion = getCurrentVersion();
  const prefs = await getUiPreferences();

  if (!options.manual && !prefs.autoUpdate) {
    return { available: false, currentVersion, skipped: true };
  }

  const now = Date.now();
  if (
    !options.manual &&
    prefs.lastUpdateCheckAt !== null &&
    now - prefs.lastUpdateCheckAt < CHECK_INTERVAL_MS
  ) {
    return { available: false, currentVersion, skipped: true };
  }

  // Trigger Chrome's native update check when installed from Chrome Web Store.
  try {
    chrome.runtime?.requestUpdateCheck?.(() => {});
  } catch {
    // Ignore when unavailable (e.g. unpacked extension or test env)
  }

  const manifestUrl = getManifestUrl();
  if (!manifestUrl) {
    return { available: false, currentVersion, skipped: true };
  }

  try {
    const response = await fetch(manifestUrl, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return {
        available: false,
        currentVersion,
        error: `Update check failed (HTTP ${response.status})`,
      };
    }

    await setUiPreferences({ lastUpdateCheckAt: now });
    const manifest = (await response.json()) as VersionsManifest;
    const latestVersion = manifest.browserExtension?.version;
    const downloadUrl = manifest.browserExtension?.downloadUrl;
    const releaseNotes = manifest.browserExtension?.releaseNotes;

    if (!latestVersion || !downloadUrl || !isTrustedDownloadUrl(downloadUrl)) {
      return { available: false, currentVersion };
    }

    if (compareSemver(latestVersion, currentVersion) > 0) {
      return {
        available: true,
        currentVersion,
        latestVersion,
        downloadUrl,
        releaseNotes,
      };
    }

    return { available: false, currentVersion, latestVersion };
  } catch (error) {
    return {
      available: false,
      currentVersion,
      error: error instanceof Error ? error.message : 'Network error',
    };
  }
}
