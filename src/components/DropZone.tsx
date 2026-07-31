"use client";

import * as React from "react";
import { Upload, Loader2, ShieldCheck } from "lucide-react";
import { cn, formatBytes } from "@/lib/utils";
import { getParserClient } from "@/lib/parserClient";
import type { ParsedEmail } from "@/lib/types";

interface DropZoneProps {
  onParsed: (email: ParsedEmail, rawText: string, fileName: string) => void;
}

export function DropZone({ onParsed }: DropZoneProps) {
  const [dragging, setDragging] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleFile = React.useCallback(
    async (file: File) => {
      setError(null);
      setBusy(true);
      try {
        const rawText = await file.text();
        const buffer = await file.arrayBuffer();
        const email = await getParserClient().parse(buffer, true);
        onParsed(email, rawText, file.name);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to parse email.");
      } finally {
        setBusy(false);
      }
    },
    [onParsed]
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const loadSample = React.useCallback(async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/samples/tracking-pixel-demo.eml");
      if (!res.ok) throw new Error("Sample not found");
      const buffer = await res.arrayBuffer();
      const rawText = new TextDecoder().decode(buffer);
      const email = await getParserClient().parse(buffer, true);
      onParsed(email, rawText, "tracking-pixel-demo.eml");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sample.");
    } finally {
      setBusy(false);
    }
  }, [onParsed]);

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "group flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-8 py-16 text-center transition-colors",
          dragging
            ? "border-foreground/40 bg-accent"
            : "border-border hover:border-foreground/30 hover:bg-accent/50"
        )}
      >
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card">
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Upload className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
        <p className="text-sm font-medium">
          {busy ? "Parsing…" : "Drop an .eml file, or click to browse"}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Parsed locally in your browser — nothing is uploaded.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".eml,message/rfc822"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = "";
          }}
        />
      </div>

      {error && (
        <p className="mt-3 text-center text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <p className="mt-4 text-center text-sm text-muted-foreground">
        No <code className="font-mono text-xs">.eml</code> handy?{" "}
        <button
          type="button"
          onClick={loadSample}
          disabled={busy}
          className="font-medium text-foreground underline underline-offset-2 hover:opacity-80 disabled:opacity-50"
        >
          Try a sample email
        </button>
      </p>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5" />
        Remote images and trackers are blocked by default.
      </p>
    </div>
  );
}
