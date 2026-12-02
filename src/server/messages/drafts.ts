import "server-only";

import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/server/db";
import { messageDrafts, type AcademyMessageAttachmentMeta } from "@/server/db/schema";

export type MessageDraftRow = {
  id: string;
  toEmails: string[];
  subject: string;
  body: string;
  attachments: AcademyMessageAttachmentMeta[];
  sessionId: string | null;
  updatedAt: Date;
};

export async function listMessageDrafts(userId: string, limit = 20): Promise<MessageDraftRow[]> {
  const rows = await db
    .select()
    .from(messageDrafts)
    .where(eq(messageDrafts.userId, userId))
    .orderBy(desc(messageDrafts.updatedAt))
    .limit(limit);

  return rows.map((row) => ({
    id: row.id,
    toEmails: row.toEmails ?? [],
    subject: row.subject,
    body: row.body,
    attachments: row.attachments ?? [],
    sessionId: row.sessionId,
    updatedAt: row.updatedAt,
  }));
}

export async function upsertMessageDraft(input: {
  userId: string;
  draftId?: string | null;
  toEmails: string[];
  subject: string;
  body: string;
  attachments?: AcademyMessageAttachmentMeta[];
  sessionId?: string | null;
}) {
  const id = input.draftId ?? randomUUID();
  const payload = {
    toEmails: input.toEmails,
    subject: input.subject.slice(0, 200),
    body: input.body.slice(0, 20_000),
    attachments: input.attachments ?? [],
    sessionId: input.sessionId ?? null,
    updatedAt: new Date(),
  };

  if (input.draftId) {
    const rows = await db
      .update(messageDrafts)
      .set(payload)
      .where(and(eq(messageDrafts.id, input.draftId), eq(messageDrafts.userId, input.userId)))
      .returning({ id: messageDrafts.id });
    if (rows[0]) return rows[0].id;
  }

  await db.insert(messageDrafts).values({
    id,
    userId: input.userId,
    ...payload,
  });

  return id;
}

export async function deleteMessageDraft(userId: string, draftId: string) {
  await db
    .delete(messageDrafts)
    .where(and(eq(messageDrafts.id, draftId), eq(messageDrafts.userId, userId)));
}