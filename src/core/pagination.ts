import type { HttpClient, QueryParams } from './http.js';
import type { RequestOpts } from './request-options.js';
import type { ListResponse } from '../generated/schemas.js';

export interface CursorParams {
  limit?: number;
  starting_after?: string;
}

/**
 * A single page of results, returned eagerly, that is *also* an async
 * iterable over every page from here on — so both of these work:
 *
 * ```ts
 * const page = await client.templates.list();
 * for (const template of page.data) { ... }
 *
 * for await (const template of client.templates.list()) { ... }
 * ```
 *
 * The second form fetches further pages lazily, one at a time, only as the
 * loop asks for more — it never loads the whole collection into memory.
 */
export class Page<T> implements AsyncIterable<T> {
  readonly data: ReadonlyArray<T>;
  readonly hasMore: boolean;
  readonly nextCursor: string | null;
  private readonly fetchPage: (params: CursorParams) => Promise<Page<T>>;
  private readonly baseParams: CursorParams;

  constructor(response: ListResponse<T>, fetchPage: (params: CursorParams) => Promise<Page<T>>, baseParams: CursorParams) {
    this.data = response.data;
    this.hasMore = response.has_more;
    this.nextCursor = response.next_cursor;
    this.fetchPage = fetchPage;
    this.baseParams = baseParams;
  }

  /** Fetches the next page, or `null` when {@link hasMore} is false. */
  async getNextPage(): Promise<Page<T> | null> {
    if (!this.hasMore || !this.nextCursor) return null;
    return this.fetchPage({ ...this.baseParams, starting_after: this.nextCursor });
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    yield* this.data;
    let next = await this.getNextPage();
    while (next) {
      yield* next.data;
      next = await next.getNextPage();
    }
  }

  /** Collects every remaining item into one array. Be sure the collection is bounded. */
  async toArray(): Promise<Array<T>> {
    const items: Array<T> = [];
    for await (const item of this) items.push(item);
    return items;
  }
}

/**
 * A `Promise<Page<T>>` that is *also* directly async-iterable, so a list
 * method's result can be awaited (`const page = await client.x.list()`) or
 * iterated without awaiting first (`for await (const x of client.x.list())`).
 */
export class PagePromise<T> extends Promise<Page<T>> implements AsyncIterable<T> {
  static override get [Symbol.species](): typeof Promise {
    return Promise;
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    const page = await this;
    yield* page;
  }
}

/** Wraps a page-fetching function so its result can be awaited or iterated directly. */
export function listPromise<T>(fetchPage: (params: CursorParams) => Promise<Page<T>>, params: CursorParams): PagePromise<T> {
  return new PagePromise<T>((resolve, reject) => {
    fetchPage(params).then(resolve, reject);
  });
}

/**
 * The one-liner every resource's `list()` method delegates to: issues a
 * `GET`, wraps the envelope in a {@link Page}, and returns something that
 * is both an awaitable first page and an async iterator over every page.
 */
export function paginate<T, P extends CursorParams>(http: HttpClient, path: string, params: P, opts: RequestOpts = {}): PagePromise<T> {
  const fetchPage = async (p: P): Promise<Page<T>> => {
    const { data } = await http.request<ListResponse<T>>({
      method: 'GET',
      path,
      query: p as unknown as QueryParams,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return new Page<T>(data, fetchPage as (params: CursorParams) => Promise<Page<T>>, p);
  };
  return listPromise(fetchPage as (params: CursorParams) => Promise<Page<T>>, params);
}
