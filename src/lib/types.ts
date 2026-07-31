/**
 * TypeScript mirror of the Rust `ParsedEmail` struct (crate/src/lib.rs).
 * Keep these in sync — the shapes must match what serde_wasm_bindgen emits.
 */

export interface EmailAddress {
  name: string | null;
  address: string | null;
}

export interface Attachment {
  filename: string | null;
  content_type: string | null;
  size: number;
  is_inline: boolean;
  content_id: string | null;
  data_base64: string | null;
}

export interface ParsedEmail {
  subject: string | null;
  from: EmailAddress[];
  to: EmailAddress[];
  cc: EmailAddress[];
  bcc: EmailAddress[];
  reply_to: EmailAddress[];
  date: string | null;

  message_id: string | null;
  in_reply_to: string[];
  references: string[];

  html_body: string | null;
  text_body: string | null;

  attachments: Attachment[];
  warnings: string[];
}

/** Messages exchanged with the parser Web Worker. */
export type WorkerRequest = {
  id: number;
  type: "parse";
  bytes: ArrayBuffer;
  includeAttachmentData: boolean;
};

export type WorkerResponse =
  | { id: number; ok: true; email: ParsedEmail }
  | { id: number; ok: false; error: string };

// --- Tracker exposé / privacy report ---

/** Where a blocked resource was referenced from. */
export type ResourceSource =
  | "src"
  | "srcset"
  | "background"
  | "poster"
  | "style"
  | "import";

/** What kind of remote resource it is (drives the icon/label + tracker weight). */
export type TrackerType =
  | "pixel"
  | "image"
  | "background"
  | "font"
  | "stylesheet"
  | "other";

export type TrackerCategory =
  | "Email marketing"
  | "Analytics"
  | "Advertising"
  | "Social"
  | "CDN"
  | "Unknown";

/** A raw blocked reference straight from the sanitizer (pre-classification). */
export interface RawBlocked {
  url: string;
  source: ResourceSource;
  /** width/height attributes if from an <img>, for 1x1 pixel detection. */
  width?: string | null;
  height?: string | null;
  /** True if the element is hidden or sized to ~0 via inline style (pixel tell). */
  hidden?: boolean;
}

/** A classified blocked resource. */
export interface BlockedResource {
  url: string;
  host: string;
  type: TrackerType;
  company: string;
  category: TrackerCategory;
  known: boolean;
  isTracker: boolean;
  /** 0–100 tracker-likelihood score from the scoring model. */
  score: number;
  /** True if the resource's domain matches the sender's (first-party). */
  firstParty: boolean;
}

/** Blocked resources grouped by the company/service behind them. */
export interface CompanyGroup {
  company: string;
  category: TrackerCategory;
  known: boolean;
  hasPixel: boolean;
  hasTracker: boolean;
  hosts: string[];
  resources: BlockedResource[];
}

export type Severity = "clean" | "some" | "aggressive";

export interface PrivacyReportData {
  resources: BlockedResource[];
  groups: CompanyGroup[];
  /** Total remote resources blocked (trackers + benign remote images). */
  blockedCount: number;
  /** Subset considered actual trackers. */
  trackerCount: number;
  /** Distinct companies behind the trackers. */
  companyCount: number;
  pixelCount: number;
  severity: Severity;
}
