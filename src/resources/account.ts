import { APIResource } from '../core/resource.js';
import type { QueryParams } from '../core/http.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import type { RequestOpts } from '../core/request-options.js';
import type { AuditEvent, LedgerEntry, ListResponse, Me, Member, Plan, UsageDay } from '../generated/schemas.js';

export interface GetUsageParams {
  from?: string;
  to?: string;
  group_by?: 'day';
}

export interface ListParams {
  limit?: number;
  starting_after?: string;
}

/** The `Account` tag's endpoints: who's calling, the workspace's plan, usage, credits, members and audit log. */
export class Account extends APIResource {
  /** Who is calling, and in which workspace. The connection test a Zapier/n8n/Make integration runs. */
  async me(opts: RequestOpts = {}): Promise<Me> {
    const { data } = await this.http.request<Me>({ method: 'GET', path: '/me', ...opts });
    return data;
  }

  /** This workspace's current plan, limits and renewal. */
  async getPlan(opts: RequestOpts = {}): Promise<Plan> {
    const { data } = await this.http.request<Plan>({ method: 'GET', path: '/plan', ...opts });
    return data;
  }

  /** Rendered images and credits spent, by day. Not paginated — bounded by `from`/`to`. */
  async getUsage(params: GetUsageParams = {}, opts: RequestOpts = {}): Promise<Array<UsageDay>> {
    const { data } = await this.http.request<ListResponse<UsageDay>>({
      method: 'GET',
      path: '/usage',
      query: params as QueryParams,
      ...opts,
    });
    return data.data;
  }

  /** Paged credit movements. */
  getCreditsLedger(params: ListParams = {}, opts: RequestOpts = {}): PagePromise<LedgerEntry> {
    return paginate<LedgerEntry, ListParams>(this.http, '/credits/ledger', params, opts);
  }

  /** Lists workspace members. Needs the sensitive `members:manage` scope. */
  listMembers(params: ListParams = {}, opts: RequestOpts = {}): PagePromise<Member> {
    return paginate<Member, ListParams>(this.http, '/members', params, opts);
  }

  /** Lists the workspace's audit log. Needs the sensitive `audit:read` scope. */
  listAuditLog(params: ListParams = {}, opts: RequestOpts = {}): PagePromise<AuditEvent> {
    return paginate<AuditEvent, ListParams>(this.http, '/audit-log', params, opts);
  }
}
