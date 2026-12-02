import type { Email } from "@/features/email/types";

/** Server actions serialize `Date` as ISO strings — revive for client UI. */
export function reviveEmail(email: Email): Email {
  return {
    ...email,
    time: email.time instanceof Date ? email.time : new Date(email.time),
  };
}