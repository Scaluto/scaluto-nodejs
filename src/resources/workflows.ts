import { APIResource } from '../core/resource.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import { poll, type PollOptions } from '../core/polling.js';
import type { IdempotentRequestOpts, RequestOpts } from '../core/request-options.js';
import type { SaveWorkflowRequest, Workflow, WorkflowDetail, WorkflowRun } from '../generated/schemas.js';

export interface ListWorkflowsParams {
  limit?: number;
  starting_after?: string;
  template_id?: string;
  enabled?: boolean;
}

export interface TriggerWorkflowParams {
  /** String values the workflow's template can bind to for this one run. */
  data?: Record<string, string>;
}

export interface ListWorkflowRunsParams {
  limit?: number;
  starting_after?: string;
  status?: string;
}

const isTerminalRun = (run: WorkflowRun): boolean =>
  run.status === 'succeeded' || run.status === 'partial' || run.status === 'failed' || run.status === 'skipped';

class WorkflowRuns extends APIResource {
  /** Runs a workflow now, outside its normal trigger. `409` if the workflow is paused. */
  async trigger(workflowId: string, params: TriggerWorkflowParams = {}, opts: RequestOpts = {}): Promise<WorkflowRun> {
    const { data } = await this.http.request<WorkflowRun>({
      method: 'POST',
      path: `/workflows/${encodeURIComponent(workflowId)}/runs`,
      body: params,
      ...opts,
    });
    return data;
  }

  /** Like {@link trigger}, but polls until the run reaches a terminal status. */
  async triggerAndPoll(workflowId: string, params: TriggerWorkflowParams = {}, opts: RequestOpts & PollOptions = {}): Promise<WorkflowRun> {
    const run = await this.trigger(workflowId, params, opts);
    if (isTerminalRun(run)) return run;
    return this.poll(workflowId, run.id!, opts);
  }

  /** Retrieves a workflow run. */
  async retrieve(workflowId: string, runId: string, opts: RequestOpts = {}): Promise<WorkflowRun> {
    const { data } = await this.http.request<WorkflowRun>({
      method: 'GET',
      path: `/workflows/${encodeURIComponent(workflowId)}/runs/${encodeURIComponent(runId)}`,
      ...opts,
    });
    return data;
  }

  /** Polls a workflow run until it reaches `succeeded`, `partial`, `failed` or `skipped`. */
  async poll(workflowId: string, runId: string, opts: PollOptions & RequestOpts = {}): Promise<WorkflowRun> {
    return poll(() => this.retrieve(workflowId, runId, opts), isTerminalRun, opts);
  }

  /** Lists a workflow's runs. */
  list(workflowId: string, params: ListWorkflowRunsParams = {}, opts: RequestOpts = {}): PagePromise<WorkflowRun> {
    return paginate(this.http, `/workflows/${encodeURIComponent(workflowId)}/runs`, params, opts);
  }
}

export class Workflows extends APIResource {
  readonly runs: WorkflowRuns;

  constructor(...args: ConstructorParameters<typeof APIResource>) {
    super(...args);
    this.runs = new WorkflowRuns(...args);
  }

  /** Creates a workflow: one webhook destination, no spreadsheet source. */
  async create(params: SaveWorkflowRequest, opts: IdempotentRequestOpts = {}): Promise<Workflow> {
    const { data } = await this.http.request<Workflow>({
      method: 'POST',
      path: '/workflows',
      body: params,
      idempotencyKey: opts.idempotencyKey,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return data;
  }

  /** Retrieves a workflow, with its inputs. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<WorkflowDetail> {
    const { data } = await this.http.request<WorkflowDetail>({ method: 'GET', path: `/workflows/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Partially updates a workflow — only the fields you send are changed. */
  async update(id: string, params: SaveWorkflowRequest, opts: RequestOpts = {}): Promise<Workflow> {
    const { data } = await this.http.request<Workflow>({
      method: 'PATCH',
      path: `/workflows/${encodeURIComponent(id)}`,
      body: params,
      ...opts,
    });
    return data;
  }

  /** Deletes a workflow. */
  async delete(id: string, opts: RequestOpts = {}): Promise<void> {
    await this.http.request<void>({ method: 'DELETE', path: `/workflows/${encodeURIComponent(id)}`, ...opts });
  }

  /** Lists workflows. */
  list(params: ListWorkflowsParams = {}, opts: RequestOpts = {}): PagePromise<Workflow> {
    return paginate<Workflow, ListWorkflowsParams>(this.http, '/workflows', params, opts);
  }

  /** Pauses a workflow. */
  async pause(id: string, opts: RequestOpts = {}): Promise<Workflow> {
    const { data } = await this.http.request<Workflow>({ method: 'POST', path: `/workflows/${encodeURIComponent(id)}/pause`, ...opts });
    return data;
  }

  /** Resumes a paused workflow. */
  async resume(id: string, opts: RequestOpts = {}): Promise<Workflow> {
    const { data } = await this.http.request<Workflow>({ method: 'POST', path: `/workflows/${encodeURIComponent(id)}/resume`, ...opts });
    return data;
  }
}
