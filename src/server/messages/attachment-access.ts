import "server-only";

import { and, eq, or, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { academyMessages } from "@/server/db/schema";
import { isMessageAttachmentKey } from "@/server/storage/message-attachments";

export async function canAccessMessageAttachment(userId: string, key: string): Promise<boolean> {
  if (!isMessageAttachmentKey(key)) return false;
  if (key.startsWith(`message-attachments/${userId}/`)) return true;

  const rows = await db
    .select({ id: academyMessages.id })
    .from(academyMessages)
    .where(
      and(
        or(eq(academyMessages.senderUserId, userId), eq(academyMessages.recipientUserId, userId)),
        sql`exists (
          select 1 from jsonb_array_elements(${academyMessages.attachments}) elem
          where elem->>'key' = ${key}
        )`,
      ),
    )
    .limit(1);

  return rows.length > 0;
}