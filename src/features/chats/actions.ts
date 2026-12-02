"use server";

import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { eq } from "drizzle-orm";
import { getActor } from "@/server/auth/session";
import { db } from "@/server/db";
import { users } from "@/server/db/schema";
import {
  canAcademyChatWith,
  markAcademyChatRead,
} from "@/server/messages/academy-chat";
import { sendAcademyMessage } from "@/server/messages/mailbox";

export async function sendAcademyChatMessageAction(peerUserId: string, text: string) {
  const actor = await getActor();
  const t = await getTranslations("apps");
  const body = text.trim().slice(0, 4000);
  if (!body) return { ok: false as const, message: t("chat.errors.emptyMessage") };
  if (!(await canAcademyChatWith(actor.userId, peerUserId))) {
    return { ok: false as const, message: t("chat.errors.notAllowed") };
  }

  const [peer] = await db.select({ email: users.email }).from(users).where(eq(users.id, peerUserId)).limit(1);
  if (!peer) return { ok: false as const, message: t("chat.errors.notAllowed") };

  const escaped = body
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\n", "<br/>");
  const result = await sendAcademyMessage(actor, {
    toEmails: [peer.email],
    subject: t("chat.defaultSubject"),
    body: `<p>${escaped}</p>`,
  });
  if (!result.ok) return { ok: false as const, message: result.message };
  revalidatePath("/apps/chats");
  return { ok: true as const, message: result.message, messageId: result.messageId };
}

export async function markAcademyChatReadAction(peerUserId: string) {
  const actor = await getActor();
  await markAcademyChatRead(actor.userId, peerUserId);
  revalidatePath("/apps/chats");
  return { ok: true as const };
}