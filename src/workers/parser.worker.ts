/// <reference lib="webworker" />
/**
 * Parser Web Worker.
 *
 * All MIME parsing happens here, off the main thread, so importing a big
 * mailbox never freezes the UI. The Rust/WASM module is loaded at RUNTIME from
 * /wasm (populated by `npm run build:wasm`), NOT bundled by webpack — the
 * `webpackIgnore` comment keeps `next build` working even before the wasm is
 * compiled.
 */
import type { WorkerRequest, WorkerResponse, ParsedEmail } from "@/lib/types";

type WasmModule = {
  default: (input?: unknown) => Promise<unknown>;
  parse_eml: (bytes: Uint8Array, includeAttachmentData: boolean) => ParsedEmail;
  parser_version: () => string;
};

let wasmPromise: Promise<WasmModule> | null = null;

async function loadWasm(): Promise<WasmModule> {
  if (!wasmPromise) {
    wasmPromise = (async () => {
      // Runtime-only path (served from /public/wasm). A variable specifier keeps
      // TypeScript from trying to resolve it; `webpackIgnore` keeps webpack from
      // bundling it — so `next build` works before the wasm is even compiled.
      const wasmUrl = "/wasm/eml_parser.js";
      const mod = (await import(/* webpackIgnore: true */ wasmUrl)) as unknown as WasmModule;
      // Initializes the wasm; fetches /wasm/eml_parser_bg.wasm alongside the glue.
      await mod.default();
      return mod;
    })();
  }
  return wasmPromise;
}

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  if (req.type !== "parse") return;

  try {
    const wasm = await loadWasm();
    const email = wasm.parse_eml(new Uint8Array(req.bytes), req.includeAttachmentData);
    const res: WorkerResponse = { id: req.id, ok: true, email };
    self.postMessage(res);
  } catch (err) {
    const res: WorkerResponse = {
      id: req.id,
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Parser failed to load. Did you run `npm run build:wasm`?",
    };
    self.postMessage(res);
  }
};
