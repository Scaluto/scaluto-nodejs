import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyRenderWebhookSignature, verifyWebhookEndpointSignature, WebhookSignatureError } from '../../src/webhooks/signature.js';

function sign(secret: string, timestamp: number, body: string): string {
  const mac = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  return `t=${timestamp},v1=${mac}`;
}

describe('verifyRenderWebhookSignature', () => {
  const apiKey = 'scl_live_abc123';
  const body = JSON.stringify({ id: 'rnd_1', object: 'render', status: 'completed' });

  it('accepts a correctly signed, fresh payload', () => {
    const header = sign(apiKey, Math.floor(Date.now() / 1000), body);
    expect(() => verifyRenderWebhookSignature(body, header, apiKey)).not.toThrow();
  });

  it('rejects a payload signed with the wrong key', () => {
    const header = sign('scl_live_wrong_key', Math.floor(Date.now() / 1000), body);
    expect(() => verifyRenderWebhookSignature(body, header, apiKey)).toThrow(WebhookSignatureError);
  });

  it('rejects a payload whose body was tampered with after signing', () => {
    const header = sign(apiKey, Math.floor(Date.now() / 1000), body);
    const tamperedBody = JSON.stringify({ id: 'rnd_1', object: 'render', status: 'failed' });
    expect(() => verifyRenderWebhookSignature(tamperedBody, header, apiKey)).toThrow(WebhookSignatureError);
  });

  it('rejects a stale signature outside the tolerance window (replay protection)', () => {
    const tenMinutesAgo = Math.floor(Date.now() / 1000) - 600;
    const header = sign(apiKey, tenMinutesAgo, body);
    expect(() => verifyRenderWebhookSignature(body, header, apiKey)).toThrow(WebhookSignatureError);
  });

  it('accepts a custom tolerance window', () => {
    const tenMinutesAgo = Math.floor(Date.now() / 1000) - 600;
    const header = sign(apiKey, tenMinutesAgo, body);
    expect(() => verifyRenderWebhookSignature(body, header, apiKey, { toleranceSeconds: 3600 })).not.toThrow();
  });

  it('rejects a malformed header', () => {
    expect(() => verifyRenderWebhookSignature(body, 'not-a-real-header', apiKey)).toThrow(WebhookSignatureError);
  });
});

describe('verifyWebhookEndpointSignature', () => {
  const secret = 'whsec_abc123';
  const body = JSON.stringify({ id: 'evt_1', object: 'event', type: 'render.completed' });

  it('accepts a correctly signed payload', () => {
    const header = sign(secret, Math.floor(Date.now() / 1000), body);
    expect(() => verifyWebhookEndpointSignature(body, header, secret)).not.toThrow();
  });

  it('accepts a match against either secret during a rotation grace window', () => {
    const oldSecret = 'whsec_old';
    const newSecret = 'whsec_new';
    const timestamp = Math.floor(Date.now() / 1000);
    // The real delivery during rotation carries two v1 values; this is signed with the old one only.
    const header = sign(oldSecret, timestamp, body);

    expect(() => verifyWebhookEndpointSignature(body, header, [oldSecret, newSecret])).not.toThrow();
  });

  it('parses a header carrying two v1 signatures (both secrets active during rotation) and matches either', () => {
    const oldSecret = 'whsec_old';
    const newSecret = 'whsec_new';
    const timestamp = Math.floor(Date.now() / 1000);
    const oldMac = createHmac('sha256', oldSecret).update(`${timestamp}.${body}`).digest('hex');
    const newMac = createHmac('sha256', newSecret).update(`${timestamp}.${body}`).digest('hex');
    const header = `t=${timestamp},v1=${oldMac},v1=${newMac}`;

    expect(() => verifyWebhookEndpointSignature(body, header, oldSecret)).not.toThrow();
    expect(() => verifyWebhookEndpointSignature(body, header, newSecret)).not.toThrow();
  });

  it('rejects when the body does not match any given secret', () => {
    const header = sign('whsec_unrelated', Math.floor(Date.now() / 1000), body);
    expect(() => verifyWebhookEndpointSignature(body, header, ['whsec_old', 'whsec_new'])).toThrow(WebhookSignatureError);
  });
});
