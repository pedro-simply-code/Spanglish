import { sql } from "drizzle-orm";
import { appNowDate } from "@/lib/app-clock";
import { rowsOf } from "@/server/credits/credits";
import { db } from "@/server/db";
import { formatWhen } from "@/server/email/class-notices";
import { claimOnce, deliverNotice, getPreferences, type Recipient } from "@/server/notifications/deliver";
import { processTeacherNoShows } from "@/server/classes/contingency";
import { sendAssignmentDueReminders, sendPostClassRecaps } from "@/server/notifications/class-recap";
import { accrueEarnings } from "@/server/teaching/earnings";

/*
 * Everything that happens on its own, run by /api/cron/notifications every
 * 5 minutes. Each message is claimed once in notification_log, so running it
 * twice (or late) never sends duplicates.
 *
 * - teacher earnings for classes that ended;
 * - class reminders 24 h and 1 h before (only if booked well before that);
 * - "the room is not open" to the teacher and coordinators, 5 min after start;
 * - "how was your class?" to students who attended and did not rate;
 * - low credits and "come back" nudges, at a reasonable local hour.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const BATCH = 300;

type ClassRow = {
  id: string;
  topic: string;
  starts_at: Date | string;
  duration_minutes: number;
  teacher_id: string;
  student_ids: string[] | null;
};

const copy = {
  reminder24: {
    en: (topic: string, when: string) => ({
      subject: `Tomorrow: ${topic}`,
      body: `Your Spanglish class "${topic}" is on ${when}. Need to change it? You can still do it on the class page.`,
    }),
    es: (topic: string, when: string) => ({
      subject: `Mañana: ${topic}`,
      body: `Tu clase de Spanglish "${topic}" es el ${when}. ¿Necesitas cambiarla? Todavía puedes hacerlo en la página de la clase.`,
    }),
  },
  reminder1: {
    en: (topic: string, when: string) => ({
      subject: `In 1 hour: ${topic}`,
      body: `"${topic}" starts at ${when}. The room opens a few minutes before; check your camera and microphone.`,
    }),
    es: (topic: string, when: string) => ({
      subject: `En 1 hora: ${topic}`,
      body: `"${topic}" empieza a las ${when}. La sala abre unos minutos antes; revisa tu cámara y micrófono.`,
    }),
  },
  notOpened: {
    en: (topic: string, teacher: string, minutes: number) => ({
      subject: `Room not open: ${topic}`,
      body: `"${topic}" with ${teacher} started ${minutes} minutes ago and the room is still closed. The student is waiting.`,
    }),
    es: (topic: string, teacher: string, minutes: number) => ({
      subject: `Sala sin abrir: ${topic}`,
      body: `"${topic}" con ${teacher} empezó hace ${minutes} minutos y la sala sigue cerrada. El estudiante está esperando.`,
    }),
  },
  afterClass: {
    en: (topic: string) => ({
      subject: `How was "${topic}"?`,
      body: `Rate your class in one tap: it helps your teacher and other students. You will also find the summary and the new words there.`,
    }),
    es: (topic: string) => ({
      subject: `¿Cómo te fue en "${topic}"?`,
      body: `Califica tu clase con un toque: ayuda a tu maestro y a otros estudiantes. Ahí también encontrarás el resumen y las palabras nuevas.`,
    }),
  },
  lowCredits: {
    en: (count: number) => ({
      subject: count ? "You have 1 class left" : "You are out of classes",
      body: count
        ? "You have one class left. Get a pack now so your next week stays booked."
        : "You used all your classes. Get a pack to keep your streak going.",
    }),
    es: (count: number) => ({
      subject: count ? "Te queda 1 clase" : "Te quedaste sin clases",
      body: count
        ? "Te queda una clase. Compra un paquete ahora para mantener reservada tu próxima semana."
        : "Usaste todas tus clases. Compra un paquete para no perder tu racha.",
    }),
  },
  comeBack: {
    en: (count: number) => ({
      subject: "Your Spanish is waiting for you",
      body: `You still have ${count} ${count === 1 ? "class" : "classes"} available and it has been a while. Book one this week, or practice 5 minutes with Luna to warm up.`,
    }),
    es: (count: number) => ({
      subject: "Tu español te está esperando",
      body: `Todavía tienes ${count} ${count === 1 ? "clase disponible" : "clases disponibles"} y hace un tiempo que no vienes. Reserva una esta semana o practica 5 minutos con Luna para calentar.`,
    }),
  },
};

const shortTime = (date: Date, recipient: Recipient) =>
  new Intl.DateTimeFormat(recipient.locale === "es" ? "es" : "en-US", {
    timeZone: recipient.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);

/** Daytime in the person's zone (9:00–20:59): nudges never wake anyone up. */
function isDaytime(now: Date, timeZone: string) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now));
  return hour >= 9 && hour <= 20;
}

async function claimAll(kind: string, userIds: string[], ref: string) {
  const claimed: string[] = [];
  for (const id of new Set(userIds)) {
    if (await claimOnce(kind, id, ref)) claimed.push(id);
  }
  return claimed;
}

async function classesStartingBetween(from: Date, to: Date, bookedBefore: number) {
  const result = await db.execute(sql`
    SELECT cs.id, cs.topic, cs.starts_at, cs.duration_minutes, cs.teacher_id,
      array_agg(cp.user_id) FILTER (WHERE cp.user_id IS NOT NULL) AS student_ids
    FROM class_sessions cs
    LEFT JOIN class_participants cp ON cp.session_id = cs.id
    WHERE cs.status = 'scheduled' AND cs.starts_at > ${from} AND cs.starts_at <= ${to}
      AND cs.created_at <= cs.starts_at - make_interval(mins => ${Math.round(bookedBefore / MINUTE)})
    GROUP BY cs.id
    ORDER BY cs.starts_at
    LIMIT ${BATCH}
  `);
  return rowsOf<ClassRow>(result);
}

async function reminders(now: Date, kind: "reminder-24h" | "reminder-1h") {
  const day = kind === "reminder-24h";
  // 24 h: anything starting in the next day (but not within the hour); 1 h: the next 65 minutes.
  const rows = day
    ? await classesStartingBetween(new Date(now.getTime() + 70 * MINUTE), new Date(now.getTime() + DAY), 23 * HOUR)
    : await classesStartingBetween(now, new Date(now.getTime() + 65 * MINUTE), 2 * HOUR);
  let sent = 0;
  for (const row of rows) {
    const people = [row.teacher_id, ...(row.student_ids ?? [])];
    const prefs = await getPreferences(people);
    const wanted = people.filter((id) => prefs.get(id)?.notifyReminders !== false);
    const claimed = await claimAll(kind, wanted, row.id);
    if (!claimed.length) continue;
    const startsAt = new Date(row.starts_at);
    await deliverNotice(
      claimed,
      (recipient) => {
        const text = day
          ? copy.reminder24[recipient.locale](row.topic, formatWhen(startsAt, recipient.locale, recipient.timeZone))
          : copy.reminder1[recipient.locale](row.topic, shortTime(startsAt, recipient));
        return { ...text, link: day ? `/classes/${row.id}` : `/classes/${row.id}/room` };
      },
      // The 1-hour reminder is a phone ping; the e-mail is for the day before.
      day ? { inbox: true, email: true, push: true } : { inbox: false, email: false, push: true },
    );
    sent += claimed.length;
  }
  return sent;
}

async function roomsNotOpened(now: Date) {
  const result = await db.execute(sql`
    SELECT cs.id, cs.topic, cs.starts_at, cs.teacher_id, u.name AS teacher_name
    FROM class_sessions cs
    JOIN users u ON u.id = cs.teacher_id
    WHERE cs.status = 'scheduled' AND cs.live_started_at IS NULL
      AND cs.starts_at <= ${new Date(now.getTime() - 5 * MINUTE)} AND cs.ends_at > ${now}
    LIMIT ${BATCH}
  `);
  const rows = rowsOf<{ id: string; topic: string; starts_at: Date | string; teacher_id: string; teacher_name: string }>(result);
  if (!rows.length) return 0;
  const coordinators = rowsOf<{ id: string }>(
    await db.execute(sql`
      SELECT id FROM users WHERE 'manager' = ANY(roles) AND email NOT LIKE '%@deleted.invalid'
    `),
  ).map((row) => row.id);
  let sent = 0;
  for (const row of rows) {
    const claimed = await claimAll("room-not-opened", [row.teacher_id, ...coordinators], row.id);
    if (!claimed.length) continue;
    const minutes = Math.floor((now.getTime() - new Date(row.starts_at).getTime()) / MINUTE);
    await deliverNotice(claimed, (recipient) => ({
      ...copy.notOpened[recipient.locale](row.topic, row.teacher_name, minutes),
      link: recipient.id === row.teacher_id ? `/classes/${row.id}/room` : `/classes/${row.id}`,
    }));
    sent += claimed.length;
  }
  return sent;
}

async function afterClass(now: Date) {
  const result = await db.execute(sql`
    SELECT cs.id, cs.topic, cp.user_id
    FROM class_sessions cs
    JOIN class_participants cp ON cp.session_id = cs.id
    WHERE cs.status <> 'canceled'
      AND cs.ends_at <= ${new Date(now.getTime() - 10 * MINUTE)} AND cs.ends_at > ${new Date(now.getTime() - 6 * HOUR)}
      AND (cp.first_joined_at IS NOT NULL OR cp.seconds_present > 0)
      AND NOT EXISTS (
        SELECT 1 FROM class_ratings r WHERE r.session_id = cs.id AND r.student_id = cp.user_id
      )
    LIMIT ${BATCH}
  `);
  const rows = rowsOf<{ id: string; topic: string; user_id: string }>(result);
  const prefs = await getPreferences(rows.map((row) => row.user_id));
  let sent = 0;
  for (const row of rows) {
    if (prefs.get(row.user_id)?.notifyReminders === false) continue;
    if (!(await claimOnce("after-class", row.user_id, row.id))) continue;
    await deliverNotice([row.user_id], (recipient) => ({
      ...copy.afterClass[recipient.locale](row.topic),
      link: `/classes/${row.id}`,
    }));
    sent += 1;
  }
  return sent;
}

/** Students with their total credits, last class and next booking (staff accounts left out). */
async function studentCredits(now: Date) {
  const result = await db.execute(sql`
    WITH students AS (
      SELECT id, created_at, timezone FROM users
      WHERE 'student' = ANY(roles) AND NOT (roles && ARRAY['teacher','manager','admin']::text[])
        AND email NOT LIKE '%@deleted.invalid'
    ),
    balances AS (
      SELECT s.id, coalesce(sum(ca.balance), 0)::int AS balance
      FROM students s
      LEFT JOIN credit_accounts ca ON ca.holder = 'user:' || s.id
        OR ca.holder IN (
          SELECT 'pair:' || p.id FROM student_pairs p
          WHERE p.active AND (p.student_a_id = s.id OR p.student_b_id = s.id)
        )
      GROUP BY s.id
    ),
    classes AS (
      SELECT cp.user_id AS id,
        max(cs.starts_at) FILTER (WHERE cs.starts_at <= ${now}) AS last_class,
        bool_or(cs.starts_at > ${now}) AS has_next
      FROM class_participants cp JOIN class_sessions cs ON cs.id = cp.session_id
      WHERE cs.status <> 'canceled'
      GROUP BY cp.user_id
    )
    SELECT s.id, s.created_at, s.timezone, b.balance, c.last_class, coalesce(c.has_next, false) AS has_next
    FROM students s JOIN balances b ON b.id = s.id LEFT JOIN classes c ON c.id = s.id
  `);
  return rowsOf<{
    id: string;
    created_at: Date | string;
    timezone: string | null;
    balance: number;
    last_class: Date | string | null;
    has_next: boolean;
  }>(result);
}

async function nudges(now: Date) {
  const students = await studentCredits(now);
  const prefs = await getPreferences(students.map((row) => row.id));
  const fortnight = `f${Math.floor(now.getTime() / (14 * DAY))}`;
  const month = `m${Math.floor(now.getTime() / (30 * DAY))}`;
  let low = 0;
  let back = 0;
  for (const row of students) {
    if (prefs.get(row.id)?.notifyNudges === false) continue;
    if (!isDaytime(now, row.timezone || "America/New_York")) continue;
    const last = row.last_class ? new Date(row.last_class).getTime() : null;
    const balance = Number(row.balance);

    // Active students (a class in the last 30 days) running out.
    if (balance <= 1 && last && now.getTime() - last < 30 * DAY) {
      if (await claimOnce("low-credits", row.id, fortnight)) {
        await deliverNotice([row.id], (recipient) => ({
          ...copy.lowCredits[recipient.locale](balance),
          link: "/credits?tab=buy",
        }));
        low += 1;
      }
      continue;
    }

    // Credits left, nothing booked, two weeks away (or never came after signing up).
    const quietSince = last ?? new Date(row.created_at).getTime();
    if (balance > 0 && !row.has_next && now.getTime() - quietSince > 14 * DAY) {
      if (await claimOnce("come-back", row.id, month)) {
        await deliverNotice([row.id], (recipient) => ({
          ...copy.comeBack[recipient.locale](balance),
          link: "/classes?tab=book",
        }));
        back += 1;
      }
    }
  }
  return { lowCredits: low, comeBack: back };
}

export async function runScheduledNotifications() {
  const now = appNowDate();
  const started = Date.now();
  await accrueEarnings();
  const result = {
    reminders24h: await reminders(now, "reminder-24h"),
    reminders1h: await reminders(now, "reminder-1h"),
    roomsNotOpened: await roomsNotOpened(now),
    afterClass: await afterClass(now),
    postClassRecaps: await sendPostClassRecaps(now),
    assignmentDue: await sendAssignmentDueReminders(now),
    teacherNoShows: await processTeacherNoShows(now),
    ...(await nudges(now)),
    ms: 0,
  };
  result.ms = Date.now() - started;
  return result;
}
