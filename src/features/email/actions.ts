"use server";

import { getTranslations } from "next-intl/server";
import { getActor } from "@/server/auth/session";
import type { EmailFilterId } from "@/features/email/types";
import type { AcademyMessageAttachmentMeta } from "@/server/db/schema";
import {
  getMailboxMessageById,
  listMailboxPage,
  listMessageThread,
  markMessageRead,
  sendAcademyMessage,
  toggleMessageImportant,
  toggleMessageStarred,
  trashMessage,
} from "@/server/messages/mailbox";
import {
  deleteMessageDraft,
  listMessageDrafts,
  upsertMessageDraft,
} from "@/server/messages/drafts";
import { searchGlobal } from "@/server/search/global-search";
import {
  listClassContactRecipients,
  searchMessageRecipients,
  verifyMessageRecipient,
} from "@/server/messages/recipients";
import {
  MAX_MESSAGE_ATTACHMENT_BYTES,
  saveMessageAttachment,
} from "@/server/storage/message-attachments";

export async function sendAcademyMessageAction(input: {
  toEmails: string[];
  subject: string;
  body: string;
  attachments?: AcademyMessageAttachmentMeta[];
  sessionId?: string | null;
  replyToMessageId?: string | null;
  threadId?: string | null;
  draftId?: string | null;
}) {
  const actor = await getActor();
  const result = await sendAcademyMessage(actor, input);
  if (result.ok && input.draftId) {
    await deleteMessageDraft(actor.userId, input.draftId);
  }
  return result;
}

export async function saveMessageDraftAction(input: {
  draftId?: string | null;
  toEmails: string[];
  subject: string;
  body: string;
  attachments?: AcademyMessageAttachmentMeta[];
  sessionId?: string | null;
}) {
  const actor = await getActor();
  const draftId = await upsertMessageDraft({
    userId: actor.userId,
    draftId: input.draftId,
    toEmails: input.toEmails,
    subject: input.subject,
    body: input.body,
    attachments: input.attachments,
    sessionId: input.sessionId,
  });
  return { ok: true as const, draftId };
}

export async function listMessageDraftsAction() {
  const actor = await getActor();
  return listMessageDrafts(actor.userId);
}

export async function deleteMessageDraftAction(draftId: string) {
  const actor = await getActor();
  if (!draftId) return { ok: false as const };
  await deleteMessageDraft(actor.userId, draftId);
  return { ok: true as const };
}

export async function searchGlobalAction(query: string) {
  const actor = await getActor();
  return searchGlobal(actor.userId, query);
}

export async function listMessageThreadAction(threadId: string) {
  const actor = await getActor();
  return listMessageThread(actor.userId, threadId);
}

/** Client polling: current mailbox page without a full route refresh. */
export async function listMailboxPageAction(input: {
  filter: EmailFilterId;
  search?: string;
  sessionId?: string | null;
  page?: number;
}) {
  const actor = await getActor();
  return listMailboxPage(actor.userId, input);
}

export async function getMailboxMessageAction(messageId: string) {
  const actor = await getActor();
  return getMailboxMessageById(actor.userId, messageId);
}

export async function markMessageReadAction(messageId: string) {
  const actor = await getActor();
  await markMessageRead(actor.userId, messageId);
  // In-app mailbox is client-synced; avoid revalidatePath here (was re-rendering the whole page).
  return { ok: true as const };
}

export async function toggleMessageStarredAction(messageId: string) {
  const actor = await getActor();
  await toggleMessageStarred(actor.userId, messageId);
  return { ok: true as const };
}

export async function toggleMessageImportantAction(messageId: string) {
  const actor = await getActor();
  await toggleMessageImportant(actor.userId, messageId);
  return { ok: true as const };
}

export async function trashMessageAction(messageId: string) {
  const actor = await getActor();
  await trashMessage(actor.userId, messageId);
  return { ok: true as const };
}

export async function searchMessageRecipientsAction(query: string) {
  const actor = await getActor();
  return searchMessageRecipients(actor.userId, query);
}

export async function verifyMessageRecipientAction(email: string) {
  const actor = await getActor();
  return verifyMessageRecipient(actor.userId, email);
}

export async function listClassContactRecipientsAction() {
  const actor = await getActor();
  return listClassContactRecipients(actor.userId);
}

export async function uploadMessageAttachmentAction(formData: FormData) {
  const actor = await getActor();
  const t = await getTranslations("apps");
  const file = formData.get("file");
  if (!(file instanceof Blob) || !file.size) {
    return { ok: false as const, message: (await t)("email.compose.attachmentsMissing") };
  }
  if (file.size > MAX_MESSAGE_ATTACHMENT_BYTES) {
    return { ok: false as const, message: (await t)("email.compose.attachmentsTooLarge") };
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const saved = await saveMessageAttachment({
    ownerUserId: actor.userId,
    body: buffer,
    contentType: file.type || "application/octet-stream",
  });
  if (!saved) {
    return { ok: false as const, message: (await t)("email.compose.attachmentsUnsupported") };
  }

  const fileName = file instanceof File && file.name ? file.name : `attachment.${saved.key.split(".").pop()}`;

  return {
    ok: true as const,
    key: saved.key,
    fileName,
    contentType: saved.contentType,
    sizeBytes: saved.sizeBytes,
  };
}