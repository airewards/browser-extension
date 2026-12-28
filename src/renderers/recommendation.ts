import type { RenderRequest } from '../layout';
// Import the presentation constants from the leaf module rather than the
// `../sponsored` barrel: the barrel also re-exports the SDK-backed Sponsored
// Provider, and pulling it into the content-script value graph would bundle the
// SDK into the (classic MV3) content script. The content script must never
// contain SDK code.
import { MAX_MESSAGE_LENGTH, SPONSORED_LABEL } from '../sponsored/types';
import type { Renderer } from './types';

/**
 * Sponsored Recommendation Line renderer.
 *
 * The canonical AIRewards UI: a single, lightweight, text-only line that reads
 * like a native footer note. Per ADR 0015 it is never a large promotional block,
 * image ad, or floating/overlay element:
 *
 *   Sponsored · Brand — Short value proposition
 *
 * It is generic and advertiser-agnostic: only the resolved presentation text
 * changes between sponsors; the layout is identical. The renderer contains no
 * business logic, no advertiser assumptions, and no layout/selection decisions
 * — those arrive in the {@link RenderRequest}.
 *
 * Chrome Web Store / trust contract:
 * - Never impersonates the host site; the `Sponsored` label and isolated styling
 *   keep it obviously separate.
 * - Additive only: inserts one host node, never removes/hides/replaces/modifies
 *   any website node or first-party disclaimer.
 * - Text only: no images, thumbnails, shadows, or large containers.
 * - Constrained to a ~20–24px line; never covers responses or blocks typing.
 * - No dismissal required, no continuous animation, no blinking/flashing. A
 *   single subtle fade-in only, and that is skipped under reduced-motion.
 */

/** Marks the renderer's host node so it is always identifiable and removable. */
const HOST_ATTRIBUTE = 'data-airewards-recommendation';

/** Em dash separating the sponsor from its value proposition. */
const SEPARATOR = '\u2014';

/** Middle dot separating the `Sponsored` label from the sponsor name. */
const LABEL_DELIMITER = '\u00B7';

/** Truncate to the value-proposition limit, preserving whole text when short. */
function clampMessage(message: string): string {
  const trimmed = message.trim();
  return trimmed.length <= MAX_MESSAGE_LENGTH
    ? trimmed
    : `${trimmed.slice(0, MAX_MESSAGE_LENGTH - 1)}\u2026`;
}

function buildHost(request: RenderRequest): HTMLElement {
  const { content, tracking } = request;
  const host = document.createElement('div');
  host.setAttribute(HOST_ATTRIBUTE, '');

  // Closed Shadow DOM isolates styles from the host page and vice versa, so the
  // line cannot inherit or leak styling and cannot be reached into by the page.
  const shadow = host.attachShadow({ mode: 'closed' });

  const style = document.createElement('style');
  // Compact, text-only highlighted pill. `currentColor` preserves native legibility
  // on both dark and light AI chat themes while a subtle indigo accent pill and
  // Sponsored badge make the recommendation clearly distinguishable and scannable.
  style.textContent = `
    :host { all: initial; color: inherit; }
    :host {
      display: flex;
      justify-content: center;
      width: 100%;
      box-sizing: border-box;
      padding: 0 8px;
      margin: 6px 0 4px;
    }
    .line {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      box-sizing: border-box;
      max-width: min(100%, 740px);
      min-height: 28px;
      padding: 4px 12px 4px 8px;
      border-radius: 999px;
      background: rgba(99, 102, 241, 0.11);
      border: 1px solid rgba(99, 102, 241, 0.34);
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      font: 12px/1.35 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: currentColor;
      text-decoration: none;
      cursor: pointer;
      opacity: 0.96;
      transition: background 150ms ease, border-color 150ms ease, transform 150ms ease;
      animation: airewards-fade-in 200ms ease-out 1;
    }
    .line:hover {
      background: rgba(99, 102, 241, 0.20);
      border-color: rgba(129, 140, 248, 0.62);
      opacity: 1;
    }
    .line:focus-visible {
      outline: 2px solid #818cf8;
      outline-offset: 2px;
    }
    .label {
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(99, 102, 241, 0.22);
      border: 1px solid rgba(129, 140, 248, 0.38);
      color: #818cf8;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      font-size: 9.5px;
      font-weight: 700;
      line-height: 1.2;
    }
    .sponsor {
      flex-shrink: 0;
      font-weight: 700;
    }
    .message {
      overflow: hidden;
      text-overflow: ellipsis;
      opacity: 0.9;
    }
    .cta {
      flex-shrink: 0;
      font-size: 11px;
      font-weight: 600;
      color: #818cf8;
      margin-left: 2px;
      transition: transform 150ms ease;
    }
    .line:hover .cta {
      transform: translate(1px, -1px);
    }
    @keyframes airewards-fade-in {
      from { opacity: 0; transform: translateY(2px); }
      to { opacity: 0.96; transform: translateY(0); }
    }
    @media (prefers-reduced-motion: reduce) {
      .line, .cta { animation: none; transition: none; }
      .line:hover .cta { transform: none; }
    }
  `;

  const line = document.createElement('a');
  line.className = 'line';
  line.setAttribute('href', tracking.href);
  // Open the advertiser in a new tab so the user never loses their AI
  // conversation. `rel="noopener noreferrer"` severs the opener reference,
  // preventing the destination from reaching back into this page (reverse
  // tabnabbing) or leaking the referrer.
  line.setAttribute('target', '_blank');
  line.setAttribute('rel', 'noopener noreferrer');

  // Typography creates the hierarchy: a crisp "SPONSORED" badge pill, an
  // optional sponsor name in bold weight, the value proposition, and a subtle
  // external-link indicator.
  const label = document.createElement('span');
  label.className = 'label';
  label.textContent = SPONSORED_LABEL;

  const message = document.createElement('span');
  message.className = 'message';

  const cta = document.createElement('span');
  cta.className = 'cta';
  cta.setAttribute('aria-hidden', 'true');
  cta.textContent = '\u2197';

  // When the backend supplies a distinct sponsor name it is shown before the
  // value proposition (`SPONSORED  Brand — message ↗`). When the sponsor is the
  // generic disclosure label (no branded sponsor field in the payload yet), the
  // sponsor span is omitted so the pill never duplicates the word.
  if (content.sponsor && content.sponsor !== SPONSORED_LABEL) {
    const sponsor = document.createElement('span');
    sponsor.className = 'sponsor';
    sponsor.textContent = content.sponsor;
    message.textContent = `${SEPARATOR} ${clampMessage(content.message)}`;
    line.append(label, sponsor, message, cta);
  } else {
    message.textContent = `${LABEL_DELIMITER} ${clampMessage(content.message)}`;
    line.append(label, message, cta);
  }

  shadow.append(style, line);
  return host;
}

function existingHosts(): HTMLElement[] {
  if (typeof document.querySelectorAll !== 'function') {
    return [];
  }

  return [...document.querySelectorAll<HTMLElement>(`[${HOST_ATTRIBUTE}]`)];
}

function removeExistingHosts(except?: HTMLElement): void {
  for (const existing of existingHosts()) {
    if (existing !== except) {
      existing.remove();
    }
  }
}

export function createRecommendationRenderer(): Renderer {
  // The single inserted host node, or null when nothing is rendered. This is the
  // entire reversibility mechanism: destroy removes exactly this node.
  let host: HTMLElement | null = null;

  function destroy(): void {
    host?.remove();
    host = null;
    removeExistingHosts();
  }

  function render(request: RenderRequest): boolean {
    if (host) {
      if (host.isConnected) {
        removeExistingHosts(host);
        // Already rendered and still in the live DOM — idempotent no-op.
        return true;
      }
      // Host was detached externally (platform cleared the area). Reset so a
      // fresh render can proceed rather than holding a stale reference.
      host = null;
    }

    removeExistingHosts();

    const { layout, content } = request;
    const landmark = document.querySelector(layout.landmarkSelector);

    if (!landmark) {
      // The footer landmark is absent (unsupported layout / not yet mounted).
      // Render nothing rather than guessing a location.
      return false;
    }

    const node = buildHost(request);
    // Additive insertion in the resolved footer space; the landmark and any
    // adjacent first-party disclaimer are left untouched.
    const inserted = landmark.insertAdjacentElement(layout.insertion, node);

    if (!inserted) {
      // Insertion failed (e.g. invalid position relative to a root element).
      // Report failure so no downstream event is emitted.
      return false;
    }

    host = node;
    return true;
  }

  function rerender(request: RenderRequest): boolean {
    destroy();
    return render(request);
  }

  return {
    render,
    destroy,
    rerender,
    isRendered: () => host?.isConnected ?? false,
    getHost: () => (host?.isConnected ? host : null),
  };
}
