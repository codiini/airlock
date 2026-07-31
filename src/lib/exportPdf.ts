import type { EmailAddress, ParsedEmail } from "@/lib/types";

/**
 * Export the current email as a PDF, entirely client-side.
 *
 * We build a clean print document (formatted header + the already-sanitized
 * body) inside a hidden iframe and invoke the browser's print pipeline, letting
 * the user "Save as PDF". Using the real print engine gives selectable text,
 * automatic pagination, and faithful layout for arbitrary email HTML — with no
 * server and no extra rendering dependency. The body is the same sanitized HTML
 * shown in the reader, so blocked trackers stay blocked in the PDF.
 */

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtAddr(a: EmailAddress): string {
  if (a.name && a.address) return `${a.name} <${a.address}>`;
  return a.address ?? a.name ?? "(unknown)";
}

function addrRow(label: string, list: EmailAddress[]): string {
  if (list.length === 0) return "";
  return `<tr><td class="k">${label}</td><td>${esc(list.map(fmtAddr).join(", "))}</td></tr>`;
}

export function exportEmailPdf(email: ParsedEmail, bodyHtml: string): void {
  if (typeof document === "undefined") return;

  const dateStr = email.date ? new Date(email.date).toLocaleString() : "";
  const header = `
    <div class="a-hdr">
      <h1>${esc(email.subject || "(no subject)")}</h1>
      <table>
        ${addrRow("From", email.from)}
        ${addrRow("To", email.to)}
        ${addrRow("Cc", email.cc)}
        ${dateStr ? `<tr><td class="k">Date</td><td>${esc(dateStr)}</td></tr>` : ""}
      </table>
    </div>`;

  const doc = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(
    email.subject || "email"
  )}</title>
<style>
  @page { margin: 16mm; }
  html, body { margin: 0; }
  body { font: 13px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; color: #111; }
  .a-hdr { border-bottom: 1px solid #ddd; padding-bottom: 12px; margin-bottom: 16px; }
  .a-hdr h1 { font-size: 18px; margin: 0 0 10px; line-height: 1.3; word-break: break-word; }
  .a-hdr table { border-collapse: collapse; font-size: 12px; }
  .a-hdr td { padding: 1px 0; vertical-align: top; }
  .a-hdr td.k { color: #666; padding-right: 12px; white-space: nowrap; }
  img { max-width: 100%; height: auto; }
  a { color: #0645ad; word-break: break-word; }
  pre { white-space: pre-wrap; font-family: inherit; }
</style></head><body>${header}<div class="a-body">${bodyHtml}</div></body></html>`;

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;";
  document.body.appendChild(iframe);

  const cleanup = () => setTimeout(() => iframe.remove(), 1000);

  iframe.onload = () => {
    const win = iframe.contentWindow;
    const cdoc = iframe.contentDocument;
    if (!win || !cdoc) {
      cleanup();
      return;
    }
    // Wait for any images to finish so they aren't missing from the PDF.
    const imgs = Array.from(cdoc.images);
    Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((r) => {
              img.onload = img.onerror = () => r(null);
            })
      )
    ).then(() => {
      setTimeout(() => {
        try {
          win.focus();
          win.print();
        } catch {
          /* print unavailable */
        }
        cleanup();
      }, 50);
    });
  };

  iframe.srcdoc = doc;
}
