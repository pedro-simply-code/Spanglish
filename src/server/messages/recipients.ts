import "server-only";

import { and, asc, desc, eq, ilike, isNull, ne, or, sql } from "drizzle-orm";
import { getPrimaryRole, type RoleCode } from "@/lib/auth-roles";
import { db } from "@/server/db";
import { classParticipants, classSessions, users } from "@/server/db/schema";

export type MessageRecipient = {
  email: string;
  name: string;
  role: RoleCode;
  bounced: boolean;
};

export async function searchMessageRecipients(
  viewerUserId: string,
  query: string,
): Promise<MessageRecipient[]> {
  const q = query.trim();
  if (q.length < 1) return [];

  const pattern = `%${q.replaceAll("%", "").replaceAll("_", "")}%`;

  const rows = await db
    .select({
      name: users.name,
      email: users.email,
      roles: users.roles,
      emailBouncedAt: users.emailBouncedAt,
    })
    .from(users)
    .where(
      and(
        ne(users.id, viewerUserId),
        or(ilike(users.email, pattern), ilike(users.name, pattern)),
      ),
    )
    .orderBy(users.name)
    .limit(12);

  return rows.map((row) => ({
    email: row.email,
    name: row.name,
    role: getPrimaryRole(row.roles),
    bounced: Boolean(row.emailBouncedAt),
  }));
}

function toSessionTimestamp(value: Date | string | null | undefined): number {
  if (value == null) return 0;
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(String(value));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function mapUserRowToRecipient(row: {
  name: string;
  email: string;
  roles: (typeof users.$inferSelect)["roles"];
  emailBouncedAt: Date | null;
}): MessageRecipient {
  return {
    email: row.email,
    name: row.name,
    role: getPrimaryRole(row.roles),
    bounced: Boolean(row.emailBouncedAt),
  };
}

/** Teachers or students the viewer has shared a class with (most recent first). */
export async function listClassContactRecipients(viewerUserId: string): Promise<MessageRecipient[]> {
  const lastSessionAt = sql<Date>`max(${classSessions.startsAt})`;

  const asStudent = await db
    .select({
      name: users.name,
      email: users.email,
      roles: users.roles,
      emailBouncedAt: users.emailBouncedAt,
      lastAt: lastSessionAt,
    })
    .from(classParticipants)
    .innerJoin(classSessions, eq(classSessions.id, classParticipants.sessionId))
    .innerJoin(users, eq(users.id, classSessions.teacherId))
    .where(and(eq(classParticipants.userId, viewerUserId), ne(classSessions.teacherId, viewerUserId)))
    .groupBy(users.id, users.name, users.email, users.roles, users.emailBouncedAt)
    .orderBy(desc(lastSessionAt))
    .limit(32);

  const asTeacher = await db
    .select({
      name: users.name,
      email: users.email,
      roles: users.roles,
      emailBouncedAt: users.emailBouncedAt,
      lastAt: lastSessionAt,
    })
    .from(classSessions)
    .innerJoin(classParticipants, eq(classParticipants.sessionId, classSessions.id))
    .innerJoin(users, eq(users.id, classParticipants.userId))
    .where(and(eq(classSessions.teacherId, viewerUserId), ne(classParticipants.userId, viewerUserId)))
    .groupBy(users.id, users.name, users.email, users.roles, users.emailBouncedAt)
    .orderBy(desc(lastSessionAt))
    .limit(32);

  const byEmail = new Map<string, { recipient: MessageRecipient; lastAtMs: number }>();

  for (const row of [...asStudent, ...asTeacher]) {
    const key = row.email.toLowerCase();
    const lastAtMs = toSessionTimestamp(row.lastAt);
    const existing = byEmail.get(key);
    if (existing && existing.lastAtMs >= lastAtMs) continue;
    byEmail.set(key, {
      recipient: mapUserRowToRecipient(row),
      lastAtMs,
    });
  }

  return [...byEmail.values()]
    .sort((a, b) => b.lastAtMs - a.lastAtMs)
    .map((entry) => entry.recipient)
    .slice(0, 24);
}

export async function verifyMessageRecipient(
  viewerUserId: string,
  email: string,
): Promise<{ found: boolean; recipient: MessageRecipient | null }> {
  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) {
    return { found: false, recipient: null };
  }

  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      roles: users.roles,
      emailBouncedAt: users.emailBouncedAt,
    })
    .from(users)
    .where(sql`lower(${users.email}) = ${normalized}`)
    .limit(1);

  const row = rows[0];
  if (!row || row.id === viewerUserId) {
    return { found: false, recipient: null };
  }

  return {
    found: true,
    recipient: {
      email: row.email,
      name: row.name,
      role: getPrimaryRole(row.roles),
      bounced: Boolean(row.emailBouncedAt),
    },
  };
}
/**
 * Who students write to about their classes (e.g. a change outside the
 * window): the academy's first manager, or the admin when there is none.
 */
export async function getAcademySupportContact(): Promise<{ email: string; name: string } | null> {
  for (const role of ["manager", "admin"] as const) {
    const [row] = await db
      .select({ email: users.email, name: users.name })
      .from(users)
      .where(and(sql`${role} = any(${users.roles})`, isNull(users.emailBouncedAt)))
      .orderBy(asc(users.createdAt))
      .limit(1);
    if (row) return row;
  }
  return null;
}
