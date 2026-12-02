import "server-only";

import { randomUUID } from "node:crypto";
import { alias } from "drizzle-orm/pg-core";
import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import type { Email } from "@/features/email";
import type { EmailFilterId } from "@/features/email";
import { DEFAULT_PAGE_SIZE, pageOffset } from "@/lib/pagination";
import type { AuthSession } from "@/lib/auth-types";
import { isMessageHtmlBody, plainTextFromMessageBody, sanitizeMessageHtml } from "@/lib/sanitize-message-html";
import { recordAuditEvent, requestContextFromHeaders } from "@/server/audit/audit-log";
import { db } from "@/server/db";
import { academyMessages, type AcademyMessageAttachmentMeta, users } from "@/server/db/schema";
import { isMessageAttachmentKey } from "@/server/storage/message-attachments";
import { sendTransactionalEmail } from "@/server/email/send-transactional";
import { getPreferences } from "@/server/notifications/deliver";

const MAX_SUBJECT = 200;
const MAX_BODY = 20_000;

type AppsTranslator = Awaited<ReturnType<typeof getTranslations<"apps">>>;

/** Persists a message in /apps/email only (never SMTP/Postmark). */
export async function insertPlatformMessage(input: {
  senderUserId: string;
  recipientUserId: string;
  subject: string;
  body: string;
  attachments?: AcademyMessageAttachmentMeta[];
  sessionId?: string | null;
  threadId?: string | null;
  externalDelivered?: boolean;
}) {
  const id = randomUUID();
  const threadId = input.threadId ?? id;
  await db.insert(academyMessages).values({
    id,
    senderUserId: input.senderUserId,
    recipientUserId: input.recipientUserId,
    subject: input.subject.slice(0, MAX_SUBJECT),
    body: input.body.slice(0, MAX_BODY),
    attachments: input.attachments ?? [],
    sessionId: input.sessionId ?? null,
    threadId,
    externalDelivered: input.externalDelivered ?? false,
  });
  return id;
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

const URL_IN_TEXT =
  /(\bhttps?:\/\/[^\s<]+[^\s<.,;:!?)\"']|\b\/(?:apply|join\/manager)(?:\?[^\s<]*)?)/g;

function linkifyEscapedText(escaped: string) {
  return escaped.replace(URL_IN_TEXT, (raw) => {
    const safeHref = escapeHtml(raw);
    return `<a href="${safeHref}" rel="noopener noreferrer" style="color:inherit;text-decoration:underline">${raw}</a>`;
  });
}

function bodyToHtml(body: string) {
  if (isMessageHtmlBody(body)) {
    return sanitizeMessageHtml(body);
  }
  return body
    .split(/\n{2,}/)
    .map((paragraph) => {
      const escaped = escapeHtml(paragraph).replaceAll("\n", "<br/>");
      return `<p>${linkifyEscapedText(escaped)}</p>`;
    })
    .join("");
}

function formatAttachmentSize(sizeBytes: number) {
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`;
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function attachmentIconPath(contentType: string) {
  if (contentType.startsWith("image/")) return "/images/chat/icon-figma.svg";
  if (contentType.includes("pdf")) return "/images/svgs/icon-inbox.svg";
  if (contentType.includes("zip")) return "/images/chat/icon-zip-folder.svg";
  return "/images/svgs/icon-briefcase.svg";
}

type MessageRow = {
  id: string;
  subject: string;
  body: string;
  attachments: AcademyMessageAttachmentMeta[];
  createdAt: Date;
  readAt: Date | null;
  starredByRecipient: boolean;
  importantByRecipient: boolean;
  senderTrashedAt: Date | null;
  recipientTrashedAt: Date | null;
  externalDelivered: boolean;
  threadId: string;
  sessionId: string | null;
  senderId: string;
  senderName: string;
  senderEmail: string;
  senderImage: string | null;
  recipientId: string;
  recipientName: string;
  recipientEmail: string;
};

function mailboxSearchWhere(term: string | undefined) {
  const trimmed = term?.trim();
  const searchPattern = trimmed ? `%${trimmed.replaceAll("%", "").replaceAll("_", "")}%` : "";
  if (!trimmed || !searchPattern) return null;
  return or(ilike(academyMessages.subject, searchPattern), ilike(academyMessages.body, searchPattern));
}

function mailboxListWhere(
  userId: string,
  input: { filter: EmailFilterId; search?: string; sessionId?: string | null },
) {
  const filterWhere = mailboxFilterWhere(userId, input.filter);
  const sessionWhere = input.sessionId
    ? and(filterWhere, eq(academyMessages.sessionId, input.sessionId))
    : filterWhere;
  const searchWhere = mailboxSearchWhere(input.search);
  return searchWhere ? and(sessionWhere, searchWhere) : sessionWhere;
}

function mailboxFilterWhere(userId: string, filter: EmailFilterId) {
  switch (filter) {
    case "sent":
      return and(eq(academyMessages.senderUserId, userId), isNull(academyMessages.senderTrashedAt));
    case "trash":
      return or(
        and(eq(academyMessages.recipientUserId, userId), isNotNull(academyMessages.recipientTrashedAt)),
        and(eq(academyMessages.senderUserId, userId), isNotNull(academyMessages.senderTrashedAt)),
      );
    case "starred":
      return and(
        eq(academyMessages.recipientUserId, userId),
        isNull(academyMessages.recipientTrashedAt),
        eq(academyMessages.starredByRecipient, true),
      );
    case "important":
      return and(
        eq(academyMessages.recipientUserId, userId),
        isNull(academyMessages.recipientTrashedAt),
        eq(academyMessages.importantByRecipient, true),
      );
    default:
      return and(eq(academyMessages.recipientUserId, userId), isNull(academyMessages.recipientTrashedAt));
  }
}

const messageRowSelect = (sender: ReturnType<typeof alias>, recipient: ReturnType<typeof alias>) => ({
  id: academyMessages.id,
  subject: academyMessages.subject,
  body: academyMessages.body,
  attachments: academyMessages.attachments,
  createdAt: academyMessages.createdAt,
  readAt: academyMessages.readAt,
  starredByRecipient: academyMessages.starredByRecipient,
  importantByRecipient: academyMessages.importantByRecipient,
  senderTrashedAt: academyMessages.senderTrashedAt,
  recipientTrashedAt: academyMessages.recipientTrashedAt,
  externalDelivered: academyMessages.externalDelivered,
  threadId: academyMessages.threadId,
  sessionId: academyMessages.sessionId,
  senderId: academyMessages.senderUserId,
  senderName: sender.name,
  senderEmail: sender.email,
  senderImage: sender.image,
  recipientId: academyMessages.recipientUserId,
  recipientName: recipient.name,
  recipientEmail: recipient.email,
});

async function fetchMailboxRows(
  userId: string,
  input: { filter: EmailFilterId; search?: string; sessionId?: string | null; limit: number; offset: number },
): Promise<MessageRow[]> {
  const where = mailboxListWhere(userId, input);
  const sender = alias(users, "message_sender");
  const recipient = alias(users, "message_recipient");

  const latestInThread = db
    .select({
      threadId: academyMessages.threadId,
      maxCreated: sql<Date>`max(${academyMessages.createdAt})`.as("max_created"),
    })
    .from(academyMessages)
    .where(where)
    .groupBy(academyMessages.threadId)
    .as("latest_in_thread");

  const rows = await db
    .select(messageRowSelect(sender, recipient))
    .from(academyMessages)
    .innerJoin(latestInThread, eq(academyMessages.threadId, latestInThread.threadId))
    .innerJoin(sender, eq(academyMessages.senderUserId, sender.id))
    .innerJoin(recipient, eq(academyMessages.recipientUserId, recipient.id))
    .where(and(where, eq(academyMessages.createdAt, latestInThread.maxCreated)))
    .orderBy(desc(academyMessages.createdAt))
    .limit(input.limit)
    .offset(input.offset);

  return rows;
}

async function countMailboxRows(
  userId: string,
  filter: EmailFilterId,
  search?: string,
  sessionId?: string | null,
): Promise<number> {
  const where = mailboxListWhere(userId, { filter, search, sessionId });

  const rows = await db
    .select({ value: sql<number>`count(distinct ${academyMessages.threadId})::int` })
    .from(academyMessages)
    .where(where);
  return Number(rows[0]?.value ?? 0);
}

function isReplySubject(subject: string) {
  return /^re:\s*/i.test(subject.trim());
}

/** Reuse an existing conversation when replying or continuing a class thread. */
async function findParticipantThreadId(
  actorUserId: string,
  recipientUserId: string,
  sessionId: string | null,
  subject: string,
): Promise<string | undefined> {
  const between = or(
    and(eq(academyMessages.senderUserId, actorUserId), eq(academyMessages.recipientUserId, recipientUserId)),
    and(eq(academyMessages.senderUserId, recipientUserId), eq(academyMessages.recipientUserId, actorUserId)),
  );

  if (sessionId) {
    const rows = await db
      .select({ threadId: academyMessages.threadId })
      .from(academyMessages)
      .where(and(between, eq(academyMessages.sessionId, sessionId)))
      .orderBy(desc(academyMessages.createdAt))
      .limit(1);
    if (rows[0]) return rows[0].threadId;
  }

  if (isReplySubject(subject)) {
    const rows = await db
      .select({ threadId: academyMessages.threadId })
      .from(academyMessages)
      .where(between)
      .orderBy(desc(academyMessages.createdAt))
      .limit(1);
    return rows[0]?.threadId;
  }

  return undefined;
}

async function threadMessageCounts(threadIds: string[]): Promise<Map<string, number>> {
  if (threadIds.length === 0) return new Map();
  const rows = await db
    .select({
      threadId: academyMessages.threadId,
      value: sql<number>`count(*)::int`,
    })
    .from(academyMessages)
    .where(inArray(academyMessages.threadId, threadIds))
    .groupBy(academyMessages.threadId);
  return new Map(rows.map((row) => [row.threadId, Number(row.value)]));
}

async function rowToEmail(
  row: MessageRow,
  viewerId: string,
  t: AppsTranslator,
  threadCounts: Map<string, number>,
): Promise<Email> {
  const isInbox = row.recipientId === viewerId;
  const isSent = row.senderId === viewerId;
  const trashed = isInbox
    ? Boolean(row.recipientTrashedAt)
    : isSent
      ? Boolean(row.senderTrashedAt)
      : false;

  const counterpartName = isInbox ? row.senderName : row.recipientName;
  const counterpartEmail = isInbox ? row.senderEmail : row.recipientEmail;
  const attachments = (row.attachments ?? []).map((file, index) => ({
    id: `${row.id}-${index}`,
    image: attachmentIconPath(file.contentType),
    title: file.fileName,
    fileSize: formatAttachmentSize(file.sizeBytes),
    href: `/api/message-attachments?key=${encodeURIComponent(file.key)}`,
  }));

  return {
    id: row.id,
    from: isSent ? t("email.prefix.to", { name: row.recipientName }) : row.senderName,
    thumbnail: isInbox ? row.senderImage ?? "" : "",
    subject: row.subject,
    time: row.createdAt,
    To: isInbox ? t("email.prefix.from", { email: row.senderEmail }) : row.recipientEmail,
    emailExcerpt: plainTextFromMessageBody(row.body).slice(0, 120),
    emailContent: bodyToHtml(row.body),
    unread: isInbox && !row.readAt,
    attachment: attachments.length > 0,
    starred: isInbox && row.starredByRecipient,
    important: isInbox && row.importantByRecipient,
    inbox: isInbox && !row.recipientTrashedAt,
    sent: isSent && !row.senderTrashedAt,
    draft: false,
    spam: false,
    trash: trashed,
    label: "Academy",
    attachments,
    checked: false,
    mailbox: isInbox ? "inbox" : "sent",
    counterpartEmail,
    counterpartName,
    threadId: row.threadId,
    sessionId: row.sessionId,
    threadMessageCount: threadCounts.get(row.threadId) ?? 1,
  };
}

export async function listMailboxPage(
  userId: string,
  input: {
    filter: EmailFilterId;
    search?: string;
    sessionId?: string | null;
    page?: number;
    pageSize?: number;
  },
): Promise<{ emails: Email[]; total: number; page: number; pageSize: number }> {
  await connection();
  const page = input.page && input.page > 0 ? input.page : 1;
  const pageSize = input.pageSize ?? DEFAULT_PAGE_SIZE;
  const offset = pageOffset(page, pageSize);
  const [total, rows] = await Promise.all([
    countMailboxRows(userId, input.filter, input.search, input.sessionId),
    fetchMailboxRows(userId, {
      filter: input.filter,
      search: input.search,
      sessionId: input.sessionId,
      limit: pageSize,
      offset,
    }),
  ]);
  const t = await getTranslations("apps");
  const counts = await threadMessageCounts(rows.map((row) => row.threadId));
  const emails = await Promise.all(rows.map((row) => rowToEmail(row, userId, t, counts)));
  return { emails, total, page, pageSize };
}

export async function getMailboxMessageById(userId: string, messageId: string): Promise<Email | null> {
  await connection();
  const sender = alias(users, "message_sender");
  const recipient = alias(users, "message_recipient");
  const rows = await db
    .select(messageRowSelect(sender, recipient))
    .from(academyMessages)
    .innerJoin(sender, eq(academyMessages.senderUserId, sender.id))
    .innerJoin(recipient, eq(academyMessages.recipientUserId, recipient.id))
    .where(
      and(
        eq(academyMessages.id, messageId),
        or(eq(academyMessages.senderUserId, userId), eq(academyMessages.recipientUserId, userId)),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const t = await getTranslations("apps");
  const counts = await threadMessageCounts([row.threadId]);
  return rowToEmail(row, userId, t, counts);
}

/** All messages in a thread the viewer participates in (oldest first). */
export async function listMessageThread(userId: string, threadId: string): Promise<Email[]> {
  await connection();
  const participantCheck = await db
    .select({ id: academyMessages.id })
    .from(academyMessages)
    .where(
      and(
        eq(academyMessages.threadId, threadId),
        or(eq(academyMessages.senderUserId, userId), eq(academyMessages.recipientUserId, userId)),
      ),
    )
    .limit(1);
  if (!participantCheck[0]) return [];

  const sender = alias(users, "message_sender");
  const recipient = alias(users, "message_recipient");
  const visibleToViewer = or(
    and(eq(academyMessages.recipientUserId, userId), isNull(academyMessages.recipientTrashedAt)),
    and(eq(academyMessages.senderUserId, userId), isNull(academyMessages.senderTrashedAt)),
  );

  const rows = await db
    .select(messageRowSelect(sender, recipient))
    .from(academyMessages)
    .innerJoin(sender, eq(academyMessages.senderUserId, sender.id))
    .innerJoin(recipient, eq(academyMessages.recipientUserId, recipient.id))
    .where(and(eq(academyMessages.threadId, threadId), visibleToViewer))
    .orderBy(asc(academyMessages.createdAt));

  const t = await getTranslations("apps");
  const counts = new Map([[threadId, rows.length]]);
  return Promise.all(rows.map((row) => rowToEmail(row, userId, t, counts)));
}

/** @deprecated Prefer {@link listMailboxPage} */
export async function listMailboxForUser(userId: string): Promise<Email[]> {
  const { emails } = await listMailboxPage(userId, { filter: "inbox", page: 1, pageSize: 250 });
  return emails;
}

export async function sendAcademyMessage(
  actor: AuthSession,
  input: {
    toEmails: string[];
    subject: string;
    body: string;
    attachments?: AcademyMessageAttachmentMeta[];
    sessionId?: string | null;
    replyToMessageId?: string | null;
    threadId?: string | null;
  },
) {
  const t = await getTranslations("apps");
  const subject = input.subject.trim().slice(0, MAX_SUBJECT);
  const rawBody = input.body.trim().slice(0, MAX_BODY);
  const body = isMessageHtmlBody(rawBody) ? sanitizeMessageHtml(rawBody) : rawBody;
  const attachments = (input.attachments ?? []).slice(0, 5);
  if (
    attachments.some(
      (file) =>
        !isMessageAttachmentKey(file.key) || !file.key.startsWith(`message-attachments/${actor.userId}/`),
    )
  ) {
    return { ok: false as const, message: t("email.errors.invalidAttachment") };
  }

  const toEmails = [
    ...new Set(
      input.toEmails
        .map((email) => email.trim().toLowerCase())
        .filter((email) => email.length > 0),
    ),
  ];

  if (toEmails.length < 1 || toEmails.some((email) => !email.includes("@"))) {
    return { ok: false as const, message: t("email.errors.invalidRecipient") };
  }
  if (subject.length < 1) return { ok: false as const, message: t("email.errors.subjectRequired") };
  if (plainTextFromMessageBody(body).length < 1 && attachments.length < 1) {
    return { ok: false as const, message: t("email.errors.bodyRequired") };
  }

  const actorEmail = actor.email.trim().toLowerCase();
  if (toEmails.some((email) => email === actorEmail)) {
    return { ok: false as const, message: t("email.errors.selfMessage") };
  }

  const recipientRows = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(
      or(...toEmails.map((email) => sql`lower(${users.email}) = ${email}`)),
    );

  const recipientByEmail = new Map(
    recipientRows.map((row) => [row.email.trim().toLowerCase(), row.id] as const),
  );
  const missing = toEmails.filter((email) => !recipientByEmail.has(email));
  if (missing.length > 0) {
    return { ok: false as const, message: t("email.errors.recipientNotFound") };
  }

  let replyThreadId: string | undefined;
  let replySessionId = input.sessionId ?? null;

  if (input.replyToMessageId) {
    const parentRows = await db
      .select({
        id: academyMessages.id,
        threadId: academyMessages.threadId,
        sessionId: academyMessages.sessionId,
        senderUserId: academyMessages.senderUserId,
        recipientUserId: academyMessages.recipientUserId,
      })
      .from(academyMessages)
      .where(eq(academyMessages.id, input.replyToMessageId))
      .limit(1);
    const parent = parentRows[0];
    if (
      !parent ||
      (parent.senderUserId !== actor.userId && parent.recipientUserId !== actor.userId)
    ) {
      return { ok: false as const, message: t("email.errors.threadNotFound") };
    }
    replyThreadId = parent.threadId || parent.id;
    if (replySessionId == null) replySessionId = parent.sessionId;
  } else if (input.threadId) {
    const threadRows = await db
      .select({ id: academyMessages.id })
      .from(academyMessages)
      .where(
        and(
          eq(academyMessages.threadId, input.threadId),
          or(eq(academyMessages.senderUserId, actor.userId), eq(academyMessages.recipientUserId, actor.userId)),
        ),
      )
      .limit(1);
    if (!threadRows[0]) {
      return { ok: false as const, message: t("email.errors.threadNotFound") };
    }
    replyThreadId = input.threadId;
  }

  const ctx = requestContextFromHeaders(await headers());
  const recipientPrefs = await getPreferences(recipientRows.map((row) => row.id));
  let firstMessageId: string | undefined;
  let sentThreadId: string | undefined;

  for (const toEmail of toEmails) {
    const recipientUserId = recipientByEmail.get(toEmail);
    if (!recipientUserId) continue;

    const recipientRow = recipientRows.find((row) => row.id === recipientUserId);
    let externalDelivered = false;
    const wantsExternalCopy = recipientPrefs.get(recipientUserId)?.academyMailExternalCopy === true;
    if (recipientRow && wantsExternalCopy) {
      const external = await sendTransactionalEmail({
        to: recipientRow.email,
        subject,
        text: plainTextFromMessageBody(body),
        fallbackHint: "In-app inbox still received the message.",
      });
      externalDelivered = external.delivered;
    }

    const inheritedThreadId =
      replyThreadId ??
      (await findParticipantThreadId(actor.userId, recipientUserId, replySessionId, subject));

    const messageId = await insertPlatformMessage({
      senderUserId: actor.userId,
      recipientUserId,
      subject,
      body,
      attachments,
      sessionId: replySessionId,
      threadId: inheritedThreadId,
      externalDelivered,
    });
    const rowThreadId = inheritedThreadId ?? messageId;
    firstMessageId ??= messageId;
    sentThreadId ??= rowThreadId;

    await recordAuditEvent({
      action: "message.sent",
      actorUserId: actor.userId,
      targetType: "user",
      targetId: recipientUserId,
      metadata: { messageId, channel: "platform", batchSize: toEmails.length },
      ...ctx,
    });
  }

  return {
    ok: true as const,
    message:
      toEmails.length === 1
        ? t("email.success.delivered")
        : t("email.success.deliveredMany", { count: toEmails.length }),
    messageId: firstMessageId,
    threadId: sentThreadId,
  };
}

export async function markMessageRead(actorId: string, messageId: string) {
  await db
    .update(academyMessages)
    .set({ readAt: sql`coalesce(${academyMessages.readAt}, now())` })
    .where(and(eq(academyMessages.id, messageId), eq(academyMessages.recipientUserId, actorId)));
}

export async function toggleMessageStarred(actorId: string, messageId: string) {
  await db
    .update(academyMessages)
    .set({
      starredByRecipient: sql`not ${academyMessages.starredByRecipient}`,
    })
    .where(and(eq(academyMessages.id, messageId), eq(academyMessages.recipientUserId, actorId)));
}

export async function toggleMessageImportant(actorId: string, messageId: string) {
  await db
    .update(academyMessages)
    .set({
      importantByRecipient: sql`not ${academyMessages.importantByRecipient}`,
    })
    .where(and(eq(academyMessages.id, messageId), eq(academyMessages.recipientUserId, actorId)));
}

/** Hides the whole conversation for this user (inbox and sent copies in the thread). */
export async function trashThreadForUser(actorId: string, threadId: string) {
  const participant = await db
    .select({ id: academyMessages.id })
    .from(academyMessages)
    .where(
      and(
        eq(academyMessages.threadId, threadId),
        or(eq(academyMessages.senderUserId, actorId), eq(academyMessages.recipientUserId, actorId)),
      ),
    )
    .limit(1);
  if (!participant[0]) return;

  const now = new Date();
  await db
    .update(academyMessages)
    .set({ recipientTrashedAt: now })
    .where(
      and(
        eq(academyMessages.threadId, threadId),
        eq(academyMessages.recipientUserId, actorId),
        isNull(academyMessages.recipientTrashedAt),
      ),
    );
  await db
    .update(academyMessages)
    .set({ senderTrashedAt: now })
    .where(
      and(
        eq(academyMessages.threadId, threadId),
        eq(academyMessages.senderUserId, actorId),
        isNull(academyMessages.senderTrashedAt),
      ),
    );
}

export async function trashMessage(actorId: string, messageId: string) {
  const rows = await db
    .select({ threadId: academyMessages.threadId })
    .from(academyMessages)
    .where(eq(academyMessages.id, messageId))
    .limit(1);
  const row = rows[0];
  if (!row?.threadId) return;
  await trashThreadForUser(actorId, row.threadId);
}

export async function countUnreadInbox(actorId: string) {
  await connection();
  const rows = await db
    .select({ value: sql<number>`count(*)::int` })
    .from(academyMessages)
    .where(
      and(
        eq(academyMessages.recipientUserId, actorId),
        isNull(academyMessages.readAt),
        isNull(academyMessages.recipientTrashedAt),
      ),
    );
  return Number(rows[0]?.value ?? 0);
}

export type InboxNotificationItem = {
  id: string;
  subject: string;
  excerpt: string;
  fromName: string;
  createdAt: string;
  unread: boolean;
};

/** Recent inbox rows for the topbar notifications menu. */
export async function listInboxNotificationFeed(userId: string, limit = 10): Promise<InboxNotificationItem[]> {
  await connection();
  const sender = alias(users, "inbox_sender");

  const rows = await db
    .select({
      id: academyMessages.id,
      subject: academyMessages.subject,
      body: academyMessages.body,
      createdAt: academyMessages.createdAt,
      readAt: academyMessages.readAt,
      fromName: sender.name,
    })
    .from(academyMessages)
    .innerJoin(sender, eq(academyMessages.senderUserId, sender.id))
    .where(
      and(eq(academyMessages.recipientUserId, userId), isNull(academyMessages.recipientTrashedAt)),
    )
    .orderBy(desc(academyMessages.createdAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    subject: row.subject,
    excerpt: row.body.slice(0, 120),
    fromName: row.fromName,
    createdAt: row.createdAt.toISOString(),
    unread: !row.readAt,
  }));
}