import { createHmac, timingSafeEqual } from 'node:crypto';

export interface VerifySignatureOptions {
  /** Seconds of clock skew to tolerate before rejecting a signature as stale/replayed. Default 300 (5 minutes), matching docs/api.md. */
  toleranceSeconds?: number;
}

/**
 * Thrown by {@link verifyRenderWebhookSignature} and
 * {@link verifyWebhookEndpointSignature} when a signature header is missing,
 * malformed, outside the timestamp tolerance, or does not match any secret.
 */
export class WebhookSignatureError extends Error {}

function parseSignatureHeader(header: string): { timestamp: number; signatures: Array<string> } {
  const parts = header.split(',').map((p) => p.trim());
  let timestamp: number | undefined;
  const signatures: Array<string> = [];

  for (const part of parts) {
    const [key, value] = part.split('=', 2);
    if (key === 't' && value) timestamp = Number(value);
    else if (key === 'v1' && value) signatures.push(value);
  }

  if (timestamp === undefined || !Number.isFinite(timestamp)) {
    throw new WebhookSignatureError(`Malformed X-Scaluto-Signature header: missing or invalid "t": ${JSON.stringify(header)}`);
  }
  if (signatures.length === 0) {
    throw new WebhookSignatureError(`Malformed X-Scaluto-Signature header: no "v1" value: ${JSON.stringify(header)}`);
  }

  return { timestamp, signatures };
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function verifyAgainstSecrets(rawBody: string, header: string, secrets: Array<string>, toleranceSeconds: number): void {
  const { timestamp, signatures } = parseSignatureHeader(header);

  const ageSeconds = Math.abs(Date.now() / 1000 - timestamp);
  if (ageSeconds > toleranceSeconds) {
    throw new WebhookSignatureError(`Signature timestamp is ${Math.round(ageSeconds)}s old, outside the ${toleranceSeconds}s tolerance`);
  }

  const signedPayload = `${timestamp}.${rawBody}`;
  const matches = secrets.some((secret) => {
    const expected = createHmac('sha256', secret).update(signedPayload).digest('hex');
    return signatures.some((sig) => safeEqualHex(sig, expected));
  });

  if (!matches) {
    throw new WebhookSignatureError('No signature matched the expected HMAC for any provided secret');
  }
}

/**
 * Verifies a **render webhook** (`output.webhook_url` on `POST /v1/renders`
 * or `POST /v1/documents`) — signed with the API key that created the
 * render, per docs/api.md#render-webhooks.
 *
 * @param rawBody The exact, unparsed request body bytes/string your server received — not `JSON.parse`d and re-serialized, since re-serialization can change whitespace and byte-for-byte match the signature.
 * @param signatureHeader The `X-Scaluto-Signature` header value.
 * @param apiKey The API key that created the render (you already hold it).
 * @throws {WebhookSignatureError} if the signature is missing, malformed, stale, or does not match.
 */
export function verifyRenderWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  apiKey: string,
  options: VerifySignatureOptions = {},
): void {
  verifyAgainstSecrets(rawBody, signatureHeader, [apiKey], options.toleranceSeconds ?? 300);
}

/**
 * Verifies an **event delivery** sent to a webhook endpoint you created with
 * `POST /v1/webhooks` — signed with that endpoint's own `whsec_...` secret,
 * per docs/api.md#delivery-and-signing.
 *
 * During the 24-hour grace window after {@link rotateSecret}, pass both the
 * old and new secret; the header may carry a signature for either one, and
 * this accepts a match against any secret you provide.
 *
 * @param rawBody The exact, unparsed request body your server received.
 * @param signatureHeader The `X-Scaluto-Signature` header value.
 * @param secret The endpoint's `whsec_...` secret, or an array of secrets (current + outgoing, during rotation).
 * @throws {WebhookSignatureError} if the signature is missing, malformed, stale, or matches none of the given secrets.
 */
export function verifyWebhookEndpointSignature(
  rawBody: string,
  signatureHeader: string,
  secret: string | Array<string>,
  options: VerifySignatureOptions = {},
): void {
  const secrets = Array.isArray(secret) ? secret : [secret];
  verifyAgainstSecrets(rawBody, signatureHeader, secrets, options.toleranceSeconds ?? 300);
}
