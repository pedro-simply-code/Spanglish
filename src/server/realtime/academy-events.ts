import "server-only";

import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { plainTextFromMessageBody } from "@/lib/sanitize-message-html";
import { db } from "@/server/db";
import { academyMessages } from "@/server/db/schema";

export type AcademyRealtimeMessage = {
  id: string;
  threadId: string;
  peerUserId: string;
  createdAt: string;
  excerpt: string;
  inbound: boolean;
  /** Plain body for instant chat UI (chat subject only). */
  body?: string;
  isChat: boolean;
};

const CHAT_SUBJECTS = new Set(["chat message", "mensaje de chat"]);

export function isChatSubject(subject: string) {
  return CHAT_SUBJECTS.has(subject.trim().toLowerCase());
}

/** New academy messages for this user since a timestamp (used by SSE / WebSocket polls). */
export async function listAcademyRealtimeMessages(
  userId: string,
  since: Date,
): Promise<AcademyRealtimeMessage[]> {
  const rows = await db
    .select({
      id: academyMessages.id,
      threadId: academyMessages.threadId,
      subject: academyMessages.subject,
      body: academyMessages.body,
      createdAt: academyMessages.createdAt,
      senderUserId: academyMessages.senderUserId,
      recipientUserId: academyMessages.recipientUserId,
    })
    .from(academyMessages)
    .where(
      and(
        gt(academyMessages.createdAt, since),
        or(eq(academyMessages.senderUserId, userId), eq(academyMessages.recipientUserId, userId)),
        or(
          and(eq(academyMessages.senderUserId, userId), isNull(academyMessages.senderTrashedAt)),
          and(eq(academyMessages.recipientUserId, userId), isNull(academyMessages.recipientTrashedAt)),
        ),
      ),
    )
    .orderBy(academyMessages.createdAt)
    .limit(50);

  return rows.map((row) => {
    const inbound = row.recipientUserId === userId;
    const peerUserId = inbound ? row.senderUserId : row.recipientUserId;
    const plain = plainTextFromMessageBody(row.body).trim();
    const compact = plain.replace(/\s+/g, " ").trim();
    const excerpt = compact.length > 120 ? `${compact.slice(0, 117)}…` : compact;
    const chat = isChatSubject(row.subject);
    return {
      id: row.id,
      threadId: row.threadId,
      peerUserId,
      createdAt: row.createdAt.toISOString(),
      excerpt,
      inbound,
      body: chat ? plain.slice(0, 4000) : undefined,
      isChat: chat,
    };
  });
}

export async function latestAcademyEventTime(userId: string): Promise<Date> {
  const rows = await db
    .select({ createdAt: academyMessages.createdAt })
    .from(academyMessages)
    .where(or(eq(academyMessages.senderUserId, userId), eq(academyMessages.recipientUserId, userId)))
    .orderBy(desc(academyMessages.createdAt))
    .limit(1);
  return rows[0]?.createdAt ?? new Date(0);
}