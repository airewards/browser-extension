import { type PageDocument, Platform, type PlatformAdapter } from './types';

const HOSTS = new Set(['grok.com', 'www.grok.com']);
const ROOT_SELECTORS = ['main', 'form'];
const COMPOSER_SELECTORS = [
  'textarea[aria-label="Ask Grok anything"]',
  '[role="textbox"][aria-label="Ask Grok anything"]',
  'form textarea',
  'form [contenteditable="true"]',
  'form [role="textbox"]',
  '[contenteditable="true"].ProseMirror',
];

export const grokAdapter: PlatformAdapter = {
  platform: Platform.GROK,

  detect: (location) => HOSTS.has(location.hostname),

  isReady: (document: PageDocument) =>
    document.readyState !== 'loading' &&
    ROOT_SELECTORS.some((selector) => document.querySelector(selector) !== null) &&
    COMPOSER_SELECTORS.some((selector) => document.querySelector(selector) !== null),
};
