# EML Viewer — local & private

A privacy-first `.eml` viewer that runs entirely in your browser. Emails are
parsed by a **Rust engine compiled to WebAssembly**, rendered through a
hardened sanitization pipeline, and **never leave your machine**. There is no
backend — the whole app is a static export.

This repository is **Phase 0 + Phase 1** of a larger plan (single-email
fidelity first; batch/archive threading later). See `PLAN` notes at the bottom.

---

## Why this stack

| Layer | Choice | Reason |
| --- | --- | --- |
| Parser | Rust + [`mail-parser`](https://crates.io/crates/mail-parser) → WASM | Best real-world MIME tolerance; runs off-thread in a Web Worker. |
| App | Next.js (App Router, **static export**) | No server = the privacy guarantee is structural. Also the stack recruiters screen for. |
| UI | Vercel/Geist design language + shadcn-style components | Clean, high-contrast, dark-mode-first. |
| Safety | DOMPurify + sandboxed `<iframe>` + strict CSP | Three independent layers against hostile email HTML. |

> **On Next.js:** because the privacy model forbids a server, this uses
> `output: 'export'` — so SSR/RSC/API routes are intentionally unused. Next is
> here for routing/DX/deploy ergonomics and ecosystem familiarity, not
> server rendering. The interesting engineering is running a Rust→WASM parser
> in a Web Worker under Next's bundler.

---

## The privacy model (three layers)

1. **No network egress.** `connect-src 'self'` in the CSP means the page can
   only talk to its own origin (to load the local wasm). With no backend,
   there is nowhere for data to go.
2. **Remote content blocked by default.** Tracking pixels, remote images, and
   remote CSS backgrounds are stripped before render (`src/lib/sanitize.ts`).
   A per-email toggle lets you opt in.
3. **Sandboxed rendering.** Email HTML is sanitized with DOMPurify **and**
   rendered inside `<iframe sandbox>` with scripts disabled — so message
   content can never touch the app, its storage, or the network.

Try it: load `public/samples/tracking-pixel-demo.eml` and watch the
"3 remote resources blocked" badge. Open your browser's Network tab — it stays
empty.

---

## Getting started

Prereqs: **Node 20+**, **Rust** (stable), and
[`wasm-pack`](https://rustwasm.github.io/wasm-pack/installer/).

```bash
# 1. install JS deps and compile the Rust parser to WASM
npm run setup          # == npm install && npm run build:wasm

# 2. run the dev server
npm run dev            # http://localhost:3000

# 3. production static export
npm run build          # outputs to ./out (fully static)
```

If you skip `npm run build:wasm`, the app still builds and runs, but parsing
will report "run npm run build:wasm" — the wasm is loaded at runtime from
`/public/wasm`, decoupled from the Next build on purpose.

`wasm-pack` needs the wasm target once:

```bash
rustup target add wasm32-unknown-unknown
```

---

## Project layout

```
crate/                     Rust WASM parser
  src/lib.rs               parse_message() (host-testable) + #[wasm_bindgen] parse_eml()
src/
  app/
    layout.tsx             Geist fonts, theme, Content-Security-Policy
    page.tsx               drop → read flow
  workers/
    parser.worker.ts       loads wasm at runtime, parses off the main thread
  lib/
    parserClient.ts        main-thread ↔ worker bridge
    sanitize.ts            DOMPurify config + remote-content stripping
    types.ts               TS mirror of the Rust ParsedEmail struct
  components/
    DropZone / EmailReader / RawSourceView / ThemeToggle
    ui/                    button, card, badge (shadcn-style primitives)
public/
  wasm/                    ← wasm-pack output (gitignored)
  samples/                 demo emails
```

## Testing the Rust core

The parsing logic is host-testable without wasm:

```bash
cd crate && cargo test
```

---

## Roadmap

- **Phase 0/1 (this repo):** Rust→WASM parser in a worker, safe single-email
  rendering, Geist/shadcn shell.
- **Phase 2:** batch import (folder/zip), OPFS + IndexedDB storage.
- **Phase 3:** JWZ threading → conversation view.
- **Phase 4:** heuristic categorization, faceted search.
- **Phase 5:** service worker / offline build, "verify no network" panel.

## Production hardening notes

- Serve the CSP as a real **HTTP header** (stronger than the `<meta>` tag used
  here for static export), and drop `'unsafe-inline'` for scripts by moving to
  a nonce/hash strategy (requires a server or precomputed hashes).
- Request **persistent storage** before relying on IndexedDB/OPFS for archives.

## License

MIT
