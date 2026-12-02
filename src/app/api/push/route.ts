import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { env } from "@/env";
import { apiError, json, requireApiActor } from "@/server/api/http";
import { db } from "@/server/db";
import { pushSubscriptions } from "@/server/db/schema";

/*
 * This browser's Web Push subscription for the signed-in person.
 *   POST   { endpoint, keys: { p256dh, auth } } → turn notifications on here
 *   DELETE { endpoint }                         → turn them off here
 */

const MAX_DEVICES = 10;

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = new URL(origin).host;
  return [request.headers.get("host"), request.headers.get("x-forwarded-host"), new URL(env.NEXT_PUBLIC_APP_URL).host].includes(host);
}

/** Push services are HTTPS on the open internet; anything else is refused. */
function validEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/.test(url.hostname);
  } catch {
    return false;
  }
}

const key = (value: unknown, min: number, max: number) =>
  typeof value === "string" && value.length >= min && value.length <= max && /^[A-Za-z0-9_-]+=*$/.test(value);

export async function POST(request: Request) {
  if (!sameOrigin(request)) return apiError(403, "FORBIDDEN", "Cross-site request.");
  const guard = await requireApiActor({ allowIncompleteProfile: true });
  if (guard.response) return guard.response;
  const body = (await request.json().catch(() => null)) as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  } | null;
  if (!body || !validEndpoint(body.endpoint) || !key(body.keys?.p256dh, 80, 120) || !key(body.keys?.auth, 16, 40)) {
    return apiError(400, "INVALID_SUBSCRIPTION", "Invalid subscription.");
  }
  const devices = await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(eq(pushSubscriptions.userId, guard.actor.userId));
  if (devices.length >= MAX_DEVICES) return apiError(409, "TOO_MANY_DEVICES", "Turn notifications off on another device first.");
  await db
    .insert(pushSubscriptions)
    .values({
      id: randomUUID(),
      userId: guard.actor.userId,
      endpoint: body.endpoint,
      p256dh: String(body.keys!.p256dh),
      auth: String(body.keys!.auth),
    })
    // The same browser re-subscribing (or a shared one) belongs to whoever is signed in now.
    .onConflictDoUpdate({
      target: pushSubscriptions.endpoint,
      set: { userId: guard.actor.userId, p256dh: String(body.keys!.p256dh), auth: String(body.keys!.auth) },
    });
  return json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return apiError(403, "FORBIDDEN", "Cross-site request.");
  const guard = await requireApiActor({ allowIncompleteProfile: true });
  if (guard.response) return guard.response;
  const body = (await request.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (!body || typeof body.endpoint !== "string") return apiError(400, "INVALID_SUBSCRIPTION", "Invalid subscription.");
  await db
    .delete(pushSubscriptions)
    .where(and(eq(pushSubscriptions.endpoint, body.endpoint), eq(pushSubscriptions.userId, guard.actor.userId)));
  return json({ ok: true });
}
