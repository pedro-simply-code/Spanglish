"use client";

/*
 * Browser side of Web Push: the service worker (/sw.js) and this device's
 * subscription. Works in Chrome, Edge, Firefox and Safari 16.4+ (on iPhone
 * only once Spanglish is added to the home screen).
 */

export type PushSupport = "supported" | "unsupported" | "needs-install";

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    // iPhone/iPad Safari only offers push to installed apps.
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
    return ios ? "needs-install" : "unsupported";
  }
  return "supported";
}

export function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => null);
}

export async function currentSubscription() {
  const registration = await registerServiceWorker();
  return registration ? registration.pushManager.getSubscription() : null;
}

function keyBytes(base64url: string) {
  const padded = base64url.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

/** Asks for permission (if needed), subscribes and saves it on the server. */
export async function turnOnPush(publicKey: string): Promise<"on" | "denied" | "failed"> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "denied";
  const registration = await registerServiceWorker();
  if (!registration) return "failed";
  await navigator.serviceWorker.ready;
  try {
    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
    const response = await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription.toJSON()),
    });
    return response.ok ? "on" : "failed";
  } catch {
    return "failed";
  }
}

export async function turnOffPush() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await fetch("/api/push", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: subscription.endpoint }),
  }).catch(() => undefined);
  await subscription.unsubscribe().catch(() => undefined);
}
