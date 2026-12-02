import { env } from "@/env";
import { buildClassInvite } from "@/server/calendar/events";
import type { EmailLocale } from "@/server/email/templates";
import { deliverNotice } from "@/server/notifications/deliver";

/*
 * Class notices: in-app inbox, e-mail with a calendar invitation (.ics) and a
 * push notification on the devices the person turned on.
 */

export type ClassNoticeType =
  | "booked"
  | "booking-confirmed"
  | "canceled"
  | "rescheduled"
  | "reschedule-requested"
  | "reschedule-accepted"
  | "reschedule-declined";

type NoticeInput = {
  type: ClassNoticeType;
  recipientIds: string[];
  actorName: string;
  topic: string;
  startsAt: Date;
  /** For reschedules: the proposed or new time. */
  newStartsAt?: Date;
  durationMinutes: number;
  classId: string;
  reason?: string;
};

/** Types that change the class time or status: they carry a calendar invitation. */
const WITH_INVITE = new Set<ClassNoticeType>(["booked", "booking-confirmed", "canceled", "rescheduled", "reschedule-accepted"]);

const copy: Record<
  EmailLocale,
  Record<ClassNoticeType, { subject: string; body: (input: NoticeInput, when: string, next: string) => string }>
> = {
  en: {
    "booking-confirmed": {
      subject: "Your Spanglish class is booked",
      body: (input, when) =>
        `"${input.topic}" (${input.durationMinutes} min) is booked for ${when}. The calendar invitation is attached; we will remind you 24 hours and 1 hour before.`,
    },
    booked: {
      subject: "New Spanglish class booked",
      body: (input, when) =>
        `${input.actorName} booked "${input.topic}" (${input.durationMinutes} min) on ${when}.`,
    },
    canceled: {
      subject: "A Spanglish class was canceled",
      body: (input, when) =>
        `${input.actorName} canceled "${input.topic}" on ${when}.${input.reason ? `\nReason: ${input.reason}` : ""}`,
    },
    rescheduled: {
      subject: "A Spanglish class was moved",
      body: (input, when, next) =>
        `${input.actorName} moved "${input.topic}" from ${when} to ${next}.`,
    },
    "reschedule-requested": {
      subject: "Your partner wants to move a paired class",
      body: (input, when, next) =>
        `${input.actorName} proposed moving "${input.topic}" from ${when} to ${next}. Accept or decline it on the class page within 24 hours; if you do nothing, the class keeps its current time.`,
    },
    "reschedule-accepted": {
      subject: "Paired class moved",
      body: (input, when, next) =>
        `${input.actorName} accepted moving "${input.topic}" from ${when} to ${next}.`,
    },
    "reschedule-declined": {
      subject: "Paired class keeps its time",
      body: (input, when) =>
        `${input.actorName} declined the new time for "${input.topic}". It stays on ${when}.`,
    },
  },
  es: {
    "booking-confirmed": {
      subject: "Tu clase de Spanglish está reservada",
      body: (input, when) =>
        `"${input.topic}" (${input.durationMinutes} min) quedó reservada para el ${when}. Adjuntamos la invitación de calendario; te recordaremos 24 horas y 1 hora antes.`,
    },
    booked: {
      subject: "Nueva clase de Spanglish reservada",
      body: (input, when) =>
        `${input.actorName} reservó "${input.topic}" (${input.durationMinutes} min) el ${when}.`,
    },
    canceled: {
      subject: "Se canceló una clase de Spanglish",
      body: (input, when) =>
        `${input.actorName} canceló "${input.topic}" del ${when}.${input.reason ? `\nMotivo: ${input.reason}` : ""}`,
    },
    rescheduled: {
      subject: "Se movió una clase de Spanglish",
      body: (input, when, next) =>
        `${input.actorName} movió "${input.topic}" del ${when} al ${next}.`,
    },
    "reschedule-requested": {
      subject: "Tu pareja quiere mover una clase en pareja",
      body: (input, when, next) =>
        `${input.actorName} propone mover "${input.topic}" del ${when} al ${next}. Acéptalo o recházalo en la página de la clase dentro de 24 horas; si no respondes, la clase mantiene su horario.`,
    },
    "reschedule-accepted": {
      subject: "Clase en pareja movida",
      body: (input, when, next) =>
        `${input.actorName} aceptó mover "${input.topic}" del ${when} al ${next}.`,
    },
    "reschedule-declined": {
      subject: "La clase en pareja mantiene su horario",
      body: (input, when) =>
        `${input.actorName} rechazó el nuevo horario de "${input.topic}". Sigue el ${when}.`,
    },
  },
};

export function formatWhen(date: Date, locale: EmailLocale, timeZone: string) {
  return new Intl.DateTimeFormat(locale === "es" ? "es" : "en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

async function deliver(input: NoticeInput) {
  const appBase = env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const startsAt = input.newStartsAt && input.type !== "reschedule-declined" ? input.newStartsAt : input.startsAt;
  const ics = WITH_INVITE.has(input.type)
    ? buildClassInvite({
        classId: input.classId,
        title: `Spanglish · ${input.topic}`,
        description: input.topic,
        startsAt,
        endsAt: new Date(startsAt.getTime() + input.durationMinutes * 60_000),
        url: `${appBase}/classes/${input.classId}`,
        canceled: input.type === "canceled",
      })
    : undefined;

  await deliverNotice(input.recipientIds, (recipient) => {
    const template = copy[recipient.locale][input.type];
    const when = formatWhen(input.startsAt, recipient.locale, recipient.timeZone);
    const next = input.newStartsAt ? formatWhen(input.newStartsAt, recipient.locale, recipient.timeZone) : "";
    return {
      subject: template.subject,
      body: template.body(input, when, next),
      link: `/classes/${input.classId}`,
      ics,
    };
  });
}

/** Sends after the response when possible; errors are logged, never thrown. */
export function sendClassNotice(input: NoticeInput) {
  const task = deliver(input).catch((error) => {
    console.error("[class] notice failed", error);
  });
  void import("next/server")
    .then(({ after }) => after(() => task))
    .catch(() => undefined);
}