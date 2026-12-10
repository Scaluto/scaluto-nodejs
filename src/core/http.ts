import { APIConnectionError, APIConnectionTimeoutError, errorFromResponse, type ScalutoError } from './errors.js';
import type { ErrorObject } from '../generated/schemas.js';

export type QueryValue = string | number | boolean | undefined | null | Array<string>;
export type QueryParams = Record<string, QueryValue>;

export interface RequestOptions {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  query?: QueryParams;
  /** A JSON-serializable body, or a `FormData` for multipart uploads. */
  body?: unknown;
  headers?: Record<string, string>;
  /**
   * Sent as `Idempotency-Key`. Only pass this for the creating POSTs the API
   * documents support (see docs/api.md#idempotency-keys) — the transport
   * does not check which operation you're calling.
   */
  idempotencyKey?: string;
  /** Overrides the client's default timeout for this call only. */
  timeoutMs?: number;
  /** Overrides the client's default retry count for this call only. */
  maxRetries?: number;
  signal?: AbortSignal;
}

export interface RawResponse<T> {
  data: T;
  response: Response;
  requestId: string | null;
}

export interface HttpClientConfig {
  apiKey: string;
  baseURL: string;
  timeoutMs: number;
  maxRetries: number;
  defaultHeaders?: Record<string, string>;
  fetch: typeof fetch;
}

const SDK_VERSION = '0.1.0';

function buildQueryString(query: QueryParams | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item);
    } else {
      params.append(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/** Methods it is safe to retry automatically: they never duplicate work. */
function isSafeToRetry(method: RequestOptions['method'], idempotencyKey: string | undefined): boolean {
  if (method === 'GET') return true;
  // A POST/PATCH/DELETE is only safe to retry automatically when the caller
  // gave us an idempotency key — repeating it then replays the original
  // response instead of doing the work twice. Never retry an unsafe write
  // silently just because it looked transient.
  return idempotencyKey !== undefined;
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function backoffDelayMs(attempt: number, retryAfterHeader: string | null): number {
  if (retryAfterHeader) {
    const seconds = Number(retryAfterHeader);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  }
  const base = Math.min(500 * 2 ** attempt, 8000);
  const jitter = Math.random() * base * 0.2;
  return base + jitter;
}

/**
 * The HTTP transport. Handles auth, JSON (de)serialization, timeouts, and a
 * conservative automatic retry policy. This is intentionally the only layer
 * that touches `fetch` — resource classes never do.
 */
export class HttpClient {
  private readonly apiKey: string;
  private readonly baseURL: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchFn: typeof fetch;

  constructor(config: HttpClientConfig) {
    this.apiKey = config.apiKey;
    this.baseURL = config.baseURL.replace(/\/+$/, '');
    this.timeoutMs = config.timeoutMs;
    this.maxRetries = config.maxRetries;
    this.defaultHeaders = config.defaultHeaders ?? {};
    this.fetchFn = config.fetch;
  }

  /** JSON in, JSON out — the path for every endpoint except file upload/download. */
  async request<T>(options: RequestOptions): Promise<RawResponse<T>> {
    const { response, requestId } = await this.send(options);
    const text = await response.text();
    const data = text ? (JSON.parse(text) as T) : (undefined as T);
    return { data, response, requestId };
  }

  /** For the one endpoint that returns bytes, not JSON: `GET /v1/files/{id}/{signature}`. */
  async requestBinary(options: RequestOptions): Promise<{ data: ArrayBuffer; response: Response; requestId: string | null }> {
    const { response, requestId } = await this.send(options);
    const data = await response.arrayBuffer();
    return { data, response, requestId };
  }

  private async send(options: RequestOptions): Promise<{ response: Response; requestId: string | null }> {
    const maxRetries = options.maxRetries ?? this.maxRetries;
    const timeoutMs = options.timeoutMs ?? this.timeoutMs;
    const url = `${this.baseURL}${options.path}${buildQueryString(options.query)}`;

    const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
    const headers = new Headers(this.defaultHeaders);
    headers.set('Authorization', `Bearer ${this.apiKey}`);
    headers.set('Accept', 'application/json');
    headers.set('User-Agent', `scaluto-node/${SDK_VERSION}`);
    if (!isFormData && options.body !== undefined) headers.set('Content-Type', 'application/json');
    if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey);
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);

    const body = isFormData ? (options.body as FormData) : options.body !== undefined ? JSON.stringify(options.body) : undefined;

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      // Let the caller's own signal abort us too, without fighting our own timeout controller.
      const onCallerAbort = () => controller.abort();
      options.signal?.addEventListener('abort', onCallerAbort);

      try {
        const response = await this.fetchFn(url, {
          method: options.method,
          headers,
          body,
          signal: controller.signal,
          // Redirects never carry our Authorization header to a new origin:
          // standard fetch implementations strip it on cross-origin redirect,
          // and nothing in this SDK re-attaches it by hand.
          redirect: 'follow',
        });
        const requestId = response.headers.get('x-request-id');

        if (response.ok) return { response, requestId };

        const canRetry =
          attempt < maxRetries && isSafeToRetry(options.method, options.idempotencyKey) && isRetryableStatus(response.status);
        if (canRetry) {
          await sleep(backoffDelayMs(attempt, response.headers.get('retry-after')));
          continue;
        }

        const errorBody = await safeParseError(response);
        throw errorFromResponse(response.status, errorBody, response.headers);
      } catch (err) {
        if (isScalutoError(err)) throw err;

        const timedOut = controller.signal.aborted && !options.signal?.aborted;
        const connError = timedOut
          ? new APIConnectionTimeoutError({ message: `Request timed out after ${timeoutMs}ms`, cause: err })
          : new APIConnectionError({ message: connectionErrorMessage(err), cause: err });

        lastError = connError;
        const canRetryNetwork = attempt < maxRetries && isSafeToRetry(options.method, options.idempotencyKey);
        if (canRetryNetwork) {
          await sleep(backoffDelayMs(attempt, null));
          continue;
        }
        throw connError;
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener('abort', onCallerAbort);
      }
    }

    // Unreachable in practice (the loop always returns or throws), but keeps TypeScript happy.
    throw lastError ?? new APIConnectionError({ message: 'Request failed for an unknown reason' });
  }
}

function connectionErrorMessage(err: unknown): string {
  if (err instanceof Error) return `Connection error: ${err.message}`;
  return 'Connection error';
}

function isScalutoError(err: unknown): err is ScalutoError {
  return err instanceof Error && 'status' in err && 'code' in err;
}

async function safeParseError(response: Response): Promise<ErrorObject | undefined> {
  try {
    const text = await response.text();
    if (!text) return undefined;
    const parsed = JSON.parse(text) as { error?: ErrorObject };
    return parsed.error;
  } catch {
    return undefined;
  }
}
