/**
 * Prints new Web Push (VAPID) keys for .env. Run once: `pnpm push:keys`.
 * Changing them later means every device has to turn notifications on again.
 */
import { generateVapidKeys } from "../src/server/notifications/web-push";

const keys = generateVapidKeys();
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log("VAPID_SUBJECT=mailto:hello@spanglish.academy");
