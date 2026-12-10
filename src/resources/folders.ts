import { APIResource } from '../core/resource.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import type { RequestOpts } from '../core/request-options.js';
import type { Folder } from '../generated/schemas.js';

export interface ListFoldersParams {
  limit?: number;
  starting_after?: string;
  /** A project's prefixed id (`prj_...`). */
  project_id?: string;
}

export class Folders extends APIResource {
  /** Retrieves a folder. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<Folder> {
    const { data } = await this.http.request<Folder>({ method: 'GET', path: `/folders/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Lists folders. */
  list(params: ListFoldersParams = {}, opts: RequestOpts = {}): PagePromise<Folder> {
    return paginate<Folder, ListFoldersParams>(this.http, '/folders', params, opts);
  }
}
