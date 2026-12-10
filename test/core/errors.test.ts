import { describe, expect, it } from 'vitest';
import {
  AuthenticationError,
  ConflictError,
  InsufficientCreditsError,
  InternalServerError,
  InvalidRequestError,
  NotFoundError,
  PayloadTooLargeError,
  PermissionError,
  RateLimitError,
} from '../../src/core/errors.js';
import type { ScalutoError } from '../../src/core/errors.js';
import { createTestClient } from '../helpers/test-client.js';

const errorBody = (code: string, message: string) => ({ error: { code, message, param: null, request_id: 'req_abc' } });

describe('error mapping', () => {
  const cases: Array<[number, string, new (...args: never[]) => ScalutoError]> = [
    [400, 'invalid_request', InvalidRequestError],
    [401, 'unauthorized', AuthenticationError],
    [402, 'insufficient_credits', InsufficientCreditsError],
    [403, 'forbidden', PermissionError],
    [404, 'not_found', NotFoundError],
    [409, 'conflict', ConflictError],
    [413, 'payload_too_large', PayloadTooLargeError],
    [429, 'rate_limited', RateLimitError],
    [500, 'internal_error', InternalServerError],
    [503, 'render_failed', InternalServerError],
  ];

  for (const [status, code, ErrorClass] of cases) {
    it(`maps HTTP ${status} (${code}) to ${ErrorClass.name}`, async () => {
      const { client, mockResponseOnce } = createTestClient();
      mockResponseOnce({ status, body: errorBody(code, 'boom') });

      await expect(client.renders.retrieve('rnd_1')).rejects.toBeInstanceOf(ErrorClass);
    });
  }

  it('preserves status, code, message, param and request_id on the thrown error', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({
      status: 404,
      body: { error: { code: 'not_found', message: 'No such render.', param: 'id', request_id: 'req_xyz' } },
    });

    try {
      await client.renders.retrieve('rnd_missing');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(NotFoundError);
      const e = err as NotFoundError;
      expect(e.status).toBe(404);
      expect(e.code).toBe('not_found');
      expect(e.message).toBe('No such render.');
      expect(e.param).toBe('id');
      expect(e.requestId).toBe('req_xyz');
    }
  });

  it('still throws a correctly-typed error for an unrecognized error code (compatibility promise)', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 404, body: errorBody('some_future_code', 'new thing') });

    try {
      await client.renders.retrieve('rnd_1');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(NotFoundError);
      expect((err as NotFoundError).code).toBe('some_future_code');
    }
  });

  it('carries retryAfter from the Retry-After header on a 429', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 429, body: errorBody('rate_limited', 'slow down'), headers: { 'retry-after': '7' } });

    try {
      await client.renders.retrieve('rnd_1');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(RateLimitError);
      expect((err as RateLimitError).retryAfter).toBe(7);
    }
  });
});
