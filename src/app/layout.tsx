import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { ThemeProvider } from "@/components/theme-provider";
import { SITE_URL, SITE_NAME, SITE_DESCRIPTION, FAQ } from "@/lib/content";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Free Online EML Viewer — Open & Read .eml Files Privately | Airlock",
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "eml viewer",
    "eml file viewer",
    "open eml file",
    "eml to pdf",
    "online eml viewer",
    "free eml viewer",
    "read eml file",
    "email viewer",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    title: "Free Online EML Viewer — private & offline",
    description:
      "Open and read .eml files in your browser. Nothing is uploaded, trackers are blocked, and it works offline.",
    url: SITE_URL,
    siteName: SITE_NAME,
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Online EML Viewer — private & offline",
    description: "Open .eml files in your browser. Nothing uploaded. Trackers blocked.",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
};

// --- Structured data (JSON-LD) ---
const webAppLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: SITE_NAME,
  url: SITE_URL,
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Any (web browser)",
  description: SITE_DESCRIPTION,
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  featureList: [
    "Open and read .eml files",
    "Block email trackers",
    "Export EML to PDF",
    "Works offline",
  ],
};

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

/**
 * Content-Security-Policy.
 *
 * The privacy-critical directive is `connect-src 'self'`: the page can only
 * talk to its own origin (to load the local wasm), so email content can never
 * be exfiltrated to a third party — and since the app is a static export with
 * no backend, "same origin" has nowhere to send data anyway.
 *
 * `'wasm-unsafe-eval'` is required to instantiate WebAssembly under CSP.
 * `'unsafe-inline'` for scripts is a known static-export limitation (no nonce
 * without a server); see README for the production hardening path.
 *
 * `'unsafe-eval'` is added in DEVELOPMENT ONLY: Next.js's Fast Refresh/HMR
 * evaluates code via eval() during `next dev`, and blocking it breaks
 * hydration (nothing becomes interactive). The production static export does
 * NOT include it, so the shipped app stays strict.
 */
const isDev = process.env.NODE_ENV !== "production";

const scriptSrc = [
  "'self'",
  "'unsafe-inline'",
  "'wasm-unsafe-eval'",
  isDev ? "'unsafe-eval'" : "",
]
  .filter(Boolean)
  .join(" ");

const CSP = [
  "default-src 'self'",
  "connect-src 'self'",
  // `https:` lets the user OPT IN to remote images via the reader's "Load
  // remote content" toggle. By default nothing remote loads, because the
  // sanitizer strips the URLs (layer 1) and the reader's per-frame CSP blocks
  // them (layer 2) — see EmailReader.tsx. This directive only widens what's
  // *possible* once the user explicitly consents; it never auto-loads anything.
  "img-src 'self' data: blob: https:",
  "style-src 'self' 'unsafe-inline'",
  `script-src ${scriptSrc}`,
  "worker-src 'self' blob:",
  "font-src 'self' data:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CSP} />
      </head>
      <body className="font-sans">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }}
        />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
