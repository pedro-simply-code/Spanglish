import DOMPurify from "isomorphic-dompurify";

const ALLOWED_TAGS = [
  "p",
  "h1",
  "h2",
  "h3",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "a",
  "br",
  "div",
  "span",
  "blockquote",
];

/** Allowlist sanitizer for academy message HTML composed in the rich editor. */
export function sanitizeMessageHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ["href", "target", "rel"],
    ALLOW_DATA_ATTR: false,
  });
}

export function plainTextFromMessageBody(body: string): string {
  const trimmed = body.trim();
  if (trimmed.startsWith("<")) {
    return DOMPurify.sanitize(trimmed, { ALLOWED_TAGS: [] }).replace(/\s+/g, " ").trim();
  }
  return trimmed;
}

export function isMessageHtmlBody(body: string): boolean {
  return body.trim().startsWith("<");
}