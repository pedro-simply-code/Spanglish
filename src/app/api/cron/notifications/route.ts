import { timingSafeEqual } from "node:crypto";
import { env } from "@/env";
import { runScheduledNotifications } from "@/server/notifications/scheduler";

/**
 * Class reminders, "room not open" alerts, after-class ratings, credit nudges
 * and teacher earnings. Call it every 5 minutes with the header
 * `Authorization: Bearer <CRON_SECRET>` (Vercel Cron sends it by itself).
 * Safe to call more often: every message is sent once.
 */

export const maxDuration = 60;

function authorized(request: Request) {
  if (!env.CRON_SECRET) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${env.CRON_SECRET}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!env.CRON_SECRET) return new Response("CRON_SECRET is not set", { status: 503 });
  if (!authorized(request)) return new Response("Unauthorized", { status: 401 });
  return Response.json(await runScheduledNotifications());
}
