"use client";

import * as React from "react";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Eye,
  Clock,
  MapPin,
  Monitor,
  Crosshair,
  Check,
  Copy,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CompanyGroup, PrivacyReportData, Severity } from "@/lib/types";
import { ShareCard } from "@/components/ShareCard";
import { nodeToPngBlob, copyBlobToClipboard, downloadBlob } from "@/lib/shareImage";

interface Props {
  report: PrivacyReportData;
  allowRemote: boolean;
  allowedHosts: Set<string>;
  onLoadCompany: (hosts: string[]) => void;
  onLoadAll: () => void;
  onBlockAll: () => void;
}

const SEVERITY: Record<
  Severity,
  { icon: React.ElementType; tone: string; bg: string }
> = {
  clean: { icon: ShieldCheck, tone: "text-success", bg: "bg-success/10" },
  some: { icon: ShieldAlert, tone: "text-amber-500", bg: "bg-amber-500/10" },
  aggressive: { icon: ShieldX, tone: "text-destructive", bg: "bg-destructive/10" },
};

function verdictText(r: PrivacyReportData): { title: string; body: string } {
  if (r.severity === "clean") {
    return {
      title: "No trackers found",
      body:
        r.blockedCount > 0
          ? `This email respects your privacy. ${r.blockedCount} remote ${
              r.blockedCount === 1 ? "resource was" : "resources were"
            } blocked, but none were trackers.`
          : "This email respects your privacy — it made no attempt to load remote content.",
    };
  }
  const parties = `${r.companyCount} ${r.companyCount === 1 ? "third party" : "third parties"}`;
  const trackers = `${r.trackerCount} ${r.trackerCount === 1 ? "tracker" : "trackers"}`;
  if (r.severity === "aggressive") {
    return {
      title: `${trackers} from ${r.companyCount} companies`,
      body: `This is an aggressively tracked email. It tried to contact ${parties} the moment you opened it — Airlock blocked every one.`,
    };
  }
  return {
    title: `${trackers} blocked`,
    body: `This email tried to contact ${parties} the moment you opened it. Airlock blocked ${
      r.trackerCount === 1 ? "it" : "them all"
    } — nothing was loaded.`,
  };
}

function Tile({ n, label }: { n: number; label: string }) {
  return (
    <div className="bg-card px-4 py-3">
      <div className="font-mono text-2xl font-semibold tracking-tight">{n}</div>
      <div className="mt-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
    </div>
  );
}

function LeakList() {
  const items: [React.ElementType, string][] = [
    [Eye, "Whether & when you opened it"],
    [Clock, "How often you re-opened it"],
    [MapPin, "Your IP → rough location"],
    [Monitor, "Your device & email app"],
  ];
  return (
    <div className="border-y border-border px-4 py-3">
      <div className="mb-2.5 text-[11px] uppercase tracking-wide text-muted-foreground">
        What this email tried to learn
      </div>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.map(([Icon, text]) => (
          <li key={text} className="flex items-start gap-2 text-xs text-muted-foreground">
            <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

function GroupRow({
  group,
  allowRemote,
  allowedHosts,
  onLoadContent,
}: {
  group: CompanyGroup;
  allowRemote: boolean;
  allowedHosts: Set<string>;
  onLoadContent: (hosts: string[]) => void;
}) {
  const contentRes = group.resources.filter((r) => !r.isTracker);
  const trackerRes = group.resources.filter((r) => r.isTracker);
  const hasContent = contentRes.length > 0;
  const hasTracker = trackerRes.length > 0;
  const contentLoaded =
    hasContent && (allowRemote || group.hosts.every((h) => allowedHosts.has(h)));

  const contentSample = contentRes[0];
  const contentExtra = contentRes.length - 1;
  const trackerSample = trackerRes[0];

  return (
    <div className="border-b border-border px-4 py-3 last:border-b-0">
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background font-mono text-xs font-semibold text-muted-foreground">
          {group.company.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-semibold">{group.company}</span>
            <span className="rounded border border-border px-1.5 py-px font-mono text-[10.5px] text-muted-foreground">
              {group.category}
            </span>
          </div>

          {/* Content images (safe to load) */}
          {hasContent && (
            <div className="mt-1 truncate font-mono text-[11px] text-muted-foreground/80">
              {contentSample?.url}
              {contentExtra > 0 && (
                <span className="text-muted-foreground/60">{`  +${contentExtra} more`}</span>
              )}
            </div>
          )}

          {/* Trackers (kept blocked) */}
          {hasTracker && (
            <div className="mt-1.5 rounded-md bg-muted/40 px-2 py-1.5">
              <div className="flex items-center gap-1.5 text-[11px] text-destructive">
                <Crosshair className="h-3 w-3" />
                {trackerRes.length} tracking {trackerRes.length === 1 ? "pixel" : "pixels"} blocked
              </div>
              <div className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground/60">
                {trackerSample?.url}
              </div>
            </div>
          )}
        </div>

        {hasContent && (
          <div className="shrink-0">
            {contentLoaded ? (
              <span className="inline-flex items-center gap-1 text-xs text-success">
                <Check className="h-3.5 w-3.5" /> Loaded
              </span>
            ) : (
              <Button
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-xs"
                onClick={() => onLoadContent(group.hosts)}
              >
                Load
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function PrivacyReport({
  report,
  allowRemote,
  allowedHosts,
  onLoadCompany,
  onLoadAll,
  onBlockAll,
}: Props) {
  const { icon: Icon, tone, bg } = SEVERITY[report.severity];
  const { title, body } = verdictText(report);

  const cardRef = React.useRef<HTMLDivElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const shareImage = async (mode: "copy" | "download") => {
    if (!cardRef.current || busy) return;
    setBusy(true);
    try {
      const blob = await nodeToPngBlob(cardRef.current);
      if (mode === "copy") {
        const ok = await copyBlobToClipboard(blob);
        if (ok) {
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } else {
          // Clipboard images unsupported (e.g. Firefox) — fall back to download.
          downloadBlob(blob, "airlock-report.png");
        }
      } else {
        downloadBlob(blob, "airlock-report.png");
      }
    } catch {
      /* rendering failed — no-op */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-fade-in overflow-hidden rounded-xl border border-border bg-background">
      {/* verdict */}
      <div className="flex gap-3 border-b border-border p-4">
        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", bg, tone)}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-[15px] font-semibold leading-tight">{title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{body}</p>
        </div>
      </div>

      {/* tiles */}
      {report.blockedCount > 0 && (
        <div className="grid grid-cols-3 gap-px bg-border">
          <Tile n={report.trackerCount} label="Trackers" />
          <Tile n={report.companyCount} label="Companies" />
          <Tile n={report.pixelCount} label={report.pixelCount === 1 ? "Pixel" : "Pixels"} />
        </div>
      )}

      {/* leak explainer */}
      {report.trackerCount > 0 && <LeakList />}

      {/* grouped list */}
      {report.groups.length > 0 && (
        <div>
          {report.groups.map((g) => (
            <GroupRow
              key={g.company}
              group={g}
              allowRemote={allowRemote}
              allowedHosts={allowedHosts}
              onLoadContent={onLoadCompany}
            />
          ))}
        </div>
      )}

      {/* footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border p-3">
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5 text-success" />
          Offline · loading images keeps trackers blocked
        </span>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs"
            onClick={() => shareImage("copy")}
            disabled={busy}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : busy ? "Rendering…" : "Share image"}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            title="Download PNG"
            onClick={() => shareImage("download")}
            disabled={busy}
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
          {report.blockedCount > 0 &&
            (allowRemote ? (
              <Button variant="outline" size="sm" className="text-xs" onClick={onBlockAll}>
                Block all
              </Button>
            ) : (
              <Button size="sm" className="text-xs" onClick={onLoadAll}>
                Load images
              </Button>
            ))}
        </div>
      </div>

      {/* Off-screen card, rendered only so it can be rasterized to a PNG. */}
      <div
        aria-hidden
        style={{ position: "fixed", left: -99999, top: 0, pointerEvents: "none", zIndex: -1 }}
      >
        <ShareCard report={report} ref={cardRef} />
      </div>
    </div>
  );
}
