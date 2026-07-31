"use client";

import * as React from "react";
import {
  Paperclip,
  Code2,
  Eye,
  AlignLeft,
  ChevronDown,
  FileDown,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { sanitizeEmailHtml } from "@/lib/sanitize";
import { buildPrivacyReport } from "@/lib/trackers";
import { exportEmailPdf } from "@/lib/exportPdf";
import { cn, formatBytes } from "@/lib/utils";
import type { EmailAddress, ParsedEmail } from "@/lib/types";
import { RawSourceView } from "@/components/RawSourceView";
import { PrivacyReport } from "@/components/PrivacyReport";

function fmtAddr(a: EmailAddress): string {
  if (a.name && a.address) return `${a.name} <${a.address}>`;
  return a.address ?? a.name ?? "(unknown)";
}

function AddressRow({ label, list }: { label: string; list: EmailAddress[] }) {
  if (list.length === 0) return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="w-12 shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 break-all text-foreground">{list.map(fmtAddr).join(", ")}</span>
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
  const [allowedHosts, setAllowedHosts] = React.useState<Set<string>>(() => new Set());
  const [view, setView] = React.useState<"rendered" | "text" | "source">("rendered");
  const [showReport, setShowReport] = React.useState(false);

  // Reset load choices and view when a different email is opened.
  React.useEffect(() => {
    setAllowRemote(false);
    setAllowedHosts(new Set());
    setShowReport(false);
    setView("rendered");
  }, [email]);

  // The email body as HTML, with inline (cid:) images resolved.
  const baseHtml = React.useMemo(() => {
    const base =
      email.html_body ??
      `<pre style="white-space:pre-wrap;font-family:inherit;margin:0">${
        (email.text_body ?? "(no body)")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
      }</pre>`;
    return resolveInlineImages(base, email);
  }, [email]);

  // Stable full scan (everything blocked) → the privacy report. Independent of
  // the user's load choices, so the report always reflects the real email.
  const report = React.useMemo(() => {
    const { blocked } = sanitizeEmailHtml(baseHtml, { allowRemote: false });
    const addr = email.from[0]?.address ?? "";
    const at = addr.lastIndexOf("@");
    const senderDomain = at >= 0 ? addr.slice(at + 1) : undefined;
    return buildPrivacyReport(blocked, { senderDomain });
  }, [baseHtml, email]);

  // Every classified tracker stays blocked on render unless force-allowed.
  const trackerUrls = React.useMemo(
    () => new Set(report.resources.filter((r) => r.isTracker).map((r) => r.url)),
    [report]
  );

  // Render pass — loads content the user allowed, but keeps trackers blocked.
  // Returns both the sandboxed srcDoc (for the iframe) and the raw sanitized
  // body (reused for the PDF export).
  const rendered = React.useMemo(() => {
    const { html } = sanitizeEmailHtml(baseHtml, {
      allowRemote,
      allowedHosts,
      blockUrls: trackerUrls,
    });

    // Per-frame CSP (defense in depth). img-src is widened to exactly what the
    // user allowed: everything (https:) or only the opted-in content hosts.
    const imgHosts = allowRemote
      ? ["https:"]
      : Array.from(allowedHosts).map((h) => `https://${h}`);
    const imgRule = `img-src 'self' data: blob:${
      imgHosts.length ? " " + imgHosts.join(" ") : ""
    }`;
    const frameCsp = `<meta http-equiv="Content-Security-Policy" content="${imgRule}">`;

    // The iframe is sandboxed (no scripts, no same-origin) — layer two.
    const srcDoc = `<!doctype html><html><head><meta charset="utf-8">
${frameCsp}
<base target="_blank">
<style>
  :root { color-scheme: light dark; }
  html,body { margin:0; padding:16px; font: 14px/1.6 -apple-system, system-ui, sans-serif; color:#171717; background:#fff; word-break:break-word; }
  img { max-width:100%; height:auto; }
  a { color:#0070f3; }
  [data-blocked-remote] { outline:1px dashed #ccc; min-width:24px; min-height:24px; display:inline-block; }
</style></head><body>${html}</body></html>`;

    return { srcDoc, bodyHtml: html };
  }, [baseHtml, allowRemote, allowedHosts, trackerUrls]);

  const loadCompany = (hosts: string[]) =>
    setAllowedHosts((prev) => new Set([...prev, ...hosts]));
  const loadAll = () => setAllowRemote(true);
  const blockAll = () => {
    setAllowRemote(false);
    setAllowedHosts(new Set());
  };
  const handleExportPdf = () => exportEmailPdf(email, rendered.bodyHtml);

  const sev = report.severity;
  const BadgeIcon = sev === "clean" ? ShieldCheck : sev === "some" ? ShieldAlert : ShieldX;
  const badgeTone =
    sev === "clean" ? "text-success" : sev === "some" ? "text-amber-500" : "text-destructive";
  const badgeLabel =
    report.trackerCount > 0
      ? `${report.trackerCount} tracker${report.trackerCount === 1 ? "" : "s"} blocked`
      : report.blockedCount > 0
        ? `${report.blockedCount} remote blocked`
        : "No trackers";

  return (
    <div className="mx-auto w-full max-w-3xl animate-fade-in space-y-4">
      <Card>
        <CardContent className="space-y-3 p-6">
          <div className="flex items-start justify-between gap-4">
            <h1 className="min-w-0 break-words text-lg font-semibold leading-snug">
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
        <button
          type="button"
          onClick={() => setShowReport((v) => !v)}
          aria-expanded={showReport}
          className={cn(
            "inline-flex items-center gap-2 rounded-full border border-border py-1.5 pl-3 pr-2.5 text-sm font-medium transition-colors hover:bg-accent",
            badgeTone
          )}
        >
          <BadgeIcon className="h-4 w-4 shrink-0" />
          <span className="leading-none text-foreground">{badgeLabel}</span>
          <span className="h-3.5 w-px bg-border" aria-hidden="true" />
          <span className="inline-flex items-center gap-0.5 text-xs font-normal leading-none text-muted-foreground">
            {showReport ? "Hide" : "Details"}
            <ChevronDown
              className={cn("h-3.5 w-3.5 transition-transform", showReport && "rotate-180")}
            />
          </span>
        </button>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportPdf}>
            <FileDown />
            PDF
          </Button>
          <div className="inline-flex items-center rounded-md border border-border p-0.5">
          {(
            [
              ["rendered", "Rendered", Eye],
              ["text", "Text", AlignLeft],
              ["source", "Source", Code2],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              aria-pressed={view === key}
              className={cn(
                "inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition-colors",
                view === key
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
          </div>
        </div>
      </div>

      {showReport && (
        <PrivacyReport
          report={report}
          allowRemote={allowRemote}
          allowedHosts={allowedHosts}
          onLoadCompany={loadCompany}
          onLoadAll={loadAll}
          onBlockAll={blockAll}
        />
      )}

      {/* Body */}
      {view === "source" ? (
        <RawSourceView rawText={rawText} email={email} />
      ) : view === "text" ? (
        <Card>
          <CardContent className="p-0">
            {email.text_body ? (
              // React escapes text content, so the plain-text part renders inertly.
              <pre className="scrollbar-thin max-h-[65vh] overflow-auto whitespace-pre-wrap px-5 py-4 font-mono text-[13px] leading-relaxed text-foreground">
                {email.text_body}
              </pre>
            ) : (
              <div className="px-6 py-16 text-center text-sm text-muted-foreground">
                This email has no plain-text version — only an HTML body was included.
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <iframe
            title="Email body"
            sandbox=""
            srcDoc={rendered.srcDoc}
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
