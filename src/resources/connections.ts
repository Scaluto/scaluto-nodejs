import { APIResource } from '../core/resource.js';
import type { RequestOpts } from '../core/request-options.js';
import type { Connection, ListResponse } from '../generated/schemas.js';

export interface ConnectionTestResult {
  ok: boolean;
  message?: string;
}

export class Connections extends APIResource {
  /**
   * Lists connections. Creating one needs a browser (OAuth), so that's app-only
   * — this SDK can only read and test connections that already exist.
   */
  async list(opts: RequestOpts = {}): Promise<Array<Connection>> {
    // No limit/starting_after on this endpoint per the spec — it's a small,
    // unpaginated list, so this returns every connection directly.
    const { data } = await this.http.request<ListResponse<Connection>>({ method: 'GET', path: '/connections', ...opts });
    return data.data;
  }

  /** Tests a connection against its service. Check `ok`, not just the HTTP status. */
  async test(id: string, opts: RequestOpts = {}): Promise<ConnectionTestResult> {
    const { data } = await this.http.request<ConnectionTestResult>({
      method: 'POST',
      path: `/connections/${encodeURIComponent(id)}/test`,
      ...opts,
    });
    return data;
  }
}
