import "server-only";

import { cache } from "react";
import { getLocale } from "next-intl/server";
import { getClassStatus, loadClassesForActor } from "@/features/classes";
import { appNow } from "@/lib/app-clock";
import { resolveTimeZone } from "@/lib/timezone";
import type { AuthSession } from "@/lib/auth-types";
import { getProfileCompletion } from "@/server/auth/profile-completion";
import { getUserProfile } from "@/server/auth/user-repository";
import { getClassPolicy } from "@/server/classes/class-policy";
import { listBalancesForStudent } from "@/server/credits/credits";
import { listAssignmentsForStudent } from "@/server/learning/assignments";
import { getStudentInsights, listLessonHistory } from "@/server/learning/insights";
import { classMaterialIds } from "@/server/materials/library";
import { buildLearningPath } from "@/server/learning/path";
import { getUserPreferences } from "@/server/notifications/preferences";
import { getStudentPracticeHome, getWeeklyGoal } from "@/server/teaching/teacher-home";
import { db } from "@/server/db";
import { studentWords, userPreferences } from "@/server/db/schema";
import { eq, sql } from "drizzle-orm";

/** One round-trip bundle for the student home dashboard. */
export const loadStudentHomeData = cache(async (actor: AuthSession) => {
  const profile = await getUserProfile(actor.userId);
  const timeZone = resolveTimeZone(profile?.timezone);
  const now = appNow();
  const policy = getClassPolicy();
  const locale = (await getLocale()) === "es" ? "es" : "en";

  const [completion, classes, balances, insights, assignments, lessons, practice, goal, prefs, prefRow, wordStats] =
    await Promise.all([
      getProfileCompletion(actor),
      loadClassesForActor(actor),
      listBalancesForStudent(actor.userId),
      getStudentInsights(actor.userId, timeZone),
      listAssignmentsForStudent(actor.userId),
      listLessonHistory(actor.userId, locale),
      classMaterialIds(actor.userId).then((ids) => getStudentPracticeHome(actor.userId, ids)),
      getWeeklyGoal(actor.userId, timeZone),
      getUserPreferences(actor.userId),
      db
        .select({ userId: userPreferences.userId })
        .from(userPreferences)
        .where(eq(userPreferences.userId, actor.userId))
        .limit(1)
        .then((rows) => rows[0] ?? null),
      db
        .select({ reviews: sql<number>`coalesce(sum(${studentWords.reviewCount}), 0)::int` })
        .from(studentWords)
        .where(eq(studentWords.studentId, actor.userId))
        .then((rows) => rows[0] ?? { reviews: 0 }),
    ]);

  const upcoming = classes
    .filter((item) => {
      const status = getClassStatus(item, now);
      return status === "upcoming" || status === "in-progress";
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const pendingAssignments = assignments
    .filter((item) => !item.mySubmission)
    .sort((a, b) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999"))
    .slice(0, 3);

  const learningPath = buildLearningPath({
    profileLevel: profile?.level,
    preferencesSaved: Boolean(prefRow),
    goal,
    classesCompleted: insights.classesCompleted,
    wordsDue: insights.wordsDue,
    wordsReviewedTotal: Number(wordStats.reviews ?? 0),
    assignmentsSubmitted: insights.assignmentsSubmitted,
    practiceLessonsThisWeek: goal.lessons,
    hasUpcomingClass: upcoming.length > 0,
    hasClassCredits: balances.some((item) => item.balance > 0),
  });

  return {
    firstName: actor.name.split(" ")[0] || actor.name,
    timeZone,
    policy,
    now,
    completion,
    upcoming,
    next: upcoming[0] ?? null,
    balances,
    insights,
    pendingAssignments,
    lastLesson: lessons[0] ?? null,
    practice,
    goal,
    learningPath,
    retentionGuideCompleted: prefs.retentionGuideCompleted,
    profileReminder: !completion.hasGoal ? ("goal" as const) : !completion.hasPhoto ? ("photo" as const) : null,
  };
});