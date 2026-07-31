/**
 * Tracker-classifier evaluation harness.
 *
 *   node --experimental-strip-types scripts/eval-trackers.mjs
 *
 * Runs a hand-labeled corpus of remote resources through the current scoring
 * model AND a reproduction of the previous binary rule, and reports
 * precision / recall / F1 for each so we can measure the accuracy lift.
 *
 * Ground truth: `label: true` = this resource really is a tracker.
 */
import {
  classifyResource,
  classifyHost,
  hostOf,
  registrableDomain,
} from "../src/lib/trackers.ts";

// --- Reproduction of the OLD binary rule (pre-scoring model) ---
const OLD_PIXEL = /(open|o\.gif|pixel|beacon|track(ing)?|wf\/open|\/oo\/|\/e\/o|utm_|\/imp\b)/i;
function legacyIsTracker(r) {
  const host = hostOf(r.url);
  const { category, known } = classifyHost(host);
  const oneByOne = (r.width === "1" || r.width === "0") && (r.height === "1" || r.height === "0");
  let type = "image";
  if (r.source === "import") type = "stylesheet";
  else if (r.source === "style" || r.source === "background") type = "background";
  else if (oneByOne || OLD_PIXEL.test(r.url)) type = "pixel";
  if (type === "pixel") return true;
  if (category === "Analytics" || category === "Advertising" || category === "Social") return true;
  if (category === "Email marketing" && known) return true;
  return false;
}

// --- Labeled corpus (sender = the From-address domain of that email) ---
const CORPUS = [
  // Mailchimp newsletter
  { sender: "news.brand.com", label: true, url: "https://brand.us1.list-manage.com/track/open.php?u=abc&id=123", width: "1", height: "1" },
  { sender: "news.brand.com", label: false, url: "https://mcusercontent.com/abc/images/hero.png", width: "600" },
  // Vanity / unknown-domain trackers
  { sender: "mail.shopco.com", label: true, url: "https://email.shopco-mail.com/o/eJxdkMtOopen?uid=xyz", hidden: true },
  { sender: "mail.shopco.com", label: true, url: "https://track2.metrics-io.net/log?uid=88", hidden: true },
  { sender: "mail.shopco.com", label: true, url: "https://email.unknownbrand.co/c?u=55" },
  // Analytics / ads
  { sender: "promo.store.com", label: true, url: "https://www.google-analytics.com/collect?v=1&tid=UA", source: "style" },
  { sender: "promo.store.com", label: true, url: "https://ad.doubleclick.net/ddm/trackimp?ad=9", width: "1", height: "1" },
  // First-party content (sender's own domain)
  { sender: "acme.com", label: false, url: "https://cdn.acme.com/newsletter/banner.jpg", width: "640" },
  { sender: "acme.com", label: false, url: "https://acme.com/track/logo.png" },
  // Benign third-party images
  { sender: "hello.tourco.com", label: false, url: "https://images.stockcdn.io/photo.jpg?v=3", width: "800" },
  { sender: "hello.tourco.com", label: false, url: "https://d3.cloudfront.net/assets/pic.jpg", width: "400" },
  // Known ESP analytics pixel
  { sender: "newsletter.dev", label: true, url: "https://emltrk.com/aBcD?email=x", width: "1", height: "1" },
  // HubSpot open pixel + content image
  { sender: "mail.hubco.com", label: true, url: "https://track.hubspotemail.net/__ptq.gif?a=1&k=14", width: "1", height: "1" },
  { sender: "mail.hubco.com", label: false, url: "https://cdn2.hubspot.net/hub/img/hero.png", width: "500" },
];

function score(predFn) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  const misses = [];
  for (const c of CORPUS) {
    const pred = predFn(c);
    if (pred && c.label) tp++;
    else if (pred && !c.label) { fp++; misses.push(["FP", c.url]); }
    else if (!pred && c.label) { fn++; misses.push(["FN", c.url]); }
    else tn++;
  }
  const precision = tp / (tp + fp || 1);
  const recall = tp / (tp + fn || 1);
  const f1 = (2 * precision * recall) / (precision + recall || 1);
  return { tp, fp, fn, tn, precision, recall, f1, misses };
}

const newFn = (c) => classifyResource(c, registrableDomain(c.sender)).isTracker;
const oldFn = (c) => legacyIsTracker(c);

const oldR = score(oldFn);
const newR = score(newFn);

const pct = (x) => (x * 100).toFixed(0) + "%";
function line(name, r) {
  console.log(
    `${name.padEnd(8)} P ${pct(r.precision).padStart(4)}  R ${pct(r.recall).padStart(4)}  F1 ${pct(r.f1).padStart(4)}   (TP ${r.tp} FP ${r.fp} FN ${r.fn} TN ${r.tn})`
  );
}

console.log(`\nCorpus: ${CORPUS.length} labeled resources (${CORPUS.filter((c) => c.label).length} trackers)\n`);
line("OLD", oldR);
line("NEW", newR);

console.log("\nWhat the new model fixed:");
const oldWrong = new Set(oldR.misses.map((m) => m[1]));
const newWrong = new Set(newR.misses.map((m) => m[1]));
for (const [kind, url] of oldR.misses) {
  if (!newWrong.has(url)) console.log(`  ✓ ${kind} → correct now: ${url}`);
}
if (newR.misses.length === 0) console.log("  (new model: 0 errors on this corpus)");
else for (const [kind, url] of newR.misses) console.log(`  ✗ still ${kind}: ${url}`);

process.exitCode = newR.f1 >= oldR.f1 ? 0 : 1;
