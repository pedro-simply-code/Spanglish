import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { env } from "@/env";
import type { ClassCancellation } from "@/server/db/schema";
import { rowsOf } from "@/server/credits/credits";
import { db } from "@/server/db";
import { claimOnce, deliverNotice } from "@/server/notifications/deliver";

const MINUTE = 60_000;

type NoShowRow = {
  id: string;
  topic: string;
  teacher_id: string;
  credit_account_id: string | null;
  student_ids: string[] | null;
};

const copy = {
  student: {
    en: (topic: string) => ({
      subject: `Class canceled: ${topic}`,
      body: `We could not start "${topic}" because your teacher did not open the room in time. Your class credit was returned to your balance. You can book another time from Classes.`,
    }),
    es: (topic: string) => ({
      subject: `Clase cancelada: ${topic}`,
      body: `No pudimos iniciar "${topic}" porque tu maestro no abrió la sala a tiempo. Tu crédito de clase volvió a tu saldo. Puedes reservar otra desde Clases.`,
    }),
  },
  manager: {
    en: (topic: string, teacher: string) => ({
      subject: `Teacher no-show: ${topic}`,
      body: `${teacher} did not open the room for "${topic}". The class was canceled automatically and student credits were refunded.`,
    }),
    es: (topic: string, teacher: string) => ({
      subject: `Maestro no se presentó: ${topic}`,
      body: `${teacher} no abrió la sala para "${topic}". La clase se canceló automáticamente y se reembolsaron los créditos.`,
    }),
  },
};

async function staffActorId() {
  const rows = rowsOf<{ id: string }>(
    await db.execute(sql`
      SELECT id FROM users
      WHERE ('manager' = ANY(roles) OR 'admin' = ANY(roles)) AND email NOT LIKE '%@deleted.invalid'
      ORDER BY CASE WHEN 'admin' = ANY(roles) THEN 0 ELSE 1 END
      LIMIT 1
    `),
  );
  return rows[0]?.id ?? null;
}

/** Cancels one scheduled class, refunds its booking credit, and notifies students. */
async function cancelForTeacherNoShow(row: NoShowRow, actorUserId: string) {
  const reason =
    "Teacher did not open the room within the contingency window (automatic).";
  const cancellation: ClassCancellation = {
    by: "staff",
    byUserId: actorUserId,
    reason,
    at: new Date().toISOString(),
    creditRefunded: Boolean(row.credit_account_id),
  };

  const canceled = rowsOf<{ canceled: number }>(
    await db.execute(sql`
      WITH canceled AS (
        UPDATE class_sessions
        SET status = 'canceled', cancellation = ${JSON.stringify(cancellation)}::jsonb, updated_at = now()
        WHERE id = ${row.id} AND status = 'scheduled' AND live_started_at IS NULL
        RETURNING id, credit_account_id
      ), refund AS (
        UPDATE credit_accounts
        SET balance = balance + 1, updated_at = now()
        WHERE id IN (SELECT credit_account_id FROM canceled WHERE credit_account_id IS NOT NULL)
        RETURNING id
      ), entry AS (
        INSERT INTO credit_transactions (id, account_id, delta, reason, session_id, actor_user_id, note)
        SELECT ${randomUUID()}, refund.id, 1, 'refund', ${row.id}, ${actorUserId}, ${reason}
        FROM refund
        RETURNING id
      )
      SELECT count(*)::int AS canceled FROM canceled
    `),
  );
  return Number(canceled[0]?.canceled ?? 0) > 0;
}

/**
 * When a scheduled class passes the no-show threshold without `live_started_at`,
 * cancel it and refund the booking credit. Runs from the notification cron.
 */
export async function processTeacherNoShows(now: Date) {
  const thresholdMs = env.CLASS_TEACHER_NO_SHOW_MINUTES * MINUTE;
  const cutoff = new Date(now.getTime() - thresholdMs);
  const result = await db.execute(sql`
    SELECT cs.id, cs.topic, cs.teacher_id, cs.credit_account_id,
      array_agg(cp.user_id) FILTER (WHERE cp.user_id IS NOT NULL) AS student_ids,
      u.name AS teacher_name
    FROM class_sessions cs
    JOIN users u ON u.id = cs.teacher_id
    LEFT JOIN class_participants cp ON cp.session_id = cs.id
    WHERE cs.status = 'scheduled'
      AND cs.live_started_at IS NULL
      AND cs.starts_at <= ${cutoff}
      AND cs.starts_at > ${new Date(now.getTime() - 24 * 60 * MINUTE)}
    GROUP BY cs.id, u.name
    LIMIT 50
  `);
  const rows = rowsOf<NoShowRow & { teacher_name: string }>(result);
  if (!rows.length) return 0;

  const actorUserId = (await staffActorId()) ?? rows[0]!.teacher_id;
  let handled = 0;

  for (const row of rows) {
    if (!(await claimOnce("teacher-no-show-cancel", actorUserId, row.id))) continue;
    const ok = await cancelForTeacherNoShow(row, actorUserId);
    if (!ok) continue;
    handled += 1;

    const students = [...new Set(row.student_ids ?? [])];
    if (students.length) {
      await deliverNotice(students, (recipient) => ({
        ...copy.student[recipient.locale](row.topic),
        link: "/classes?tab=book",
      }));
    }

    const coordinators = rowsOf<{ id: string }>(
      await db.execute(sql`
        SELECT id FROM users WHERE 'manager' = ANY(roles) AND email NOT LIKE '%@deleted.invalid'
      `),
    ).map((item) => item.id);
    if (coordinators.length) {
      await deliverNotice(coordinators, (recipient) => ({
        ...copy.manager[recipient.locale](row.topic, row.teacher_name),
        link: `/classes/${row.id}`,
      }));
    }
  }

  return handled;
}