import DOMPurify from "dompurify";
import { hostOf } from "@/lib/trackers";
import type { RawBlocked, ResourceSource } from "@/lib/types";

/**
 * Email HTML is hostile by default: scripts, tracking pixels, remote CSS.
 * We defend in three layers — this is layer one (content sanitization).
 * Layers two and three are the sandboxed iframe and the page CSP.
 *
 * Blocking is decided per resource:
 *   1. `forceAllowUrls` — always keep (user clicked "load anyway").
 *   2. `blockUrls` — always block, even if the host/allowRemote would allow it
 *      (this is how "load a sender's images but keep blocking its trackers"
 *      works — the tracker URLs go here).
 *   3. otherwise: allowed if allowRemote, or the host is in `allowedHosts`.
 *
 * Every stripped remote reference is recorded in `blocked` so the tracker
 * exposé can report exactly what was stopped.
 */

const REMOTE_URL = /^(https?:)?\/\//i;

const REMOTE_ATTRS: { attr: string; source: ResourceSource }[] = [
  { attr: "src", source: "src" },
  { attr: "srcset", source: "srcset" },
  { attr: "background", source: "background" },
  { attr: "poster", source: "poster" },
];

interface BlockCtx {
  allowRemote: boolean;
  allowedHosts: Set<string>;
  blockUrls: Set<string>;
  forceAllowUrls: Set<string>;
}

export interface SanitizeOptions {
  allowRemote?: boolean;
  /** Hosts the user chose to load (lowercased, no leading www). */
  allowedHosts?: Set<string>;
  /** URLs to keep blocked regardless of host/allowRemote (e.g. trackers). */
  blockUrls?: Set<string>;
  /** URLs to always allow, overriding `blockUrls` (per-resource override). */
  forceAllowUrls?: Set<string>;
}

export interface SanitizeResult {
  html: string;
  blockedRemoteCount: number;
  blocked: RawBlocked[];
}

function decideBlocked(url: string, ctx: BlockCtx): boolean {
  if (!REMOTE_URL.test(url.trim())) return false; // not remote
  if (ctx.forceAllowUrls.has(url)) return false; // explicit keep
  if (ctx.blockUrls.has(url)) return true; // always-block (tracker)
  if (ctx.allowRemote) return false;
  return !ctx.allowedHosts.has(hostOf(url));
}

function firstSrcsetUrl(srcset: string): string {
  return srcset.split(",")[0]?.trim().split(/\s+/)[0] ?? srcset;
}

export function sanitizeCss(css: string, ctx: BlockCtx): { css: string; blocked: RawBlocked[] } {
  const blocked: RawBlocked[] = [];

  css = css.replace(/@import\b[^;]*;?/gi, (m) => {
    const urlMatch = m.match(/url\(\s*['"]?([^'")]+)/i) ?? m.match(/@import\s+['"]([^'"]+)/i);
    const url = urlMatch?.[1] ?? "";
    if (url && decideBlocked(url, ctx)) blocked.push({ url, source: "import" });
    return ""; // remote stylesheets can never be loaded here regardless
  });

  css = css.replace(/expression\s*\([^)]*\)/gi, "");

  css = css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (whole, _q, url) => {
    const u = String(url).trim();
    if (/^data:/i.test(u)) return whole;
    if (/^cid:/i.test(u)) return "none";
    if (REMOTE_URL.test(u)) {
      if (decideBlocked(u, ctx)) {
        blocked.push({ url: u, source: "style" });
        return "none";
      }
      return whole;
    }
    return whole;
  });

  return { css, blocked };
}

export function sanitizeEmailHtml(
  rawHtml: string,
  opts: SanitizeOptions = {}
): SanitizeResult {
  const ctx: BlockCtx = {
    allowRemote: opts.allowRemote ?? false,
    allowedHosts: opts.allowedHosts ?? new Set<string>(),
    blockUrls: opts.blockUrls ?? new Set<string>(),
    forceAllowUrls: opts.forceAllowUrls ?? new Set<string>(),
  };
  const blocked: RawBlocked[] = [];

  const purifier = DOMPurify;

  const hook = (node: Element) => {
    const styleAttr = node.getAttribute?.("style") ?? "";
    const hidden =
      /display\s*:\s*none|visibility\s*:\s*hidden/i.test(styleAttr) ||
      /(?:^|;)\s*(?:width|height)\s*:\s*[01]px/i.test(styleAttr);

    for (const { attr, source } of REMOTE_ATTRS) {
      const val = node.getAttribute?.(attr);
      if (!val) continue;
      const probe = attr === "srcset" ? firstSrcsetUrl(val) : val;
      if (decideBlocked(probe, ctx)) {
        node.removeAttribute(attr);
        node.setAttribute("data-blocked-remote", "true");
        blocked.push({
          url: probe,
          source,
          width: node.getAttribute?.("width"),
          height: node.getAttribute?.("height"),
          hidden,
        });
      }
    }

    if (styleAttr && (/url\(/i.test(styleAttr) || /@import/i.test(styleAttr))) {
      const res = sanitizeCss(styleAttr, ctx);
      node.setAttribute("style", res.css);
      blocked.push(...res.blocked);
    }
  };

  purifier.addHook("afterSanitizeAttributes", hook);

  const clean = purifier.sanitize(rawHtml, {
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form", "link", "meta", "base"],
    FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "ping", "formaction"],
    ADD_ATTR: ["target"],
    FORCE_BODY: true,
    WHOLE_DOCUMENT: false,
    RETURN_TRUSTED_TYPE: false,
  });

  const html = String(clean).replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
    (_m, open: string, cssBody: string, close: string) => {
      const res = sanitizeCss(cssBody, ctx);
      blocked.push(...res.blocked);
      return `${open}${res.css}${close}`;
    }
  );

  purifier.removeHook("afterSanitizeAttributes");

  return { html, blockedRemoteCount: blocked.length, blocked };
}
