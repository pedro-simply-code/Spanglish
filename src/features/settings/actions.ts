"use server";

import { revalidatePath } from "next/cache";
import { getActor } from "@/server/auth/session";
import { savePreferences } from "@/server/notifications/preferences";

/** Notification switches (Settings → Notifications). */
export async function saveNotificationPreferencesAction(input: {
  notifyReminders: boolean;
  notifyNudges: boolean;
  academyMailExternalCopy: boolean;
}) {
  const actor = await getActor();
  await savePreferences(actor.userId, {
    notifyReminders: Boolean(input.notifyReminders),
    notifyNudges: Boolean(input.notifyNudges),
    academyMailExternalCopy: Boolean(input.academyMailExternalCopy),
  });
  revalidatePath("/settings");
  return { ok: true as const };
}

/** The student's weekly goal (home page). */
export async function saveWeeklyGoalAction(input: { classes: number; lessons: number }) {
  const actor = await getActor();
  const classes = Math.max(1, Math.min(7, Math.round(Number(input.classes) || 0)));
  const lessons = Math.max(0, Math.min(21, Math.round(Number(input.lessons) || 0)));
  await savePreferences(actor.userId, { weeklyClassGoal: classes, weeklyLessonGoal: lessons });
  revalidatePath("/home");
  return { ok: true as const, classes, lessons };
}
