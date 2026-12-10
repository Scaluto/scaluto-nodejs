import { APIResource } from '../core/resource.js';
import type { RequestOpts } from '../core/request-options.js';
import type { Font, ListResponse } from '../generated/schemas.js';

export class Fonts extends APIResource {
  /** Lists fonts a template's `font_family` may use. Not paginated. */
  async list(opts: RequestOpts = {}): Promise<Array<Font>> {
    const { data } = await this.http.request<ListResponse<Font>>({ method: 'GET', path: '/fonts', ...opts });
    return data.data;
  }
}
