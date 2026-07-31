/**
 * Shared site content & constants. Used by both the landing UI and the
 * server-rendered SEO metadata / structured data, so they never drift apart.
 */

// Set NEXT_PUBLIC_SITE_URL in the deploy env once the domain is settled.
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://airlock.iniubong.com";

export const SITE_NAME = "Airlock";

export const SITE_DESCRIPTION =
  "Open, read, and convert .eml files to PDF for free, right in your browser. Airlock parses emails locally — nothing is uploaded, trackers are blocked, and it works offline.";

export const FAQ: { q: string; a: string }[] = [
  {
    q: "How do I open an .eml file without Outlook?",
    a: "Just drag it onto Airlock. It opens .eml files right in your browser — no Outlook, no Thunderbird, no software to install. It's free and works on any operating system.",
  },
  {
    q: "What is an .eml file?",
    a: "An .eml file is a single saved email in the standard MIME format — the same format email servers use. It contains the message, its headers, formatting, and any attachments. Exporting from Gmail, Outlook, or Apple Mail often produces .eml files.",
  },
  {
    q: "Is it safe to open .eml files online?",
    a: "With most online viewers, you're uploading your private email to someone else's server. Airlock is different: it never uploads anything. Files are parsed entirely on your device, rendered in a locked-down sandbox, and remote trackers are blocked by default. It even works with your network disconnected.",
  },
  {
    q: "Does Airlock upload or store my emails?",
    a: "No. There is no server and no account. Your email is read locally in your browser and never transmitted. Because it's open source, you can verify this yourself.",
  },
  {
    q: "Can I convert an .eml file to PDF?",
    a: "Yes. Open an email and click PDF to export a clean, selectable PDF — done entirely on your device, with any trackers stripped out.",
  },
  {
    q: "Does it work offline?",
    a: "Completely. Once the page has loaded you can go offline and keep opening emails. Since nothing is ever sent to a server, offline is the default state.",
  },
];
