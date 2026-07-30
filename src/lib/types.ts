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
