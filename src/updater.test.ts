import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkForExtensionUpdate, compareSemver, isTrustedDownloadUrl } from './updater';

const storageState = vi.hoisted(() => ({
  prefs: {
    lastViewedAt: null as number | null,
    autoUpdate: true,
    lastUpdateCheckAt: null as number | null,
  },
}));

vi.mock('./config', () => ({
  config: {
    webAppUrl: 'https://www.airewards.tech',
    extensionVersion: '1.0.0',
  },
}));

vi.mock('./storage', () => ({
  getUiPreferences: vi.fn(async () => ({ ...storageState.prefs })),
  setUiPreferences: vi.fn(async (patch: Partial<typeof storageState.prefs>) => {
    storageState.prefs = { ...storageState.prefs, ...patch };
  }),
}));

describe('browser extension updater', () => {
  beforeEach(() => {
    storageState.prefs = { lastViewedAt: null, autoUpdate: true, lastUpdateCheckAt: null };
    vi.stubGlobal('__AIREWARDS_WEB_APP_URL__', 'https://www.airewards.tech');
    vi.stubGlobal('__AIREWARDS_EXTENSION_VERSION__', '1.0.0');
    vi.stubGlobal('chrome', {
      runtime: {
        getManifest: () => ({ version: '1.0.0' }),
        requestUpdateCheck: vi.fn(),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('compares semver strings accurately', () => {
    expect(compareSemver('1.1.0', '1.0.0')).toBeGreaterThan(0);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('0.9.9', '1.0.0')).toBeLessThan(0);
  });

  it('allows only trusted HTTPS AIRewards download URLs (or loopback)', () => {
    expect(
      isTrustedDownloadUrl('https://www.airewards.tech/downloads/airewards-extension-1.1.0.zip'),
    ).toBe(true);
    expect(isTrustedDownloadUrl('http://www.airewards.tech/downloads/ext.zip')).toBe(false);
    expect(isTrustedDownloadUrl('https://evil.example.com/ext.zip')).toBe(false);
  });

  it('detects when a newer browser extension version is available', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          browserExtension: {
            version: '1.1.0',
            downloadUrl: 'https://www.airewards.tech/downloads/airewards-extension-1.1.0.zip',
            releaseNotes: 'Security improvements.',
          },
        }),
      })),
    );

    const result = await checkForExtensionUpdate({ manual: false });
    expect(result.available).toBe(true);
    expect(result.latestVersion).toBe('1.1.0');
    expect(result.downloadUrl).toBe(
      'https://www.airewards.tech/downloads/airewards-extension-1.1.0.zip',
    );
  });

  it('skips automatic checks when autoUpdate is disabled', async () => {
    storageState.prefs.autoUpdate = false;
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const result = await checkForExtensionUpdate({ manual: false });
    expect(result.skipped).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
