import { APIResource } from '../core/resource.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import type { RequestOpts } from '../core/request-options.js';
import type { Event } from '../generated/schemas.js';

export interface ListEventsParams {
  limit?: number;
  starting_after?: string;
  /** One or more event types, e.g. `["render.completed"]`. */
  type?: Array<string>;
  created_after?: string;
  created_before?: string;
}

export class Events extends APIResource {
  /** Retrieves an event. Kept for 90 days. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<Event> {
    const { data } = await this.http.request<Event>({ method: 'GET', path: `/events/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Lists events. Needs `account:read`. */
  list(params: ListEventsParams = {}, opts: RequestOpts = {}): PagePromise<Event> {
    return paginate<Event, ListEventsParams>(this.http, '/events', params, opts);
  }
}
