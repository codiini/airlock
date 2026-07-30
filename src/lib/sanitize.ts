import DOMPurify from "dompurify";

/**
 * Email HTML is hostile by default: scripts, tracking pixels, remote CSS.
 * We defend in three layers — this is layer one (content sanitization).
 * Layers two and three are the sandboxed iframe and the page CSP.
 *
 * Beyond stripping remote resource references so opening an email never
 * "phones home", we KEEP `<style>` blocks (for rendering fidelity) but run
 * their CSS through `sanitizeCss` — removing `@import` and neutralizing remote
 * `url(...)`. The caller can opt back in to remote content via `allowRemote`.
 */

const REMOTE_URL = /^(https?:)?\/\//i;

// Attributes that can trigger a network fetch when rendered.
const REMOTE_ATTRS = ["src", "srcset", "background", "poster"];

export interface SanitizeResult {
  html: string;
  /** How many remote resources we neutralized (drives the "N trackers blocked" UI). */
  blockedRemoteCount: number;
}

/**
 * Sanitize a block of CSS text (from a `<style>` element or a `style=""`
 * attribute). Returns cleaned CSS plus a count of remote resources removed.
 *
 * - `@import` is always removed (it fetches a remote stylesheet).
 * - `expression(...)` (legacy IE script-in-CSS) is always removed.
 * - Remote `url(...)` is replaced with `none` unless `allowRemote` is set.
 *   `data:` URLs are always kept (inline, no network); `cid:` is dropped
 *   (won't resolve inside CSS).
 */
export function sanitizeCss(
  css: string,
  allowRemote: boolean
): { css: string; blocked: number } {
  let blocked = 0;

  // Remove @import rules entirely — remote stylesheet fetch vector.
  css = css.replace(/@import\b[^;]*;?/gi, () => {
    blocked++;
    return "";
  });

  // Remove legacy CSS expression() (script execution in old IE).
  css = css.replace(/expression\s*\([^)]*\)/gi, "");

  // Neutralize remote url(...) references.
  css = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (whole, _q, url) => {
    const u = String(url).trim();
    if (/^data:/i.test(u)) return whole; // inline, safe
    if (/^cid:/i.test(u)) return "none"; // won't resolve in CSS
    if (REMOTE_URL.test(u)) {
      if (allowRemote) return whole;
      blocked++;
      return "none";
    }
    return whole;
  });

  return { css, blocked };
}

export function sanitizeEmailHtml(
  rawHtml: string,
  opts: { allowRemote?: boolean } = {}
): SanitizeResult {
  const { allowRemote = false } = opts;
  let blockedRemoteCount = 0;

  // Client-only: the default DOMPurify instance is already bound to `window`.
  const purifier = DOMPurify;

  const hook = (node: Element) => {
    // Remote resource attributes (img src, srcset, background, poster).
    if (!allowRemote) {
      for (const attr of REMOTE_ATTRS) {
        const val = node.getAttribute?.(attr);
        if (val && REMOTE_URL.test(val.trim())) {
          node.removeAttribute(attr);
          node.setAttribute("data-blocked-remote", "true");
          blockedRemoteCount++;
        }
      }
    }

    // Inline style="" — run through the shared CSS sanitizer.
    const style = node.getAttribute?.("style");
    if (style && (/url\(/i.test(style) || /@import/i.test(style))) {
      const { css, blocked } = sanitizeCss(style, allowRemote);
      node.setAttribute("style", css);
      blockedRemoteCount += blocked;
    }
  };

  purifier.addHook("afterSanitizeAttributes", hook);

  const clean = purifier.sanitize(rawHtml, {
    // NOTE: `style` is intentionally NOT forbidden — we keep embedded CSS for
    // fidelity and sanitize its contents below. `link` stays forbidden because
    // a remote stylesheet can't be sanitized without fetching it.
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "link", "meta", "base"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "ping", "formaction"],
    ADD_ATTR: ["target"],
    // Keep <style> blocks that appear at the top of the fragment. Without this,
    // DOMPurify drops a leading <style> as an mXSS precaution; scripts are still
    // removed via FORBID_TAGS regardless.
    FORCE_BODY: true,
    WHOLE_DOCUMENT: false,
    RETURN_TRUSTED_TYPE: false,
  });

  purifier.removeHook("afterSanitizeAttributes");

  // Sanitize the CSS inside any surviving <style> blocks.
  const html = String(clean).replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
    (_m, open: string, cssBody: string, close: string) => {
      const { css, blocked } = sanitizeCss(cssBody, allowRemote);
      blockedRemoteCount += blocked;
      return `${open}${css}${close}`;
    }
  );

  return { html, blockedRemoteCount };
}
