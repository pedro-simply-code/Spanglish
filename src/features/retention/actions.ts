"use server";

import { revalidatePath } from "next/cache";
import { getActor } from "@/server/auth/session";
import { savePreferences } from "@/server/notifications/preferences";

export async function dismissRetentionGuideAction() {
  const actor = await getActor();
  await savePreferences(actor.userId, { retentionGuideCompleted: true });
  revalidatePath("/home");
  return { ok: true as const };
}