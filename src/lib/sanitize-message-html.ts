import sanitizeHtml from "sanitize-html";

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

const sanitizeOptions: sanitizeHtml.IOptions = {
  allowedTags: ALLOWED_TAGS,
  allowedAttributes: { a: ["href", "target", "rel"] },
};

/** Allowlist sanitizer for academy message HTML composed in the rich editor. */
export function sanitizeMessageHtml(html: string): string {
  return sanitizeHtml(html, sanitizeOptions);
}

export function plainTextFromMessageBody(body: string): string {
  const trimmed = body.trim();
  if (trimmed.startsWith("<")) {
    return sanitizeHtml(trimmed, { allowedTags: [] }).replace(/\s+/g, " ").trim();
  }
  return trimmed;
}

export function isMessageHtmlBody(body: string): boolean {
  return body.trim().startsWith("<");
}