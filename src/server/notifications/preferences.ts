import { db } from "@/server/db";
import { userPreferences } from "@/server/db/schema";
import { DEFAULT_PREFERENCES, getPreferences, type Preferences } from "@/server/notifications/deliver";

export async function getUserPreferences(userId: string): Promise<Preferences> {
  if (!userId.trim()) return { ...DEFAULT_PREFERENCES };
  return (await getPreferences([userId])).get(userId) ?? { ...DEFAULT_PREFERENCES };
}

/** Saves some preferences; the rest keep their current (or default) value. */
export async function savePreferences(userId: string, patch: Partial<Preferences>) {
  const current = await getUserPreferences(userId);
  const next = { ...current, ...patch };
  await db
    .insert(userPreferences)
    .values({ userId, ...next, updatedAt: new Date() })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { ...next, updatedAt: new Date() } });
  return next;
}
