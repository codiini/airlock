import type {
  BlockedResource,
  CompanyGroup,
  PrivacyReportData,
  RawBlocked,
  Severity,
  TrackerCategory,
  TrackerType,
} from "@/lib/types";

/**
 * Tracker classification — entirely local, no lookups.
 *
 * Two layers:
 *  1. A bundled domain dictionary maps known hosts to a company + category.
 *  2. A scoring model combines independent signals (pixel shape, recipient-id
 *     query params, tracking paths, dictionary hits, vanity ESP subdomains,
 *     first- vs third-party) so that trackers on *unknown* domains are still
 *     caught, and a sender's own images are not mislabeled.
 */

interface DictEntry {
  hosts: string[];
  company: string;
  category: TrackerCategory;
}

const DICTIONARY: DictEntry[] = [
  // --- Email service providers (open/click tracking) ---
  { hosts: ["list-manage.com", "mailchimp.com", "mailchimpapp.net", "mcusercontent.com"], company: "Mailchimp", category: "Email marketing" },
  { hosts: ["mandrillapp.com"], company: "Mandrill", category: "Email marketing" },
  { hosts: ["sendgrid.net", "sendgrid.com", "sg-links.com"], company: "SendGrid", category: "Email marketing" },
  { hosts: ["mailgun.org", "mailgun.net", "mailgun.com"], company: "Mailgun", category: "Email marketing" },
  { hosts: ["hubspot.com", "hubspotemail.net", "hs-analytics.net", "hubspotlinks.com", "hsforms.com"], company: "HubSpot", category: "Email marketing" },
  { hosts: ["klaviyo.com", "kmail-lists.com", "klaviyomail.com"], company: "Klaviyo", category: "Email marketing" },
  { hosts: ["sparkpostmail.com", "sparkpost.com"], company: "SparkPost", category: "Email marketing" },
  { hosts: ["exct.net", "exacttarget.com", "mcsv.net", "salesforce.com", "marketingcloud.com"], company: "Salesforce Marketing", category: "Email marketing" },
  { hosts: ["braze.com", "appboy.com"], company: "Braze", category: "Email marketing" },
  { hosts: ["customer.io", "customeriomail.com"], company: "Customer.io", category: "Email marketing" },
  { hosts: ["sendinblue.com", "brevo.com", "sibautomation.com"], company: "Brevo", category: "Email marketing" },
  { hosts: ["constantcontact.com", "rs6.net"], company: "Constant Contact", category: "Email marketing" },
  { hosts: ["mailerlite.com", "ml-attach.com"], company: "MailerLite", category: "Email marketing" },
  { hosts: ["cmail19.com", "cmail20.com", "createsend.com"], company: "Campaign Monitor", category: "Email marketing" },
  { hosts: ["convertkit.com", "convertkit-mail.com", "kit.com"], company: "Kit (ConvertKit)", category: "Email marketing" },
  { hosts: ["substack.com", "substackcdn.com"], company: "Substack", category: "Email marketing" },
  { hosts: ["litmus.com", "emltrk.com"], company: "Litmus", category: "Analytics" },
  { hosts: ["mailtrack.io"], company: "Mailtrack", category: "Analytics" },
  { hosts: ["yesware.com"], company: "Yesware", category: "Analytics" },
  { hosts: ["mixmax.com"], company: "Mixmax", category: "Analytics" },
  { hosts: ["bananatag.com"], company: "Bananatag", category: "Analytics" },
  { hosts: ["streak.com"], company: "Streak", category: "Analytics" },

  // --- Analytics ---
  { hosts: ["google-analytics.com", "googletagmanager.com", "analytics.google.com"], company: "Google Analytics", category: "Analytics" },
  { hosts: ["segment.com", "segment.io"], company: "Segment", category: "Analytics" },
  { hosts: ["mixpanel.com"], company: "Mixpanel", category: "Analytics" },
  { hosts: ["amplitude.com"], company: "Amplitude", category: "Analytics" },
  { hosts: ["hotjar.com"], company: "Hotjar", category: "Analytics" },
  { hosts: ["matomo.org", "matomo.cloud"], company: "Matomo", category: "Analytics" },

  // --- Advertising ---
  { hosts: ["doubleclick.net", "googleadservices.com", "googlesyndication.com"], company: "Google Ads", category: "Advertising" },
  { hosts: ["adnxs.com"], company: "AppNexus", category: "Advertising" },
  { hosts: ["criteo.com", "criteo.net"], company: "Criteo", category: "Advertising" },
  { hosts: ["taboola.com"], company: "Taboola", category: "Advertising" },
  { hosts: ["outbrain.com"], company: "Outbrain", category: "Advertising" },

  // --- Social ---
  { hosts: ["facebook.com", "facebook.net", "fbcdn.net"], company: "Meta", category: "Social" },
  { hosts: ["twitter.com", "t.co", "x.com"], company: "X (Twitter)", category: "Social" },
  { hosts: ["linkedin.com", "licdn.com"], company: "LinkedIn", category: "Social" },
  { hosts: ["pinterest.com"], company: "Pinterest", category: "Social" },

  // --- CDN / infra (usually benign, but still remote) ---
  { hosts: ["cloudfront.net", "amazonaws.com"], company: "Amazon CloudFront", category: "CDN" },
  { hosts: ["cloudflare.com", "cloudflare.net", "cdnjs.cloudflare.com"], company: "Cloudflare", category: "CDN" },
  { hosts: ["akamai.net", "akamaihd.net", "akamaized.net"], company: "Akamai", category: "CDN" },
  { hosts: ["fastly.net"], company: "Fastly", category: "CDN" },
  { hosts: ["googleusercontent.com", "gstatic.com"], company: "Google", category: "CDN" },
];

/** Extract a lowercased host from a possibly protocol-relative URL. */
export function hostOf(url: string): string {
  try {
    const u = url.trim().replace(/^\/\//, "https://");
    return new URL(u).host.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

// Registrable-domain ("eTLD+1") heuristic. Not a full public-suffix list, but
// covers the common multi-part TLDs so a company's subdomains group together.
const MULTI_TLD = new Set([
  "co.uk", "org.uk", "gov.uk", "ac.uk", "me.uk",
  "com.au", "net.au", "org.au",
  "co.nz", "co.jp", "co.kr", "com.br", "co.in", "co.za", "com.mx", "com.sg", "com.hk", "com.tr",
]);

export function registrableDomain(host: string): string {
  const parts = host.split(".").filter(Boolean);
  if (parts.length <= 2) return host;
  const last2 = parts.slice(-2).join(".");
  if (MULTI_TLD.has(last2)) return parts.slice(-3).join(".");
  return last2;
}

export function classifyHost(host: string): { company: string; category: TrackerCategory; known: boolean } {
  for (const entry of DICTIONARY) {
    if (entry.hosts.some((h) => host === h || host.endsWith("." + h))) {
      return { company: entry.company, category: entry.category, known: true };
    }
  }
  return { company: host || "Unknown third party", category: "Unknown", known: false };
}

// --- Signal detectors ---
const RECIPIENT_PARAM =
  /[?&](u|uid|mid|rid|sid|eid|email|recipient|subscriber|contact|cid|aid|mc_eid|vero_id)=/i;
const TRACK_PATH =
  /\/(open|opens|o|oo|beacon|pixel|px|track|tracker|tracking|imp|impression|wf\/open|e\/o)\b|\/o\.gif|\bpixel\.(gif|png)|[?&]utm_/i;
const FONT_EXT = /\.(woff2?|ttf|otf|eot)(\?|$)/i;
const IMG_EXT = /\.(gif|png|jpe?g|webp|bmp)(\?|$)/i;
// Subdomains ESPs commonly use for open/click tracking (vanity / CNAME'd domains).
const VANITY_SUB =
  /^(email|e|mailer|mail|mailing|link|links|click|clicks|t|track|tracking|trk|mkt|mktg|send|sender|mg|em|newsletter|nl|open)\./i;

const CATEGORY_SCORE: Record<TrackerCategory, number> = {
  Advertising: 58,
  Analytics: 55,
  Social: 52,
  "Email marketing": 45,
  CDN: 0,
  Unknown: 0,
};

/** Score at or above which a resource is called a tracker. */
export const TRACKER_THRESHOLD = 50;

function detectType(r: RawBlocked, pixelish: boolean): TrackerType {
  switch (r.source) {
    case "import":
      return "stylesheet";
    case "poster":
      return "image";
    case "background":
      return "background";
    case "style":
      return FONT_EXT.test(r.url) ? "font" : "background";
    case "src":
    case "srcset":
    default:
      if (pixelish) return "pixel";
      if (TRACK_PATH.test(r.url) && IMG_EXT.test(r.url)) return "pixel";
      return "image";
  }
}

export function classifyResource(r: RawBlocked, senderReg?: string): BlockedResource {
  const host = hostOf(r.url);
  const reg = registrableDomain(host);
  const dict = classifyHost(host);

  const isTiny =
    (r.width === "1" || r.width === "0") && (r.height === "1" || r.height === "0");
  const pixelish = isTiny || r.hidden === true;
  const recipientId = RECIPIENT_PARAM.test(r.url);
  const trackPath = TRACK_PATH.test(r.url);
  const hasQuery = r.url.includes("?");
  const vanity = VANITY_SUB.test(host);
  const firstParty = !!senderReg && reg === senderReg;

  const type = detectType(r, pixelish);

  // --- Scoring: independent signals, summed and capped at 100. ---
  let score = 0;
  if (type === "pixel" || pixelish) score += 45;
  // An invisible pixel carrying a query string is almost always a per-recipient
  // open-tracker; a static layout "spacer" gif has no query.
  if (pixelish && hasQuery) score += 15;
  if (recipientId) score += 30;
  if (trackPath) score += 22;
  if (dict.known) score += CATEGORY_SCORE[dict.category];
  if (vanity && (trackPath || pixelish || hasQuery)) score += 35;
  if (!dict.known && !firstParty && hasQuery && type === "image") score += 8;
  score = Math.min(100, score);

  // A sender's own *content* is far less suspicious — downweight. But a
  // pixel-SHAPED resource (1x1 / hidden) is an open-tracker even on the
  // sender's own domain, so shape is never rescued by first-party.
  if (firstParty && !pixelish) score = Math.round(score * 0.25);

  const isTracker = score >= TRACKER_THRESHOLD;

  // Name unknown senders by their registrable domain; guess a category for
  // vanity ESP domains that scored as trackers.
  let company = dict.company;
  let category = dict.category;
  if (!dict.known) {
    company = reg || host || "Unknown third party";
    if (isTracker && vanity) category = "Email marketing";
  }

  return { url: r.url, host, type, company, category, known: dict.known, isTracker, score, firstParty };
}

const CATEGORY_RANK: Record<TrackerCategory, number> = {
  "Email marketing": 0,
  Analytics: 1,
  Advertising: 2,
  Social: 3,
  CDN: 4,
  Unknown: 5,
};

export function buildPrivacyReport(
  raw: RawBlocked[],
  opts: { senderDomain?: string } = {}
): PrivacyReportData {
  const senderReg = opts.senderDomain
    ? registrableDomain(opts.senderDomain.toLowerCase().replace(/^www\./, ""))
    : undefined;

  const resources = raw.map((r) => classifyResource(r, senderReg));

  const byCompany = new Map<string, CompanyGroup>();
  for (const res of resources) {
    let g = byCompany.get(res.company);
    if (!g) {
      g = {
        company: res.company,
        category: res.category,
        known: res.known,
        hasPixel: false,
        hasTracker: false,
        hosts: [],
        resources: [],
      };
      byCompany.set(res.company, g);
    }
    g.resources.push(res);
    if (res.type === "pixel") g.hasPixel = true;
    if (res.isTracker) g.hasTracker = true;
    if (!g.hosts.includes(res.host)) g.hosts.push(res.host);
  }

  const groups = Array.from(byCompany.values()).sort((a, b) => {
    if (a.hasTracker !== b.hasTracker) return a.hasTracker ? -1 : 1;
    if (a.hasPixel !== b.hasPixel) return a.hasPixel ? -1 : 1;
    if (CATEGORY_RANK[a.category] !== CATEGORY_RANK[b.category])
      return CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category];
    return b.resources.length - a.resources.length;
  });

  const trackers = resources.filter((r) => r.isTracker);
  const trackerCount = trackers.length;
  const companyCount = new Set(trackers.map((r) => r.company)).size;
  // Only tracker-pixels count, so the tile is always a subset of TRACKERS
  // (a static spacer gif shaped like a pixel but scored below threshold is not
  // counted here).
  const pixelCount = resources.filter((r) => r.type === "pixel" && r.isTracker).length;

  let severity: Severity = "clean";
  if (trackerCount > 0) {
    severity = companyCount >= 4 || trackerCount >= 8 ? "aggressive" : "some";
  }

  return {
    resources,
    groups,
    blockedCount: resources.length,
    trackerCount,
    companyCount,
    pixelCount,
    severity,
  };
}
