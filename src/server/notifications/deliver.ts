import { eq, inArray, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { env } from "@/env";
import { resolveTimeZone } from "@/lib/timezone";
import { db } from "@/server/db";
import { notificationLog, pushSubscriptions, userPreferences, users } from "@/server/db/schema";
import { sendTransactionalEmail } from "@/server/email/send-transactional";
import { toEmailLocale, type EmailLocale } from "@/server/email/templates";
import { insertPlatformMessage } from "@/server/messages/mailbox";
import { getAcademySystemSenderUserId } from "@/server/messages/system-sender";
import { sendWebPush, type PushKeys } from "@/server/notifications/web-push";

/*
 * One way to tell someone something: the in-app inbox, an e-mail (when the
 * provider is set up and the address did not bounce) and a push notification
 * on every device they turned on. Callers choose the channels.
 */

export type Recipient = {
  id: string;
  name: string;
  locale: EmailLocale;
  timeZone: string;
};

export type NoticeContent = {
  subject: string;
  /** Plain text; the link and the settings line are added below it. */
  body: string;
  /** Path inside the app, e.g. /classes/abc. */
  link: string;
  /** Short line for the phone notification (defaults to the subject). */
  pushBody?: string;
  /** Calendar invitation attached to the e-mail. */
  ics?: string;
};

export type Channels = { inbox?: boolean; email?: boolean; push?: boolean };

export type Preferences = {
  notifyReminders: boolean;
  notifyNudges: boolean;
  weeklyClassGoal: number;
  weeklyLessonGoal: number;
  retentionGuideCompleted: boolean;
  academyMailExternalCopy: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  notifyReminders: true,
  notifyNudges: true,
  weeklyClassGoal: 2,
  weeklyLessonGoal: 3,
  retentionGuideCompleted: false,
  academyMailExternalCopy: false,
};

export async function getPreferences(userIds: string[]): Promise<Map<string, Preferences>> {
  const map = new Map<string, Preferences>(userIds.map((id) => [id, { ...DEFAULT_PREFERENCES }]));
  if (!userIds.length) return map;
  const rows = await db.select().from(userPreferences).where(inArray(userPreferences.userId, userIds));
  for (const row of rows) {
    map.set(row.userId, {
      notifyReminders: row.notifyReminders,
      notifyNudges: row.notifyNudges,
      weeklyClassGoal: row.weeklyClassGoal,
      weeklyLessonGoal: row.weeklyLessonGoal,
      retentionGuideCompleted: row.retentionGuideCompleted,
      academyMailExternalCopy: row.academyMailExternalCopy,
    });
  }
  return map;
}

export function pushKeys(): PushKeys | null {
  return env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY
    ? { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT }
    : null;
}

/**
 * Claims "this message, for this person, about this thing" once. Returns false
 * when it was already sent, so schedulers can run as often as they like.
 */
export async function claimOnce(kind: string, userId: string, ref: string) {
  const rows = await db
    .insert(notificationLog)
    .values({ id: randomUUID(), kind, userId, ref })
    .onConflictDoNothing()
    .returning({ id: notificationLog.id });
  return rows.length > 0;
}

const footer = {
  en: "Choose which notices you get in Settings → Notifications:",
  es: "Elige qué avisos recibes en Configuración → Notificaciones:",
} as const;

export async function deliverNotice(
  userIds: string[],
  build: (recipient: Recipient) => NoticeContent | null,
  channels: Channels = { inbox: true, email: true, push: true },
) {
  const ids = [...new Set(userIds)];
  if (!ids.length) return;
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      locale: users.locale,
      timezone: users.timezone,
      email: users.email,
      bounced: users.emailBouncedAt,
    })
    .from(users)
    .where(sql`${inArray(users.id, ids)} AND ${users.email} NOT LIKE '%@deleted.invalid'`);

  const senderUserId = channels.inbox ? await getAcademySystemSenderUserId() : null;
  const keys = channels.push ? pushKeys() : null;
  const appBase = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

  for (const row of rows) {
    const recipient: Recipient = {
      id: row.id,
      name: row.name,
      locale: toEmailLocale(row.locale),
      timeZone: resolveTimeZone(row.timezone),
    };
    const content = build(recipient);
    if (!content) continue;

    try {
      if (senderUserId) {
        await insertPlatformMessage({
          senderUserId,
          recipientUserId: row.id,
          subject: content.subject,
          body: `${content.body}\n\n${appBase}${content.link}`,
        });
      }

      if (channels.email && !row.bounced) {
        const result = await sendTransactionalEmail({
          to: row.email,
          subject: content.subject,
          text: `${content.body}\n\n${appBase}${content.link}\n\n—\n${footer[recipient.locale]} ${appBase}/settings?tab=notifications`,
          attachments: content.ics
            ? [{ filename: "spanglish-class.ics", content: content.ics, contentType: "text/calendar; charset=utf-8" }]
            : undefined,
        });
        if (!result.delivered && process.env.NODE_ENV !== "production") {
          console.info(`[notice] e-mail to ${row.id} not sent: ${result.devMessage}`);
        }
      }

      if (keys) {
        const devices = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, row.id));
        for (const device of devices) {
          const outcome = await sendWebPush(
            device,
            { title: content.subject, body: content.pushBody ?? content.body.split("\n")[0], url: content.link },
            keys,
          );
          if (outcome === "gone") await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, device.id));
        }
      }
    } catch (error) {
      // One person's failure never stops the others.
      console.error("[notice] delivery failed", error);
    }
  }
}

/** Runs after the response when possible; errors are logged, never thrown. */
export function deliverLater(task: () => Promise<unknown>) {
  const guarded = Promise.resolve()
    .then(task)
    .catch((error) => console.error("[notice] failed", error));
  void import("next/server")
    .then(({ after }) => after(() => guarded))
    .catch(() => undefined);
}
