import { Platform } from '../adapters/types';
import { type LandmarkRule, discoverFromLandmarks } from './discovery';
import type { AnchorProvider } from './types';

/**
 * Structural landmarks for Muse, mirroring the Claude/Grok providers: the
 * composer is the preferred surface, the conversation root (`main`) is the
 * broader, lower-confidence fallback.
 *
 * The composer selector is a generic fallback chain (form-scoped editable
 * first, bare editable last) and is NOT yet verified against the live
 * muse.ai DOM — confirm by live inspection before release and tighten to a
 * Muse-specific landmark if one exists. Selectors are content-agnostic; no
 * business text is read.
 */
const COMPOSER_SELECTOR =
  'form [role="textbox"], form [contenteditable="true"], form textarea, [role="textbox"][contenteditable="true"], [contenteditable="true"], textarea';

const RULES: readonly LandmarkRule[] = [
  { id: 'muse-below-input', selector: COMPOSER_SELECTOR, position: 'below_input', confidence: 0.8 },
  { id: 'muse-above-input', selector: COMPOSER_SELECTOR, position: 'above_input', confidence: 0.7 },
  { id: 'muse-end-of-thread', selector: 'main', position: 'end_of_thread', confidence: 0.5 },
];

export const museAnchorProvider: AnchorProvider = {
  platform: Platform.MUSE,
  discover: (document) => discoverFromLandmarks(document, RULES),
};
