import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  hkdfSync,
  randomBytes,
  sign,
} from "node:crypto";

/*
 * Web Push without a library: VAPID (RFC 8292) to identify the server and
 * aes128gcm (RFC 8291) to encrypt the message for one browser. Keys are
 * base64url; the public key is the 65-byte uncompressed P-256 point.
 */

export type PushKeys = { publicKey: string; privateKey: string; subject: string };
export type PushTarget = { endpoint: string; p256dh: string; auth: string };

const b64url = (data: Buffer) => data.toString("base64url");
const fromB64url = (value: string) => Buffer.from(value, "base64url");

/** `vapid t=<jwt>, k=<public key>` for one push service (audience). */
export function vapidAuthorization(endpoint: string, keys: PushKeys, nowSeconds = Math.floor(Date.now() / 1000)) {
  const publicKey = fromB64url(keys.publicKey);
  const privateKey = createPrivateKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      d: keys.privateKey,
      x: b64url(publicKey.subarray(1, 33)),
      y: b64url(publicKey.subarray(33, 65)),
    },
  });
  const header = b64url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64url(
    Buffer.from(
      JSON.stringify({ aud: new URL(endpoint).origin, exp: nowSeconds + 12 * 60 * 60, sub: keys.subject }),
    ),
  );
  const signature = sign("sha256", Buffer.from(`${header}.${claims}`), { key: privateKey, dsaEncoding: "ieee-p1363" });
  return `vapid t=${header}.${claims}.${b64url(signature)}, k=${keys.publicKey}`;
}

/** Encrypts one message for a browser subscription (single aes128gcm record). */
export function encryptPayload(
  payload: Buffer,
  target: Pick<PushTarget, "p256dh" | "auth">,
  // Tests pass fixed values; production uses fresh random ones.
  fixed?: { salt: Buffer; serverPrivateKey: Buffer },
) {
  const userPublic = fromB64url(target.p256dh);
  const authSecret = fromB64url(target.auth);
  const server = createECDH("prime256v1");
  if (fixed) server.setPrivateKey(fixed.serverPrivateKey);
  else server.generateKeys();
  const serverPublic = server.getPublicKey();
  const shared = server.computeSecret(userPublic);
  const salt = fixed?.salt ?? randomBytes(16);

  const keyInfo = Buffer.concat([Buffer.from("WebPush: info\0"), userPublic, serverPublic]);
  const ikm = Buffer.from(hkdfSync("sha256", shared, authSecret, keyInfo, 32));
  const contentKey = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));

  const cipher = createCipheriv("aes-128-gcm", contentKey, nonce);
  // 0x02 marks the last (and only) record; no padding.
  const encrypted = Buffer.concat([cipher.update(Buffer.concat([payload, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);

  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(4096);
  return Buffer.concat([salt, recordSize, Buffer.from([serverPublic.length]), serverPublic, encrypted]);
}

export type PushResult = "sent" | "gone" | "failed";

/** Sends one notification. "gone" means the subscription no longer exists (delete it). */
export async function sendWebPush(target: PushTarget, message: object, keys: PushKeys): Promise<PushResult> {
  try {
    const response = await fetch(target.endpoint, {
      method: "POST",
      headers: {
        TTL: String(24 * 60 * 60),
        Urgency: "normal",
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        Authorization: vapidAuthorization(target.endpoint, keys),
      },
      body: new Uint8Array(encryptPayload(Buffer.from(JSON.stringify(message)), target)),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404 || response.status === 410) return "gone";
    return response.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

/** New VAPID keys (base64url), for `pnpm push:keys`. */
export function generateVapidKeys() {
  const ecdh = createECDH("prime256v1");
  ecdh.generateKeys();
  return { publicKey: b64url(ecdh.getPublicKey()), privateKey: b64url(ecdh.getPrivateKey()) };
}
