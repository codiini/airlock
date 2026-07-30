"use client";

import * as React from "react";
import { Paperclip, Code2, Eye, ImageOff, Image as ImageIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { sanitizeEmailHtml } from "@/lib/sanitize";
import { cn, formatBytes } from "@/lib/utils";
import type { EmailAddress, ParsedEmail } from "@/lib/types";
import { RawSourceView } from "@/components/RawSourceView";

function fmtAddr(a: EmailAddress): string {
  if (a.name && a.address) return `${a.name} <${a.address}>`;
  return a.address ?? a.name ?? "(unknown)";
}

function AddressRow({ label, list }: { label: string; list: EmailAddress[] }) {
  if (list.length === 0) return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="w-12 shrink-0 text-muted-foreground">{label}</span>
      <span className="text-foreground">{list.map(fmtAddr).join(", ")}</span>
    </div>
  );
}

/** Replace `cid:` references with data URLs built from inline attachments. */
function resolveInlineImages(html: string, email: ParsedEmail): string {
  const map = new Map<string, string>();
  for (const att of email.attachments) {
    if (att.content_id && att.data_base64 && att.content_type) {
      const cid = att.content_id.replace(/^<|>$/g, "");
      map.set(cid, `data:${att.content_type};base64,${att.data_base64}`);
    }
  }
  if (map.size === 0) return html;
  return html.replace(/(["'])cid:([^"']+)\1/gi, (whole, q, cid) => {
    const url = map.get(String(cid).replace(/^<|>$/g, ""));
    return url ? `${q}${url}${q}` : whole;
  });
}

export function EmailReader({
  email,
  rawText,
  fileName,
}: {
  email: ParsedEmail;
  rawText: string;
  fileName: string;
}) {
  const [allowRemote, setAllowRemote] = React.useState(false);
  const [showSource, setShowSource] = React.useState(false);

  const { srcDoc, blockedRemoteCount } = React.useMemo(() => {
    const base =
      email.html_body ??
      `<pre style="white-space:pre-wrap;font-family:inherit;margin:0">${
        (email.text_body ?? "(no body)")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
      }</pre>`;

    const withInline = resolveInlineImages(base, email);
    const { html, blockedRemoteCount } = sanitizeEmailHtml(withInline, { allowRemote });

    // Defense in depth: an explicit per-frame CSP. When remote content is NOT
    // allowed, `img-src` excludes `https:`, so even if a remote URL slipped past
    // the sanitizer it still can't load. When the user opts in, we widen it to
    // `https:` so images (and CSS background images) render. Scripts can never
    // run regardless — the iframe's `sandbox=""` already forbids them.
    const imgRule = allowRemote
      ? "img-src 'self' data: blob: https:"
      : "img-src 'self' data: blob:";
    const frameCsp = `<meta http-equiv="Content-Security-Policy" content="${imgRule}">`;

    // The iframe is sandboxed (no scripts, no same-origin) — layer two of the
    // defense. Styling here only affects the isolated document.
    const doc = `<!doctype html><html><head><meta charset="utf-8">
${frameCsp}
<base target="_blank">
<style>
  :root { color-scheme: light dark; }
  html,body { margin:0; padding:16px; font: 14px/1.6 -apple-system, system-ui, sans-serif; color:#171717; background:#fff; word-break:break-word; }
  img { max-width:100%; height:auto; }
  a { color:#0070f3; }
  [data-blocked-remote] { outline:1px dashed #ccc; min-width:24px; min-height:24px; display:inline-block; }
</style></head><body>${html}</body></html>`;

    return { srcDoc: doc, blockedRemoteCount };
  }, [email, allowRemote]);

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-in space-y-4">
      <Card>
        <CardContent className="space-y-3 p-6">
          <div className="flex items-start justify-between gap-4">
            <h1 className="text-lg font-semibold leading-snug">
              {email.subject || "(no subject)"}
            </h1>
            <span className="shrink-0 whitespace-nowrap font-mono text-xs text-muted-foreground">
              {email.date ? new Date(email.date).toLocaleString() : ""}
            </span>
          </div>

          <div className="space-y-1 border-t border-border pt-3">
            <AddressRow label="From" list={email.from} />
            <AddressRow label="To" list={email.to} />
            <AddressRow label="Cc" list={email.cc} />
            <AddressRow label="Reply" list={email.reply_to} />
          </div>

          {email.warnings.length > 0 && (
            <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {email.warnings.join(" · ")}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Privacy / controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {blockedRemoteCount > 0 && !allowRemote ? (
            <Badge variant="secondary" className="gap-1.5">
              <ImageOff className="h-3.5 w-3.5" />
              {blockedRemoteCount} remote {blockedRemoteCount === 1 ? "resource" : "resources"} blocked
            </Badge>
          ) : allowRemote ? (
            <Badge variant="outline" className="gap-1.5">
              <ImageIcon className="h-3.5 w-3.5" />
              Remote content loaded
            </Badge>
          ) : (
            <Badge variant="success" className="gap-1.5">No trackers found</Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {blockedRemoteCount > 0 && (
            <Button variant="outline" size="sm" onClick={() => setAllowRemote((v) => !v)}>
              {allowRemote ? "Block remote content" : "Load remote content"}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setShowSource((v) => !v)}>
            {showSource ? <Eye /> : <Code2 />}
            {showSource ? "Rendered" : "Source"}
          </Button>
        </div>
      </div>

      {/* Body */}
      {showSource ? (
        <RawSourceView rawText={rawText} email={email} />
      ) : (
        <Card className="overflow-hidden">
          <iframe
            title="Email body"
            sandbox=""
            srcDoc={srcDoc}
            className="h-[65vh] w-full border-0 bg-white"
          />
        </Card>
      )}

      {/* Attachments */}
      {email.attachments.filter((a) => !a.is_inline).length > 0 && (
        <Card>
          <CardContent className="p-4">
            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Attachments
            </p>
            <div className="flex flex-wrap gap-2">
              {email.attachments
                .filter((a) => !a.is_inline)
                .map((att, i) => {
                  const href =
                    att.data_base64 && att.content_type
                      ? `data:${att.content_type};base64,${att.data_base64}`
                      : undefined;
                  return (
                    <a
                      key={i}
                      href={href}
                      download={att.filename ?? `attachment-${i}`}
                      className={cn(
                        "flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm transition-colors hover:bg-accent",
                        !href && "pointer-events-none opacity-60"
                      )}
                    >
                      <Paperclip className="h-4 w-4 text-muted-foreground" />
                      <span className="max-w-[200px] truncate">
                        {att.filename ?? "unnamed"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatBytes(att.size)}
                      </span>
                    </a>
                  );
                })}
            </div>
          </CardContent>
        </Card>
      )}

      <p className="text-center font-mono text-xs text-muted-foreground">{fileName}</p>
    </div>
  );
}
