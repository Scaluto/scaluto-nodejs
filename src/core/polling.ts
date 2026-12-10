import { APIConnectionTimeoutError } from './errors.js';

export interface PollOptions {
  /** Milliseconds between polls. Default 1000. */
  intervalMs?: number;
  /** Give up and throw after this many milliseconds total. Default 120_000. */
  timeoutMs?: number;
  signal?: AbortSignal;
}

/**
 * Polls `fetchResource` until `isDone` says the resource reached a terminal
 * state, backing off to a fixed interval between calls so a slow render
 * doesn't turn into a request storm. Stops on the first terminal state,
 * whether that means success or failure — callers check the resource's own
 * `status`/`error` to tell those apart, same as checking it by hand would.
 */
export async function poll<T>(fetchResource: () => Promise<T>, isDone: (resource: T) => boolean, options: PollOptions = {}): Promise<T> {
  const intervalMs = options.intervalMs ?? 1000;
  const timeoutMs = options.timeoutMs ?? 120_000;
  const deadline = Date.now() + timeoutMs;

  while (true) {
    const resource = await fetchResource();
    if (isDone(resource)) return resource;

    if (Date.now() >= deadline) {
      throw new APIConnectionTimeoutError({ message: `Polling timed out after ${timeoutMs}ms without reaching a terminal state` });
    }
    if (options.signal?.aborted) {
      throw new APIConnectionTimeoutError({ message: 'Polling was aborted' });
    }

    await sleep(Math.min(intervalMs, deadline - Date.now()), options.signal);
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timeout = setTimeout(resolve, Math.max(ms, 0));
    signal?.addEventListener('abort', () => {
      clearTimeout(timeout);
      resolve();
    });
  });
}
