import type { ParsedEmail, WorkerRequest, WorkerResponse } from "@/lib/types";

/**
 * Main-thread client for the parser worker. Owns a single long-lived worker and
 * multiplexes requests over it with incrementing ids. Lazy — the worker is only
 * spun up on first parse.
 */
class ParserClient {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<
    number,
    { resolve: (e: ParsedEmail) => void; reject: (err: Error) => void }
  >();

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL("../workers/parser.worker.ts", import.meta.url)
      );
      this.worker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
        const res = ev.data;
        const entry = this.pending.get(res.id);
        if (!entry) return;
        this.pending.delete(res.id);
        if (res.ok) entry.resolve(res.email);
        else entry.reject(new Error(res.error));
      };
      this.worker.onerror = (e) => {
        // Reject everything in flight if the worker itself dies.
        for (const [, entry] of this.pending) {
          entry.reject(new Error(e.message || "Parser worker crashed"));
        }
        this.pending.clear();
      };
    }
    return this.worker;
  }

  parse(bytes: ArrayBuffer, includeAttachmentData = true): Promise<ParsedEmail> {
    const worker = this.ensureWorker();
    const id = ++this.seq;
    const req: WorkerRequest = { id, type: "parse", bytes, includeAttachmentData };
    return new Promise<ParsedEmail>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      // Transfer the ArrayBuffer to avoid a copy.
      worker.postMessage(req, [bytes]);
    });
  }
}

let singleton: ParserClient | null = null;

export function getParserClient(): ParserClient {
  if (!singleton) singleton = new ParserClient();
  return singleton;
}
