//! eml-parser — the Rust core, compiled to WebAssembly.
//!
//! Design notes:
//! * The *pure* parsing logic lives in `parse_message` and returns a plain,
//!   `Serialize`-able `ParsedEmail`. It has no `wasm_bindgen` in its signature,
//!   so it can be unit-tested on the host target with `cargo test`.
//! * The `#[wasm_bindgen]` wrapper (`parse_eml`) is a thin adapter that hands
//!   the struct to JS via `serde_wasm_bindgen`, so the UI receives a typed
//!   object instead of a string it has to re-parse.

use serde::Serialize;
use wasm_bindgen::prelude::*;

use mail_parser::{Address, MessageParser, MimeHeaders};

/// A single parsed address (name + email).
#[derive(Serialize, Default, Clone)]
pub struct EmailAddress {
    pub name: Option<String>,
    pub address: Option<String>,
}

/// Metadata about one attachment. We deliberately do NOT ship the raw bytes in
/// the summary payload for large batches; `data_base64` is populated on demand.
#[derive(Serialize, Default, Clone)]
pub struct Attachment {
    pub filename: Option<String>,
    pub content_type: Option<String>,
    pub size: usize,
    pub is_inline: bool,
    /// Content-ID, used to resolve `cid:` references in inline images.
    pub content_id: Option<String>,
    /// Base64 of the attachment bytes. Present when `include_attachment_data` is set.
    pub data_base64: Option<String>,
}

/// The fully parsed email, ready to serialize to a JS object.
#[derive(Serialize, Default)]
pub struct ParsedEmail {
    pub subject: Option<String>,
    pub from: Vec<EmailAddress>,
    pub to: Vec<EmailAddress>,
    pub cc: Vec<EmailAddress>,
    pub bcc: Vec<EmailAddress>,
    pub reply_to: Vec<EmailAddress>,
    /// RFC 3339 timestamp if the Date header parsed.
    pub date: Option<String>,

    // --- Threading signals (used by the batch/archive phase) ---
    pub message_id: Option<String>,
    pub in_reply_to: Vec<String>,
    pub references: Vec<String>,

    // --- Bodies ---
    pub html_body: Option<String>,
    pub text_body: Option<String>,

    pub attachments: Vec<Attachment>,
    /// Non-fatal issues encountered while parsing (surfaced in the UI).
    pub warnings: Vec<String>,
}

/// Convert mail-parser's address representation into our flat list.
fn collect_addresses(addr: Option<&Address>) -> Vec<EmailAddress> {
    let mut out = Vec::new();
    if let Some(addr) = addr {
        for a in addr.iter() {
            out.push(EmailAddress {
                name: a.name().map(|s| s.to_string()),
                address: a.address().map(|s| s.to_string()),
            });
        }
    }
    out
}

/// Pure parsing entry point. Host-testable, no wasm in the signature.
pub fn parse_message(raw: &[u8]) -> ParsedEmail {
    let mut out = ParsedEmail::default();

    let message = match MessageParser::default().parse(raw) {
        Some(m) => m,
        None => {
            out.warnings
                .push("Message could not be parsed as RFC 5322 / MIME.".to_string());
            return out;
        }
    };

    out.subject = message.subject().map(|s| s.to_string());
    out.from = collect_addresses(message.from());
    out.to = collect_addresses(message.to());
    out.cc = collect_addresses(message.cc());
    out.bcc = collect_addresses(message.bcc());
    out.reply_to = collect_addresses(message.reply_to());

    out.date = message.date().map(|d| d.to_rfc3339());

    out.message_id = message.message_id().map(|s| s.to_string());
    out.in_reply_to = message
        .in_reply_to()
        .as_text_list()
        .map(|v| v.into_iter().map(|s| s.to_string()).collect())
        .unwrap_or_default();
    out.references = message
        .references()
        .as_text_list()
        .map(|v| v.into_iter().map(|s| s.to_string()).collect())
        .unwrap_or_default();

    // Prefer the richest available body; keep both so the UI can offer a
    // "view plain text" fallback.
    out.html_body = message.body_html(0).map(|c| c.to_string());
    out.text_body = message.body_text(0).map(|c| c.to_string());

    for part in message.attachments() {
        let content_type = part
            .content_type()
            .map(|ct| match ct.subtype() {
                Some(sub) => format!("{}/{}", ct.ctype(), sub),
                None => ct.ctype().to_string(),
            });

        let content_id = part.content_id().map(|s| s.to_string());
        out.attachments.push(Attachment {
            filename: part.attachment_name().map(|s| s.to_string()),
            content_type,
            size: part.contents().len(),
            // Inline parts are the ones referenced from the HTML via `cid:`,
            // which is exactly the set that carries a Content-ID.
            is_inline: content_id.is_some(),
            content_id,
            data_base64: None,
        });
    }

    out
}

/// WASM entry point. Returns the parsed email as a JS object.
///
/// `include_attachment_data`: when true, attachment bytes are base64-encoded
/// into each attachment (used by the single-email path where the user may
/// open/save attachments). For large batch imports, pass `false` and fetch
/// attachment bytes lazily.
#[wasm_bindgen]
pub fn parse_eml(raw: &[u8], include_attachment_data: bool) -> Result<JsValue, JsValue> {
    #[cfg(feature = "console_error_panic_hook")]
    console_error_panic_hook::set_once();

    let mut parsed = parse_message(raw);

    if include_attachment_data {
        // Re-walk to attach bytes only when asked, keeping the common path lean.
        if let Some(message) = MessageParser::default().parse(raw) {
            use base64::{engine::general_purpose::STANDARD, Engine as _};
            for (att, part) in parsed.attachments.iter_mut().zip(message.attachments()) {
                att.data_base64 = Some(STANDARD.encode(part.contents()));
            }
        }
    }

    serde_wasm_bindgen::to_value(&parsed).map_err(|e| JsValue::from_str(&e.to_string()))
}

/// Cheap version string so the JS side can confirm the wasm actually loaded.
#[wasm_bindgen]
pub fn parser_version() -> String {
    env!("CARGO_PKG_VERSION").to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE: &[u8] = b"From: Alice <alice@example.com>\r\n\
To: Bob <bob@example.com>\r\n\
Subject: Hello\r\n\
Message-ID: <abc123@example.com>\r\n\
Date: Mon, 20 Jul 2026 10:00:00 +0000\r\n\
Content-Type: text/plain\r\n\
\r\n\
Hello Bob, this is a test.\r\n";

    #[test]
    fn parses_basic_headers() {
        let p = parse_message(SAMPLE);
        assert_eq!(p.subject.as_deref(), Some("Hello"));
        assert_eq!(p.from.len(), 1);
        assert_eq!(p.from[0].address.as_deref(), Some("alice@example.com"));
        assert_eq!(p.message_id.as_deref(), Some("abc123@example.com"));
        assert!(p.text_body.as_deref().unwrap().contains("Hello Bob"));
    }

    #[test]
    fn empty_input_is_graceful() {
        let p = parse_message(b"");
        assert!(!p.warnings.is_empty() || p.subject.is_none());
    }
}
