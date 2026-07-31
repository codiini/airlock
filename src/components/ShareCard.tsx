"use client";

import * as React from "react";
import type { PrivacyReportData, Severity } from "@/lib/types";

/**
 * The shareable privacy card, rasterized to PNG (see lib/shareImage.ts).
 * Rendered off-screen and captured on demand. Self-contained dark styling so
 * the exported image looks identical regardless of the app's light/dark theme.
 *
 * Decorations (glow + hatch) are CSS *backgrounds*, not overflowing child
 * elements — backgrounds are clipped cleanly by border-radius, which avoids the
 * edge-bleed artifacts html-to-image produces with overflow:hidden clipping.
 * The card is captured inside a small solid frame so the PNG edges are clean.
 */

// TODO: set this to your real domain once chosen (footer + eventual URL).
export const SHARE_URL = "airlock.app";

const ACCENT: Record<Severity, string> = {
  clean: "#3ecf8e",
  some: "#f5a623",
  aggressive: "#f76d6d",
};
const GLOW: Record<Severity, string> = {
  clean: "rgba(62,207,142,.20)",
  some: "rgba(245,166,35,.20)",
  aggressive: "rgba(247,109,109,.22)",
};

const HATCH = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 100 100" fill="none" stroke="#ffffff" stroke-opacity="0.055" stroke-width="3"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="26"/><circle cx="50" cy="50" r="8" fill="#ffffff" fill-opacity="0.055"/></svg>'
)}`;

const LEAK_ITEMS: [React.ReactNode, string][] = [
  [
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
      <circle cx="12" cy="12" r="3" />
    </>,
    "Whether & when you opened it",
  ],
  [
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>,
    "How often you re-opened it",
  ],
  [
    <>
      <path d="M12 21s-8-4.5-8-11a8 8 0 0 1 16 0c0 6.5-8 11-8 11z" />
      <circle cx="12" cy="10" r="3" />
    </>,
    "Your IP → rough location",
  ],
  [
    <>
      <rect x="2" y="4" width="20" height="14" rx="2" />
      <path d="M8 20h8" />
    </>,
    "Your device & email app",
  ],
];

export const ShareCard = React.forwardRef<HTMLDivElement, { report: PrivacyReportData }>(
  function ShareCard({ report }, ref) {
    const sev = report.severity;
    const accent = ACCENT[sev];
    const clean = sev === "clean";
    const companies = report.groups.filter((g) => g.hasTracker).slice(0, 4);
    const extra = report.companyCount - companies.length;

    const cardStyle: React.CSSProperties = {
      backgroundColor: "#0a0a0a",
      backgroundImage: `radial-gradient(460px 460px at 8% -6%, ${GLOW[sev]}, transparent 62%), url("${HATCH}")`,
      backgroundRepeat: "no-repeat, no-repeat",
      backgroundPosition: "0 0, right -92px top -92px",
      backgroundSize: "auto, 300px 300px",
    };

    return (
      <div ref={ref} className="aksc-frame">
        <style>{CARD_CSS}</style>
        <div className="aksc-card" style={cardStyle}>
          <div className="aksc-inner">
            <div className="aksc-top">
              <div className="aksc-brand">
                <svg width="22" height="22" viewBox="0 0 100 100" fill="none" stroke="#ededed" strokeWidth="7">
                  <circle cx="50" cy="50" r="40" />
                  <circle cx="50" cy="50" r="24" />
                  <circle cx="50" cy="50" r="8" fill="#ededed" />
                </svg>
                Airlock
              </div>
              <div className="aksc-kicker">Privacy report</div>
            </div>

            {clean ? (
              <>
                <div className="aksc-hero">
                  <div className="aksc-badge" style={{ background: "rgba(62,207,142,.12)", color: accent }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="40" height="40">
                      <path d="M12 2 4 6v6c0 5 3.4 7.7 8 10 4.6-2.3 8-5 8-10V6l-8-4z" />
                      <path d="m9 12 2 2 4-4" />
                    </svg>
                  </div>
                  <div>
                    <div className="aksc-h1">This email is clean</div>
                    <div className="aksc-sub" style={{ maxWidth: 280 }}>
                      No trackers, no pixels, no remote calls. A rare one that respects you.
                    </div>
                  </div>
                </div>
                <div className="aksc-divider" />
                <div className="aksc-learn">
                  It loaded <b>nothing</b> remotely — so the sender has <b>no way to know</b> if or when
                  you opened it. The way email was supposed to work.
                </div>
              </>
            ) : (
              <>
                <div className="aksc-heroNum">
                  <div className="aksc-num" style={{ color: accent }}>
                    {report.trackerCount}
                  </div>
                  <div className="aksc-numLabel">
                    trackers blocked
                    <small>
                      from {report.companyCount} {report.companyCount === 1 ? "company" : "companies"} ·
                      before they loaded
                    </small>
                  </div>
                </div>

                <div className="aksc-divider" />

                <div className="aksc-sec">Who was watching</div>
                <div className="aksc-chips">
                  {companies.map((g) => (
                    <span className="aksc-chip" key={g.company}>
                      <span className="aksc-dot" style={{ background: accent }} />
                      {g.company}
                      <small> · {g.category.toLowerCase()}</small>
                    </span>
                  ))}
                  {extra > 0 && <span className="aksc-chip">+{extra} more</span>}
                </div>

                <div className="aksc-learnWrap">
                  <div className="aksc-sec">What they wanted to learn</div>
                  <div className="aksc-grid">
                    {LEAK_ITEMS.map(([paths, text]) => (
                      <div className="aksc-item" key={text}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          {paths}
                        </svg>
                        {text}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="aksc-foot">
              <div className="aksc-fl">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                Verified offline by Airlock
              </div>
              <div className="aksc-fr">{SHARE_URL}</div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

const CARD_CSS = `
.aksc-frame{width:524px;padding:22px;box-sizing:border-box;background:#070707;
  font-family:var(--font-geist-sans),-apple-system,BlinkMacSystemFont,"Inter",system-ui,sans-serif}
.aksc-card{position:relative;width:480px;border:1px solid #242424;border-radius:26px;overflow:hidden;color:#ededed;
  box-shadow:0 24px 60px rgba(0,0,0,.5)}
.aksc-inner{position:relative;padding:36px 36px 28px;display:flex;flex-direction:column}
.aksc-top{display:flex;align-items:center;justify-content:space-between}
.aksc-brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:17px}
.aksc-kicker{color:#7a7a7a;font-family:var(--font-geist-mono),ui-monospace,monospace;font-size:11px;text-transform:uppercase;letter-spacing:.12em}
.aksc-heroNum{margin-top:34px;display:flex;align-items:baseline;gap:16px}
.aksc-num{font-family:var(--font-geist-mono),ui-monospace,monospace;font-weight:800;font-size:104px;line-height:.85;letter-spacing:-.04em}
.aksc-numLabel{font-size:24px;font-weight:650;letter-spacing:-.01em}
.aksc-numLabel small{display:block;color:#8f8f8f;font-size:13px;font-weight:400;margin-top:5px}
.aksc-hero{margin-top:30px;display:flex;align-items:center;gap:18px}
.aksc-badge{width:76px;height:76px;border-radius:20px;display:flex;align-items:center;justify-content:center;flex:0 0 auto}
.aksc-h1{font-size:29px;font-weight:700;letter-spacing:-.02em}
.aksc-sub{color:#8f8f8f;font-size:14px;line-height:1.5;margin-top:6px}
.aksc-divider{height:1px;background:#1f1f1f;margin:26px 0 20px}
.aksc-sec{font-family:var(--font-geist-mono),ui-monospace,monospace;font-size:11px;color:#6a6a6a;text-transform:uppercase;letter-spacing:.1em;margin-bottom:12px}
.aksc-chips{display:flex;flex-wrap:wrap;gap:8px}
.aksc-chip{display:inline-flex;align-items:center;gap:7px;border:1px solid #262626;background:#151515;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:500}
.aksc-dot{width:6px;height:6px;border-radius:50%}
.aksc-chip small{color:#7a7a7a;font-weight:400}
.aksc-learnWrap{margin-top:22px}
.aksc-grid{display:grid;grid-template-columns:1fr 1fr;gap:11px 18px}
.aksc-item{display:flex;align-items:center;gap:9px;color:#b4b4b4;font-size:13px}
.aksc-item svg{width:15px;height:15px;color:#6f6f6f;flex:0 0 auto}
.aksc-learn{color:#9a9a9a;font-size:13px;line-height:1.55}
.aksc-learn b{color:#cfcfcf;font-weight:500}
.aksc-foot{margin-top:28px;padding-top:18px;border-top:1px solid #1f1f1f;display:flex;align-items:center;justify-content:space-between}
.aksc-fl{display:flex;align-items:center;gap:8px;color:#8a8a8a;font-size:12px}
.aksc-fl svg{color:#3ecf8e;flex:0 0 auto}
.aksc-fr{font-family:var(--font-geist-mono),ui-monospace,monospace;font-size:12px;color:#ededed}
`;
