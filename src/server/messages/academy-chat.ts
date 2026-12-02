import "server-only";

import { and, desc, eq, isNull, or, sql } from "drizzle-orm";
import type { Chat, ChatMessage } from "@/features/chats";
import { plainTextFromMessageBody } from "@/lib/sanitize-message-html";
import type { AuthSession } from "@/lib/auth-types";
import { hasRole } from "@/lib/auth-roles";
import { db } from "@/server/db";
import { academyMessages, users } from "@/server/db/schema";
import { listClassContactRecipients } from "@/server/messages/recipients";

const MAX_MESSAGES = 120;
const DEFAULT_AVATAR = "/images/profile/user-1.jpg";

function excerptOf(body: string) {
  const plain = plainTextFromMessageBody(body).replace(/\s+/g, " ").trim();
  return plain.length > 120 ? `${plain.slice(0, 117)}…` : plain;
}

async function peerIdsFromMessages(userId: string) {
  const rows = await db
    .select({
      peerId: sql<string>`CASE
        WHEN ${academyMessages.senderUserId} = ${userId} THEN ${academyMessages.recipientUserId}
        ELSE ${academyMessages.senderUserId}
      END`.as("peer_id"),
    })
    .from(academyMessages)
    .where(
      or(eq(academyMessages.senderUserId, userId), eq(academyMessages.recipientUserId, userId)),
    )
    .groupBy(sql`peer_id`);
  return [...new Set(rows.map((row) => row.peerId).filter(Boolean))];
}

export async function canAcademyChatWith(viewerId: string, peerUserId: string) {
  if (viewerId === peerUserId) return false;
  const [viewer] = await db
    .select({ roles: users.roles })
    .from(users)
    .where(eq(users.id, viewerId))
    .limit(1);
  if (viewer && (hasRole(viewer.roles, "manager") || hasRole(viewer.roles, "admin"))) return true;

  const peers = new Set(await peerIdsFromMessages(viewerId));
  if (peers.has(peerUserId)) return true;

  const [peer] = await db.select({ email: users.email }).from(users).where(eq(users.id, peerUserId)).limit(1);
  if (!peer) return false;
  const contacts = await listClassContactRecipients(viewerId);
  return contacts.some((contact) => contact.email.toLowerCase() === peer.email.toLowerCase());
}

async function loadMessages(viewerId: string, peerUserId: string): Promise<ChatMessage[]> {
  const rows = await db
    .select({
      id: academyMessages.id,
      body: academyMessages.body,
      createdAt: academyMessages.createdAt,
      senderId: academyMessages.senderUserId,
    })
    .from(academyMessages)
    .where(
      and(
        or(
          and(eq(academyMessages.senderUserId, viewerId), eq(academyMessages.recipientUserId, peerUserId)),
          and(eq(academyMessages.senderUserId, peerUserId), eq(academyMessages.recipientUserId, viewerId)),
        ),
        or(
          and(eq(academyMessages.senderUserId, viewerId), isNull(academyMessages.senderTrashedAt)),
          and(eq(academyMessages.recipientUserId, viewerId), isNull(academyMessages.recipientTrashedAt)),
        ),
      ),
    )
    .orderBy(academyMessages.createdAt)
    .limit(MAX_MESSAGES);

  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt,
    msg: plainTextFromMessageBody(row.body).slice(0, 4000),
    senderId: row.senderId === viewerId ? "me" : peerUserId,
    type: "text",
    attachment: [],
  }));
}

async function threadMeta(viewerId: string, peerUserId: string) {
  const [last] = await db
    .select({
      body: academyMessages.body,
      createdAt: academyMessages.createdAt,
    })
    .from(academyMessages)
    .where(
      and(
        or(
          and(eq(academyMessages.senderUserId, viewerId), eq(academyMessages.recipientUserId, peerUserId)),
          and(eq(academyMessages.senderUserId, peerUserId), eq(academyMessages.recipientUserId, viewerId)),
        ),
        or(
          and(eq(academyMessages.senderUserId, viewerId), isNull(academyMessages.senderTrashedAt)),
          and(eq(academyMessages.recipientUserId, viewerId), isNull(academyMessages.recipientTrashedAt)),
        ),
      ),
    )
    .orderBy(desc(academyMessages.createdAt))
    .limit(1);

  const [unread] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(academyMessages)
    .where(
      and(
        eq(academyMessages.senderUserId, peerUserId),
        eq(academyMessages.recipientUserId, viewerId),
        isNull(academyMessages.readAt),
        isNull(academyMessages.recipientTrashedAt),
      ),
    );

  return {
    excerpt: last ? excerptOf(last.body) : "",
    recent: Number(unread?.count ?? 0) > 0,
    lastAt: last?.createdAt ?? null,
  };
}

/** Contacts from class history plus anyone you already messaged. */
export async function loadAcademyChats(actor: AuthSession, activePeerId?: string | null) {
  const viewerId = actor.userId;
  const contactRows = await listClassContactRecipients(viewerId);
  const contactEmails = contactRows.map((row) => row.email.toLowerCase());

  const historyPeerIds = await peerIdsFromMessages(viewerId);

  const contactUsers =
    contactEmails.length > 0
      ? await db
          .select({ id: users.id, name: users.name, image: users.image, email: users.email })
          .from(users)
          .where(or(...contactEmails.map((email) => sql`lower(${users.email}) = ${email}`)))
      : [];

  const historyUsers =
    historyPeerIds.length > 0
      ? await db
          .select({ id: users.id, name: users.name, image: users.image, email: users.email })
          .from(users)
          .where(or(...historyPeerIds.map((id) => eq(users.id, id))))
      : [];

  const peopleById = new Map<string, (typeof contactUsers)[number]>();
  for (const row of [...contactUsers, ...historyUsers]) {
    peopleById.set(row.id, row);
  }

  const uniqueOrdered = [...new Set([...historyPeerIds, ...contactUsers.map((row) => row.id)])].filter((id) =>
    peopleById.has(id),
  );

  const threads: Chat[] = [];
  for (const peerId of uniqueOrdered) {
    const person = peopleById.get(peerId)!;
    const meta = await threadMeta(viewerId, peerId);
    const messages =
      activePeerId && activePeerId === peerId ? await loadMessages(viewerId, peerId) : [];
    threads.push({
      id: peerId,
      peerEmail: person.email,
      name: person.name,
      status: "offline",
      thumb: person.image ?? DEFAULT_AVATAR,
      recent: meta.recent,
      excerpt: meta.excerpt,
      lastMessageAt: meta.lastAt,
      messages,
    });
  }

  threads.sort((a, b) => {
    const aTime = a.lastMessageAt?.getTime() ?? 0;
    const bTime = b.lastMessageAt?.getTime() ?? 0;
    if (aTime !== bTime) return bTime - aTime;
    return a.name.localeCompare(b.name);
  });

  return { threads, viewerId };
}

export async function markAcademyChatRead(viewerId: string, peerUserId: string) {
  if (!(await canAcademyChatWith(viewerId, peerUserId))) return;
  await db
    .update(academyMessages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(academyMessages.senderUserId, peerUserId),
        eq(academyMessages.recipientUserId, viewerId),
        isNull(academyMessages.readAt),
        isNull(academyMessages.recipientTrashedAt),
      ),
    );
}