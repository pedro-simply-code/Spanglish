import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getB2PlaybackUrl, isBackblazeConfigured, putB2Object } from "@/server/storage/b2";

/** Max size per file uploaded with an academy message (10 MB). */
export const MAX_MESSAGE_ATTACHMENT_BYTES = 10 * 1024 * 1024;

/** Max files per message. */
export const MAX_MESSAGE_ATTACHMENTS = 5;

const KEY_PATTERN =
  /^message-attachments\/[a-zA-Z0-9_-]+\/[a-f0-9-]{36}\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|zip|jpg|jpeg|png|webp|gif)$/;

const localRoot = path.join(process.cwd(), "storage");

const EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
  "text/plain": "txt",
  "application/zip": "zip",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export function isMessageAttachmentKey(key: string) {
  return KEY_PATTERN.test(key);
}

export async function saveMessageAttachment(input: {
  ownerUserId: string;
  body: Buffer;
  contentType: string;
}): Promise<{ key: string; contentType: string; sizeBytes: number } | null> {
  const base = input.contentType.split(";")[0]!.trim().toLowerCase();
  const extension = EXTENSIONS[base];
  if (!extension) return null;

  const key = `message-attachments/${input.ownerUserId}/${randomUUID()}.${extension}`;
  if (isBackblazeConfigured()) {
    await putB2Object({ key, body: input.body, contentType: base });
  } else {
    const filePath = path.join(localRoot, key);
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(filePath, input.body);
  }

  return { key, contentType: base, sizeBytes: input.body.length };
}

export async function openMessageAttachment(key: string) {
  if (!isMessageAttachmentKey(key)) return null;
  if (isBackblazeConfigured()) {
    const url = await getB2PlaybackUrl(key, 60 * 30);
    return url ? { url } : null;
  }
  try {
    const body = await readFile(path.join(localRoot, key));
    const extension = key.split(".").pop() ?? "bin";
    const contentType =
      Object.entries(EXTENSIONS).find(([, ext]) => ext === extension)?.[0] ?? "application/octet-stream";
    return { body, contentType };
  } catch {
    return null;
  }
}