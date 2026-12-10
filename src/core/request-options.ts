/** Per-call overrides accepted by every resource method. */
export interface RequestOpts {
  /** Overrides the client's default timeout for this call only. */
  timeoutMs?: number;
  /** Overrides the client's default retry count for this call only. */
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Per-call overrides for the creating `POST`s that support `Idempotency-Key`. */
export interface IdempotentRequestOpts extends RequestOpts {
  /** Up to 255 characters. A retry with the same key and body within 24h replays the original response. */
  idempotencyKey?: string;
}
