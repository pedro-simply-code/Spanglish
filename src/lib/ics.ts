/* iCalendar (RFC 5545) helpers shared by the calendar feed and class e-mails. */

export function icsText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

export const icsDate = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/**
 * One class as an e-mail invitation (.ics attachment): calendars add it, move
 * it when the time changes and remove it when it is canceled (same UID).
 */
export function buildClassInvite(input: {
  classId: string;
  title: string;
  description: string;
  startsAt: Date;
  endsAt: Date;
  url: string;
  canceled?: boolean;
}) {
  const now = new Date();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Spanglish Academy//Classes//EN",
    "CALSCALE:GREGORIAN",
    `METHOD:${input.canceled ? "CANCEL" : "PUBLISH"}`,
    "BEGIN:VEVENT",
    `UID:${input.classId}@spanglish.academy`,
    // Later updates must carry a higher sequence: seconds since 2024 fit and only grow.
    `SEQUENCE:${Math.floor((now.getTime() - Date.UTC(2024, 0, 1)) / 1000)}`,
    `DTSTAMP:${icsDate(now.toISOString())}`,
    `DTSTART:${icsDate(input.startsAt.toISOString())}`,
    `DTEND:${icsDate(input.endsAt.toISOString())}`,
    `SUMMARY:${icsText(input.title)}`,
    `DESCRIPTION:${icsText(`${input.description} ${input.url}`)}`,
    `URL:${input.url}`,
    `STATUS:${input.canceled ? "CANCELLED" : "CONFIRMED"}`,
    ...(input.canceled
      ? []
      : ["BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Spanglish", "TRIGGER:-PT15M", "END:VALARM"]),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map((line) => (line.length <= 74 ? line : line.match(/.{1,73}/g)!.join("\r\n "))).join("\r\n");
}
