import { type PageDocument, Platform, type PlatformAdapter } from './types';

/** Hosts that serve the Muse web app. */
const HOSTS = new Set(['muse.ai', 'www.muse.ai']);

/**
 * Composer readiness landmarks for Muse, most specific first.
 *
 * These are generic, content-agnostic composer shapes (the same fallback style
 * the Grok adapter uses), NOT selectors verified against the live muse.ai
 * DOM. They must be confirmed by live inspection before release: if none of
 * them matches Muse's composer, readiness never fires and no ad renders
 * (a safe failure, but a silent one). No page content is read either way —
 * only the presence of a structural editable element.
 */
const COMPOSER_SELECTORS = [
  'form [role="textbox"]',
  'form [contenteditable="true"]',
  'form textarea',
  '[role="textbox"][contenteditable="true"]',
  '[contenteditable="true"]',
  'textarea',
];

export const museAdapter: PlatformAdapter = {
  platform: Platform.MUSE,

  detect: (location) => HOSTS.has(location.hostname),

  // Like Claude, readiness keys on the composer itself rather than a `main`
  // landmark, which SPA shells may not render on every route.
  isReady: (document: PageDocument) =>
    document.readyState !== 'loading' &&
    COMPOSER_SELECTORS.some((selector) => document.querySelector(selector) !== null),
};
