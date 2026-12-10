import type { ErrorObject } from '../generated/schemas.js';

export interface ScalutoErrorOptions {
  message: string;
  status?: number;
  code?: string;
  param?: string | null;
  requestId?: string | null;
  headers?: Headers;
  cause?: unknown;
}

/**
 * Base class for every error this SDK throws for a request that reached the
 * API and got back a non-2xx response. Network/timeout failures throw
 * {@link APIConnectionError} / {@link APIConnectionTimeoutError} instead,
 * which never have a `status` or Scaluto error `code`.
 */
export class ScalutoError extends Error {
  /** The HTTP status code, when the error came from an HTTP response. */
  readonly status?: number;
  /** Scaluto's stable error code (e.g. `"not_found"`), per docs/api.md#errors. */
  readonly code?: string;
  /** The request field at fault, e.g. `"modifications.title.font_size"`. */
  readonly param?: string | null;
  /** Scaluto's request id, useful when contacting support. */
  readonly requestId?: string | null;

  constructor(options: ScalutoErrorOptions) {
    super(options.message, { cause: options.cause });
    this.name = this.constructor.name;
    this.status = options.status;
    this.code = options.code;
    this.param = options.param ?? null;
    this.requestId = options.requestId ?? null;
  }
}

/** 401 `unauthorized` — the key is missing, wrong, or revoked. */
export class AuthenticationError extends ScalutoError {}

/** 403 `forbidden` — the key or role lacks the needed scope or permission. */
export class PermissionError extends ScalutoError {}

/** 400 `invalid_request` — bad JSON, a missing field, an unsupported value. */
export class InvalidRequestError extends ScalutoError {}

/** 404 `not_found`. */
export class NotFoundError extends ScalutoError {}

/**
 * 409 `conflict` — a duplicate `external_id`, an `Idempotency-Key` reused
 * with a different body, a template with no approved version, a bulk job
 * awaiting approval, or `webhook_limit`.
 */
export class ConflictError extends ScalutoError {}

/** 402 `insufficient_credits` — the workspace's balance is empty. */
export class InsufficientCreditsError extends ScalutoError {}

/** 413 `payload_too_large`. */
export class PayloadTooLargeError extends ScalutoError {
  /** Seconds to wait, when the server sent `Retry-After`. */
  readonly retryAfter?: number;
  constructor(options: ScalutoErrorOptions & { retryAfter?: number }) {
    super(options);
    this.retryAfter = options.retryAfter;
  }
}

/** 429 `rate_limited`. `retryAfter` is the `Retry-After` header, in seconds. */
export class RateLimitError extends ScalutoError {
  readonly retryAfter?: number;
  constructor(options: ScalutoErrorOptions & { retryAfter?: number }) {
    super(options);
    this.retryAfter = options.retryAfter;
  }
}

/**
 * 500 `internal_error`, or 500/503/504 `render_failed`. Something broke on
 * Scaluto's side, or a render itself failed/timed out (never charged).
 */
export class InternalServerError extends ScalutoError {
  readonly retryAfter?: number;
  constructor(options: ScalutoErrorOptions & { retryAfter?: number }) {
    super(options);
    this.retryAfter = options.retryAfter;
  }
}

/** A network failure — the request never got an HTTP response at all. */
export class APIConnectionError extends ScalutoError {
  constructor(options: Omit<ScalutoErrorOptions, 'status' | 'code'>) {
    super(options);
  }
}

/** The request was aborted because it exceeded its timeout. */
export class APIConnectionTimeoutError extends APIConnectionError {}

/**
 * Builds the right {@link ScalutoError} subclass for an HTTP response, per
 * the status/code table in docs/api.md#errors. An unrecognized `code` still
 * gets a correctly-typed error for its HTTP status, per the compatibility
 * promise ("treat unknown code as the generic failure its HTTP status
 * describes") — the exact `code` string is preserved on the error either way.
 */
export function errorFromResponse(status: number, body: Partial<ErrorObject> | undefined, headers: Headers): ScalutoError {
  const message = body?.message ?? `Request failed with status ${status}`;
  const code = body?.code;
  const param = body?.param ?? null;
  const requestId = body?.request_id ?? null;
  const retryAfterHeader = headers.get('retry-after');
  const retryAfter = retryAfterHeader ? Number(retryAfterHeader) : undefined;

  const base: ScalutoErrorOptions = { message, status, code, param, requestId, headers };

  switch (status) {
    case 400:
      return new InvalidRequestError(base);
    case 401:
      return new AuthenticationError(base);
    case 402:
      return new InsufficientCreditsError(base);
    case 403:
      return new PermissionError(base);
    case 404:
      return new NotFoundError(base);
    case 409:
      return new ConflictError(base);
    case 413:
      return new PayloadTooLargeError({ ...base, retryAfter });
    case 429:
      return new RateLimitError({ ...base, retryAfter });
    default:
      if (status >= 500) return new InternalServerError({ ...base, retryAfter });
      return new ScalutoError(base);
  }
}
