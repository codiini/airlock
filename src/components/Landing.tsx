"use client";

import * as React from "react";
import {
  ShieldCheck,
  Crosshair,
  FileText,
  AlignLeft,
  Zap,
  Code2,
  Github,
  Check,
  ChevronDown,
} from "lucide-react";
import { DropZone } from "@/components/DropZone";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FAQ } from "@/lib/content";
import type { ParsedEmail } from "@/lib/types";

const GITHUB_URL = "https://github.com/codiini/airlock";

function HatchLogo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="7">
      <circle cx="50" cy="50" r="40" />
      <circle cx="50" cy="50" r="24" />
      <circle cx="50" cy="50" r="8" fill="currentColor" />
    </svg>
  );
}

const BADGES = ["Blocks trackers", "Works offline", "No signup", "Export to PDF"];

const FEATURES: { icon: React.ElementType; title: string; body: string }[] = [
  {
    icon: ShieldCheck,
    title: "Private by design",
    body: "No upload, no server, no account. It physically can't send your email anywhere.",
  },
  {
    icon: Crosshair,
    title: "Tracker exposé",
    body: "See exactly who tried to track you — and keep their pixels blocked while images still load.",
  },
  {
    icon: FileText,
    title: "EML → PDF",
    body: "Export any email to a clean, selectable PDF in one click. All local, nothing uploaded.",
  },
  {
    icon: AlignLeft,
    title: "Rendered, text & source",
    body: "Read the HTML, the plain-text version, or the raw headers and MIME source.",
  },
  {
    icon: Zap,
    title: "Rust-powered parser",
    body: "A WebAssembly engine parses even messy, real-world MIME quickly and faithfully.",
  },
  {
    icon: Code2,
    title: "Open source",
    body: "Every line is auditable. Don't trust the privacy claim — verify it yourself.",
  },
];

const STEPS = [
  { n: "01", title: "Drop your file", body: "Drag in a single .eml, or a whole folder to browse an archive." },
  { n: "02", title: "Read it safely", body: "Rendered in a sandbox with trackers and remote content blocked by default." },
  { n: "03", title: "Nothing leaves", body: "A Rust engine parses it all locally. Unplug your network and it still works." },
];

export function Landing({
  onParsed,
}: {
  onParsed: (email: ParsedEmail, rawText: string, fileName: string) => void;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* NAV */}
      <nav className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur">
        <div className="container flex h-14 items-center justify-between">
          <div className="flex items-center gap-2 font-semibold tracking-tight">
            <HatchLogo size={20} />
            Airlock
          </div>
          <div className="flex items-center gap-5 text-sm text-muted-foreground">
            <a href="#how" className="hidden hover:text-foreground sm:inline">How it works</a>
            <a href="#features" className="hidden hover:text-foreground sm:inline">Features</a>
            <a href="#faq" className="hidden hover:text-foreground sm:inline">FAQ</a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-foreground hover:bg-accent"
            >
              <Github className="h-4 w-4" /> GitHub
            </a>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      {/* HERO */}
      <header className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[-160px] h-[520px] w-[760px] -translate-x-1/2"
          style={{ background: "radial-gradient(circle, rgba(245,166,35,0.10), transparent 62%)" }}
        />
        <div className="container relative py-20 text-center sm:py-24">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            Open source · runs 100% in your browser
          </span>
          <h1 className="mx-auto max-w-3xl text-balance text-5xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
            Open any <span className="font-mono">.eml</span> file —{" "}
            <span className="text-muted-foreground">privately.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-balance text-lg text-muted-foreground">
            A free, in-browser email viewer. Read <span className="text-foreground">.eml</span> files,
            see and block the trackers hidden inside, and export to PDF — with{" "}
            <span className="text-foreground">nothing ever uploaded to a server</span>.
          </p>

          <div className="mt-9">
            <DropZone onParsed={onParsed} />
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {BADGES.map((b) => (
              <span key={b} className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-success" />
                {b}
              </span>
            ))}
          </div>
        </div>
      </header>

      {/* HOW IT WORKS */}
      <section id="how" className="border-t border-border py-16 sm:py-20">
        <div className="container">
          <Eyebrow>How it works</Eyebrow>
          <H2>Three steps. Zero uploads.</H2>
          <Sub>Everything happens on your device. Your emails are never sent anywhere.</Sub>
          <div className="mt-11 grid gap-5 sm:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-xl border border-border bg-card p-6">
                <div className="font-mono text-sm text-amber-500">{s.n}</div>
                <h3 className="mt-3.5 text-base font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{s.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section id="features" className="border-t border-border py-16 sm:py-20">
        <div className="container">
          <Eyebrow>Features</Eyebrow>
          <H2>An email viewer that works for you, not the sender.</H2>
          <Sub>Everything you need to open, read, inspect, and convert email — safely.</Sub>
          <div className="mt-11 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-xl border border-border bg-card p-6 transition-colors hover:bg-accent/40"
              >
                <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-background">
                  <f.icon className="h-[18px] w-[18px]" />
                </div>
                <h3 className="text-base font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PRIVACY BAND */}
      <section className="py-16 sm:py-20">
        <div className="container">
          <div className="overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-card to-background p-10 text-center sm:p-14">
            <Eyebrow>The guarantee</Eyebrow>
            <H2>Your email never leaves this device.</H2>
            <Sub className="mb-0">
              Open your browser&apos;s network tab, load an email, and watch it stay empty. There&apos;s
              no backend to send data to — by design.
            </Sub>
            <div className="mx-auto mt-7 max-w-md overflow-hidden rounded-xl border border-border bg-background text-left font-mono text-xs">
              <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5 text-muted-foreground">
                <span>◉ Network</span>
                <span>0 requests · 0 B transferred</span>
              </div>
              <div className="flex items-center justify-center gap-2 py-5 text-success">
                <Check className="h-4 w-4" />
                Nothing sent. Nothing received.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="border-t border-border py-16 sm:py-20">
        <div className="container">
          <Eyebrow>FAQ</Eyebrow>
          <H2>Questions, answered</H2>
          <div className="mx-auto mt-9 max-w-3xl">
            {FAQ.map((item, i) => (
              <details key={item.q} className="group border-b border-border" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-base font-medium [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="pb-4 pr-6 text-sm leading-relaxed text-muted-foreground">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-border py-10">
        <div className="container flex flex-wrap items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2 font-semibold">
            <HatchLogo size={18} />
            Airlock
          </div>
          <div className="flex gap-5 text-muted-foreground">
            <a href="#how" className="hover:text-foreground">How it works</a>
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer" className="hover:text-foreground">
              GitHub
            </a>
          </div>
          <div className="text-xs text-muted-foreground">Free & open source · nothing leaves your device</div>
        </div>
      </footer>
    </div>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-center font-mono text-xs uppercase tracking-[0.1em] text-amber-500">
      {children}
    </div>
  );
}

function H2({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mx-auto mt-3 max-w-2xl text-balance text-center text-3xl font-bold tracking-tight sm:text-4xl">
      {children}
    </h2>
  );
}

function Sub({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`mx-auto mt-3 max-w-xl text-balance text-center text-muted-foreground ${className}`}>
      {children}
    </p>
  );
}
