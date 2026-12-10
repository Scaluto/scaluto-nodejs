import { APIResource } from '../core/resource.js';
import type { QueryParams } from '../core/http.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import type { RequestOpts } from '../core/request-options.js';
import type { Project, ProjectAnalytics } from '../generated/schemas.js';

export interface ListProjectsParams {
  limit?: number;
  starting_after?: string;
}

export interface ProjectAnalyticsParams {
  /** Default 30, max 365. */
  days?: number;
}

export class Projects extends APIResource {
  /** Retrieves a project. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<Project> {
    const { data } = await this.http.request<Project>({ method: 'GET', path: `/projects/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Lists projects. */
  list(params: ListProjectsParams = {}, opts: RequestOpts = {}): PagePromise<Project> {
    return paginate<Project, ListProjectsParams>(this.http, '/projects', params, opts);
  }

  /** Summarizes a project's rendered work over a window (default 30 days, max 365). */
  async analytics(id: string, params: ProjectAnalyticsParams = {}, opts: RequestOpts = {}): Promise<ProjectAnalytics> {
    const { data } = await this.http.request<ProjectAnalytics>({
      method: 'GET',
      path: `/projects/${encodeURIComponent(id)}/analytics`,
      query: params as QueryParams,
      ...opts,
    });
    return data;
  }
}
