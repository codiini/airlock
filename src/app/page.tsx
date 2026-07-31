"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Landing } from "@/components/Landing";
import { EmailReader } from "@/components/EmailReader";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import type { ParsedEmail } from "@/lib/types";

interface Loaded {
  email: ParsedEmail;
  rawText: string;
  fileName: string;
}

function HatchLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="7">
      <circle cx="50" cy="50" r="40" />
      <circle cx="50" cy="50" r="24" />
      <circle cx="50" cy="50" r="8" fill="currentColor" />
    </svg>
  );
}

export default function Home() {
  const [loaded, setLoaded] = React.useState<Loaded | null>(null);

  const onParsed = (email: ParsedEmail, rawText: string, fileName: string) =>
    setLoaded({ email, rawText, fileName });

  if (!loaded) {
    return <Landing onParsed={onParsed} />;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-background/80 backdrop-blur">
        <div className="container flex h-14 items-center justify-between">
          <button
            type="button"
            onClick={() => setLoaded(null)}
            className="flex items-center gap-2 font-semibold tracking-tight"
          >
            <HatchLogo size={18} />
            Airlock
          </button>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => setLoaded(null)}>
              <RotateCcw /> New
            </Button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="container flex-1 py-10">
        <EmailReader
          email={loaded.email}
          rawText={loaded.rawText}
          fileName={loaded.fileName}
        />
      </main>
    </div>
  );
}
