import "server-only";

import { and, ilike, ne, or } from "drizzle-orm";
import { db } from "@/server/db";
import { classSessions, users } from "@/server/db/schema";

export type GlobalSearchHit =
  | { kind: "route"; title: string; href: string; section: string }
  | { kind: "class"; title: string; href: string; subtitle: string }
  | { kind: "person"; title: string; href: string; subtitle: string };

export async function searchGlobal(viewerUserId: string, query: string, limit = 12): Promise<GlobalSearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const pattern = `%${q.replaceAll("%", "").replaceAll("_", "")}%`;
  const hits: GlobalSearchHit[] = [];

  const people = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(users)
    .where(
      and(
        ne(users.id, viewerUserId),
        or(ilike(users.name, pattern), ilike(users.email, pattern)),
      ),
    )
    .limit(6);

  for (const person of people) {
    hits.push({
      kind: "person",
      title: person.name,
      href: `/apps/email?compose=1&to=${encodeURIComponent(person.email)}`,
      subtitle: person.email,
    });
  }

  const sessions = await db
    .select({
      id: classSessions.id,
      topic: classSessions.topic,
      startsAt: classSessions.startsAt,
    })
    .from(classSessions)
    .where(ilike(classSessions.topic, pattern))
    .orderBy(classSessions.startsAt)
    .limit(6);

  for (const session of sessions) {
    hits.push({
      kind: "class",
      title: session.topic,
      href: `/classes/${session.id}`,
      subtitle: new Date(session.startsAt).toISOString(),
    });
  }

  return hits.slice(0, limit);
}