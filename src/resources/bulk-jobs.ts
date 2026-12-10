import { APIResource } from '../core/resource.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import type { IdempotentRequestOpts, RequestOpts } from '../core/request-options.js';
import type { BulkJob, CreateBulkJobRequest } from '../generated/schemas.js';

export interface ListBulkJobsParams {
  limit?: number;
  starting_after?: string;
}

export interface UpdateBulkJobParams {
  failed_count?: number;
  status?: 'running' | 'stopped';
}

export class BulkJobs extends APIResource {
  /** Starts a bulk render run from CSV text (1–500 data rows). */
  async create(params: CreateBulkJobRequest, opts: IdempotentRequestOpts = {}): Promise<BulkJob> {
    const { data } = await this.http.request<BulkJob>({
      method: 'POST',
      path: '/bulk-jobs',
      body: params,
      idempotencyKey: opts.idempotencyKey,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return data;
  }

  /** Retrieves a bulk render run. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<BulkJob> {
    const { data } = await this.http.request<BulkJob>({ method: 'GET', path: `/bulk-jobs/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Updates a bulk run's status or failed count. */
  async update(id: string, params: UpdateBulkJobParams, opts: RequestOpts = {}): Promise<BulkJob> {
    const { data } = await this.http.request<BulkJob>({
      method: 'PATCH',
      path: `/bulk-jobs/${encodeURIComponent(id)}`,
      body: params,
      ...opts,
    });
    return data;
  }

  /** Deletes a bulk render run, its history entry, its ledger rows and its stored objects. */
  async delete(id: string, opts: RequestOpts = {}): Promise<void> {
    await this.http.request<void>({ method: 'DELETE', path: `/bulk-jobs/${encodeURIComponent(id)}`, ...opts });
  }

  /** Lists bulk render runs. */
  list(params: ListBulkJobsParams = {}, opts: RequestOpts = {}): PagePromise<BulkJob> {
    return paginate<BulkJob, ListBulkJobsParams>(this.http, '/bulk-jobs', params, opts);
  }

  /** Closes a bulk run. */
  async complete(id: string, opts: RequestOpts = {}): Promise<BulkJob> {
    const { data } = await this.http.request<BulkJob>({ method: 'POST', path: `/bulk-jobs/${encodeURIComponent(id)}/complete`, ...opts });
    return data;
  }
}
