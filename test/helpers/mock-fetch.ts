import { vi } from 'vitest';

export interface MockedCall {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

export interface MockFetchResponse {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
  /** Raw body bytes/text — used instead of JSON-encoding `body` (for binary/file responses). */
  rawBody?: string | ArrayBuffer;
}

/**
 * A minimal, dependency-free stand-in for `fetch` used across the test
 * suite. Queue responses with `.mockResponseOnce(...)`, or throw a network
 * error with `.mockRejectOnce(...)`; inspect what was sent via `.calls`.
 */
export function createMockFetch() {
  const queue: Array<{ response?: MockFetchResponse; error?: unknown }> = [];
  const calls: Array<MockedCall> = [];

  const fetchFn = vi.fn(async (input: string | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    let body: unknown = init?.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        // leave as raw string (e.g. a non-JSON body)
      }
    }
    calls.push({ url: String(input), method: init?.method ?? 'GET', headers, body });

    const next = queue.shift();
    if (!next) throw new Error('No mock response queued for fetch call: ' + String(input));
    if (next.error) throw next.error;

    const { status = 200, body: resBody, headers: resHeaders = {}, rawBody } = next.response!;
    const responseBody = rawBody !== undefined ? rawBody : resBody !== undefined ? JSON.stringify(resBody) : undefined;
    return new Response(responseBody, {
      status,
      headers: { 'content-type': 'application/json', ...resHeaders },
    });
  });

  return {
    fetchFn: fetchFn as unknown as typeof fetch,
    calls,
    mockResponseOnce(response: MockFetchResponse) {
      queue.push({ response });
    },
    mockRejectOnce(error: unknown) {
      queue.push({ error });
    },
  };
}
