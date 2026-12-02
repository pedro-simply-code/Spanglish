import { sql } from "drizzle-orm";
import { rowsOf } from "@/server/credits/credits";
import { db } from "@/server/db";

/*
 * Who showed up. A class "happened" when the teacher opened the room or a
 * student got in. Teacher no-show: it ended and neither happened. Late: the
 * teacher opened the room more than 5 minutes after the start. Student
 * no-show: the class happened and they never joined.
 */

export const LATE_AFTER_MINUTES = 5;

export type TeacherAttendance = {
  /** Classes that ended in the period (not canceled). */
  classes: number;
  /** Of those, the teacher opened the room on time. */
  onTime: number;
  late: number;
  noShows: { id: string; topic: string; startsAt: string }[];
  /** On time ÷ classes (null without classes). */
  punctualityPct: number | null;
};

export async function teacherAttendance(since: Date, now: Date, teacherIds?: string[]) {
  const filter = teacherIds?.length
    ? sql`AND cs.teacher_id IN (${sql.join(
        teacherIds.map((id) => sql`${id}`),
        sql`, `,
      )})`
    : sql``;
  const result = await db.execute(sql`
    SELECT cs.id, cs.teacher_id, cs.topic, cs.starts_at, cs.live_started_at,
      EXISTS (
        SELECT 1 FROM class_participants cp
        WHERE cp.session_id = cs.id AND (cp.first_joined_at IS NOT NULL OR cp.seconds_present > 0)
      ) AS someone_joined
    FROM class_sessions cs
    WHERE cs.status <> 'canceled' AND cs.ends_at <= ${now} AND cs.starts_at >= ${since} ${filter}
  `);
  const map = new Map<string, TeacherAttendance>();
  for (const row of rowsOf<{
    id: string;
    teacher_id: string;
    topic: string;
    starts_at: Date | string;
    live_started_at: Date | string | null;
    someone_joined: boolean;
  }>(result)) {
    const entry =
      map.get(row.teacher_id) ?? { classes: 0, onTime: 0, late: 0, noShows: [], punctualityPct: null };
    entry.classes += 1;
    const startsAt = new Date(row.starts_at);
    if (row.live_started_at) {
      const lateBy = new Date(row.live_started_at).getTime() - startsAt.getTime();
      if (lateBy > LATE_AFTER_MINUTES * 60_000) entry.late += 1;
      else entry.onTime += 1;
    } else if (row.someone_joined) {
      // Older classes without the room-opened mark: count them as held.
      entry.onTime += 1;
    } else {
      entry.noShows.push({ id: row.id, topic: row.topic, startsAt: startsAt.toISOString() });
    }
    map.set(row.teacher_id, entry);
  }
  for (const entry of map.values()) {
    entry.punctualityPct = entry.classes ? Math.round((entry.onTime / entry.classes) * 100) : null;
  }
  return map;
}

/** Students who missed a class that did happen, in the period. */
export async function studentNoShows(since: Date, now: Date) {
  const result = await db.execute(sql`
    SELECT count(*)::int AS missed, count(DISTINCT cp.user_id)::int AS students
    FROM class_participants cp
    JOIN class_sessions cs ON cs.id = cp.session_id
    WHERE cs.status <> 'canceled' AND cs.ends_at <= ${now} AND cs.starts_at >= ${since}
      AND cp.first_joined_at IS NULL AND cp.seconds_present = 0
      AND (
        cs.live_started_at IS NOT NULL
        OR EXISTS (
          SELECT 1 FROM class_participants other
          WHERE other.session_id = cs.id AND other.user_id <> cp.user_id AND other.first_joined_at IS NOT NULL
        )
      )
  `);
  const row = rowsOf<{ missed: number; students: number }>(result)[0];
  return { missed: Number(row?.missed ?? 0), students: Number(row?.students ?? 0) };
}
