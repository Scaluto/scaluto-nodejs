import { describe, expect, it } from 'vitest';
import { APIConnectionError, APIConnectionTimeoutError } from '../../src/core/errors.js';
import { createTestClient } from '../helpers/test-client.js';

describe('network failures', () => {
  it('wraps a fetch rejection in APIConnectionError', async () => {
    const { client, mockRejectOnce } = createTestClient();
    mockRejectOnce(new TypeError('fetch failed'));

    await expect(client.renders.retrieve('rnd_1')).rejects.toBeInstanceOf(APIConnectionError);
  });

  it('throws APIConnectionTimeoutError when the request exceeds its timeout', async () => {
    // Never settles on its own — only our own timeout's abort() ends it, exactly
    // like a real hung connection would behave against an AbortSignal.
    const hangingFetch: typeof fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('The operation was aborted');
          err.name = 'AbortError';
          reject(err);
        });
      });

    const { client } = createTestClient({ fetch: hangingFetch, timeout: 20 });

    await expect(client.renders.retrieve('rnd_1')).rejects.toBeInstanceOf(APIConnectionTimeoutError);
  });
});

describe('automatic retries', () => {
  it('retries a GET on a 503 and succeeds on the second attempt', async () => {
    const { client, mockResponseOnce, calls } = createTestClient({ maxRetries: 1 });
    mockResponseOnce({ status: 503, body: { error: { code: 'render_failed', message: 'try again' } } });
    mockResponseOnce({ status: 200, body: { id: 'rnd_1', object: 'render', status: 'completed' } });

    const render = await client.renders.retrieve('rnd_1');

    expect(render.status).toBe('completed');
    expect(calls).toHaveLength(2);
  });

  it('does not retry a POST without an idempotency key, even on a retryable status', async () => {
    const { client, mockResponseOnce, calls } = createTestClient({ maxRetries: 2 });
    mockResponseOnce({ status: 503, body: { error: { code: 'render_failed', message: 'try again' } } });

    await expect(client.renders.create({ template_id: 1 })).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });

  it('does retry a POST that was sent with an idempotency key', async () => {
    const { client, mockResponseOnce, calls } = createTestClient({ maxRetries: 1 });
    mockResponseOnce({ status: 500, body: { error: { code: 'internal_error', message: 'oops' } } });
    mockResponseOnce({ status: 201, body: { id: 'rnd_1', object: 'render', status: 'completed' } });

    const render = await client.renders.create({ template_id: 1 }, { idempotencyKey: 'key-123' });

    expect(render.status).toBe('completed');
    expect(calls).toHaveLength(2);
    expect(calls[1]!.headers.get('idempotency-key')).toBe('key-123');
  });

  it('does not retry a non-retryable 4xx status', async () => {
    const { client, mockResponseOnce, calls } = createTestClient({ maxRetries: 2 });
    mockResponseOnce({ status: 404, body: { error: { code: 'not_found', message: 'nope' } } });

    await expect(client.renders.retrieve('rnd_1')).rejects.toThrow();
    expect(calls).toHaveLength(1);
  });
});
