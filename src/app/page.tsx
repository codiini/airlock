"use client";

import * as React from "react";
import { Mail, Github, RotateCcw } from "lucide-react";
import { DropZone } from "@/components/DropZone";
import { EmailReader } from "@/components/EmailReader";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import type { ParsedEmail } from "@/lib/types";

interface Loaded {
  email: ParsedEmail;
  rawText: string;
  fileName: string;
}

export default function Home() {
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            <span className="font-semibold tracking-tight">Airlock</span>
            <span className="ml-1 rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
              local · private
            </span>
          </div>
          <div className="flex items-center gap-1">
            {loaded && (
              <Button variant="ghost" size="sm" onClick={() => setLoaded(null)}>
                <RotateCcw /> New
              </Button>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container flex-1 py-10">
        {loaded ? (
          <EmailReader
            email={loaded.email}
            rawText={loaded.rawText}
            fileName={loaded.fileName}
          />
        ) : (
          <div className="mx-auto max-w-2xl space-y-10 pt-8">
            <div className="space-y-3 text-center">
              <h1 className="text-3xl font-semibold tracking-tight">
                Read any email, privately.
              </h1>
              <p className="text-balance text-muted-foreground">
                Drop an <code className="font-mono text-sm">.eml</code> file to view it. Parsing
                happens entirely in your browser with a Rust/WebAssembly engine — no server, no
                upload, no tracking.
              </p>
            </div>
            <DropZone
              onParsed={(email, rawText, fileName) => setLoaded({ email, rawText, fileName })}
            />
          </div>
        )}
      </main>

      <footer className="border-t border-border">
        <div className="container flex h-14 items-center justify-between text-xs text-muted-foreground">
          <span>Runs offline. Your emails never leave this device.</span>
          <a
            className="flex items-center gap-1.5 hover:text-foreground"
            href="https://github.com/codiini"
            target="_blank"
            rel="noreferrer"
          >
            <Github className="h-3.5 w-3.5" /> Source
          </a>
        </div>
      </footer>
    </div>
  );
}
