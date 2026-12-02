import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { appNowDate } from "@/lib/app-clock";
import { parseSummaryContent } from "@/lib/lesson-summary";
import { db } from "@/server/db";
import {
  assignmentSubmissions,
  assignments,
  classParticipants,
  classSessions,
  classSummaries,
  classVocabulary,
} from "@/server/db/schema";
import { claimOnce, deliverNotice, getPreferences } from "@/server/notifications/deliver";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const copy = {
  en: (topic: string, words: string, homework: string) => ({
    subject: `After class: ${topic}`,
    body: `Quick recap from "${topic}":\n\n${words}\n\nHomework: ${homework}\n\nOpen the class page to review words and your summary.`,
  }),
  es: (topic: string, words: string, homework: string) => ({
    subject: `Después de clase: ${topic}`,
    body: `Repaso rápido de "${topic}":\n\n${words}\n\nTarea: ${homework}\n\nAbre la página de la clase para repasar palabras y el resumen.`,
  }),
};

const formatWords = (locale: "en" | "es", terms: { term: string; translation: string }[]) => {
  if (!terms.length) {
    return locale === "es" ? "Palabras nuevas: (aún no hay lista en esta clase)" : "New words: (none listed yet for this class)";
  }
  const picked = terms.slice(0, 3);
  return locale === "es"
    ? `Palabras nuevas: ${picked.map((w) => `${w.term} — ${w.translation}`).join("; ")}`
    : `New words: ${picked.map((w) => `${w.term} — ${w.translation}`).join("; ")}`;
};

const homeworkLine = (locale: "en" | "es", sessionHomework: string | null, steps: string[]) => {
  const trimmed = sessionHomework?.trim();
  if (trimmed) return trimmed.slice(0, 500);
  if (steps.length) return steps.slice(0, 2).join(locale === "es" ? " · " : " · ");
  return locale === "es" ? "Revisa tu resumen de clase y repasa vocabulario." : "Review your class summary and vocabulary.";
};

/** Same-day recap with up to three words and homework / next steps. */
export async function sendPostClassRecaps(now = appNowDate()) {
  const endedAfter = new Date(now.getTime() - 8 * HOUR);
  const endedBefore = new Date(now.getTime() - 40 * MINUTE);

  const sessions = await db
    .select({
      id: classSessions.id,
      topic: classSessions.topic,
      homework: classSessions.homework,
    })
    .from(classSessions)
    .where(
      and(
        sql`${classSessions.status} <> 'canceled'`,
        gte(classSessions.endsAt, endedAfter),
        lte(classSessions.endsAt, endedBefore),
      ),
    )
    .orderBy(desc(classSessions.endsAt))
    .limit(80);

  let sent = 0;
  for (const session of sessions) {
    const attendees = await db
      .select({ userId: classParticipants.userId })
      .from(classParticipants)
      .where(
        and(
          eq(classParticipants.sessionId, session.id),
          sql`(${classParticipants.firstJoinedAt} IS NOT NULL OR ${classParticipants.secondsPresent} > 0)`,
        ),
      );
    if (!attendees.length) continue;

    const [vocabRows, summaryRow, libraryAssignment] = await Promise.all([
      db
        .select({ term: classVocabulary.term, translation: classVocabulary.translation })
        .from(classVocabulary)
        .where(eq(classVocabulary.sessionId, session.id))
        .orderBy(classVocabulary.createdAt)
        .limit(6),
      db.select().from(classSummaries).where(eq(classSummaries.sessionId, session.id)).limit(1),
      db
        .select({ title: assignments.title })
        .from(assignments)
        .where(eq(assignments.sessionId, session.id))
        .orderBy(desc(assignments.createdAt))
        .limit(1),
    ]);

    const summary = summaryRow[0];
    const summaryContent =
      (summary?.status === "ready" ? parseSummaryContent(summary.contentEn) : null) ??
      (summary?.status === "ready" ? parseSummaryContent(summary.contentEs) : null);
    const vocab =
      vocabRows.length > 0
        ? vocabRows.map((row) => ({ term: row.term, translation: row.translation }))
        : (summaryContent?.vocabulary ?? []).map((row) => ({ term: row.term, translation: row.meaning }));

    const steps = summaryContent?.nextSteps ?? [];
    const extraHomework = libraryAssignment[0]?.title
      ? `Practice form: ${libraryAssignment[0].title}`
      : "";

    const prefs = await getPreferences(attendees.map((row) => row.userId));
    for (const { userId } of attendees) {
      if (prefs.get(userId)?.notifyReminders === false) continue;
      if (!(await claimOnce("post-class-recap", userId, session.id))) continue;
      await deliverNotice([userId], (recipient) => {
        const words = formatWords(recipient.locale, vocab);
        const hwBase = homeworkLine(recipient.locale, session.homework, steps);
        const homework = extraHomework ? `${hwBase}\n${extraHomework}` : hwBase;
        return {
          ...copy[recipient.locale](session.topic, words, homework),
          link: `/classes/${session.id}`,
          pushBody: recipient.locale === "es" ? `Repaso: ${session.topic}` : `Recap: ${session.topic}`,
        };
      });
      sent += 1;
    }
  }
  return sent;
}

const dueCopy = {
  en: (title: string) => ({
    subject: `Practice due: ${title}`,
    body: `Your practice "${title}" is past its due date. Open it from Study → Practice when you have a few minutes.`,
  }),
  es: (title: string) => ({
    subject: `Práctica vencida: ${title}`,
    body: `Tu práctica "${title}" ya pasó la fecha límite. Ábrela desde Estudio → Práctica cuando tengas unos minutos.`,
  }),
};

/** One reminder per overdue class assignment (per day bucket). */
export async function sendAssignmentDueReminders(now = appNowDate()) {
  const dayKey = `due-${now.toISOString().slice(0, 10)}`;
  const rows = await db
    .select({
      assignmentId: assignments.id,
      title: assignments.title,
      studentId: classParticipants.userId,
    })
    .from(assignments)
    .innerJoin(classParticipants, eq(classParticipants.sessionId, assignments.sessionId))
    .where(
      and(
        sql`${assignments.sessionId} IS NOT NULL`,
        sql`${assignments.dueAt} IS NOT NULL AND ${assignments.dueAt} < ${now}`,
      ),
    )
    .limit(200);

  let sent = 0;
  for (const row of rows) {
    const [sub] = await db
      .select({ id: assignmentSubmissions.id })
      .from(assignmentSubmissions)
      .where(
        and(
          eq(assignmentSubmissions.assignmentId, row.assignmentId),
          eq(assignmentSubmissions.studentId, row.studentId),
        ),
      )
      .limit(1);
    if (sub) continue;
    const ref = `${row.assignmentId}:${dayKey}`;
    if (!(await claimOnce("assignment-due", row.studentId, ref))) continue;
    await deliverNotice([row.studentId], (recipient) => ({
      ...dueCopy[recipient.locale](row.title),
      link: `/practice/${row.assignmentId}`,
    }));
    sent += 1;
  }
  return sent;
}