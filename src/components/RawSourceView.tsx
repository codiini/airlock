"use client";

import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { ParsedEmail } from "@/lib/types";

/** Splits raw RFC 822 into the header block and the rest, for a headers-only view. */
function splitHeaders(raw: string): { headers: string; body: string } {
  const idx = raw.search(/\r?\n\r?\n/);
  if (idx === -1) return { headers: raw, body: "" };
  const sepLen = raw[idx] === "\r" ? 4 : 2;
  return { headers: raw.slice(0, idx), body: raw.slice(idx + sepLen) };
}

export function RawSourceView({
  rawText,
  email,
}: {
  rawText: string;
  email: ParsedEmail;
}) {
  const [tab, setTab] = React.useState<"headers" | "source" | "threading">("headers");
  const { headers } = React.useMemo(() => splitHeaders(rawText), [rawText]);

  return (
    <Card>
      <div className="flex gap-1 border-b border-border p-2">
        {(["headers", "source", "threading"] as const).map((t) => (
          <Button
            key={t}
            size="sm"
            variant={tab === t ? "secondary" : "ghost"}
            onClick={() => setTab(t)}
            className="capitalize"
          >
            {t}
          </Button>
        ))}
      </div>
      <CardContent className="p-0">
        {tab === "threading" ? (
          <div className="space-y-2 p-4 font-mono text-xs">
            <Field label="Message-ID" value={email.message_id ?? "—"} />
            <Field label="In-Reply-To" value={email.in_reply_to.join(", ") || "—"} />
            <Field label="References" value={email.references.join(", ") || "—"} />
            <p className="pt-2 text-muted-foreground">
              These headers drive conversation threading in the batch/archive view (Phase 3).
            </p>
          </div>
        ) : (
          <pre className="scrollbar-thin max-h-[65vh] overflow-auto p-4 font-mono text-xs leading-relaxed">
            {tab === "headers" ? headers : rawText}
          </pre>
        )}
      </CardContent>
    </Card>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-2">
      <span className="w-24 shrink-0 text-muted-foreground">{label}</span>
      <span className="break-all">{value}</span>
    </div>
  );
}
