import { APIResource } from '../core/resource.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import { poll, type PollOptions } from '../core/polling.js';
import type { IdempotentRequestOpts, RequestOpts } from '../core/request-options.js';
import type { CreateRenderRequest, Render } from '../generated/schemas.js';

export interface CreateRenderParams extends Omit<CreateRenderRequest, 'template_id'> {
  /** The template's number (e.g. `12`, shown in the editor's API tab) or its raw UUID. */
  template_id: string | number;
}

export interface ListRendersParams {
  limit?: number;
  starting_after?: string;
  external_id?: string;
  status?: 'processing' | 'completed' | 'failed';
  /** A template's prefixed id (`tpl_...`). */
  template_id?: string;
  created_after?: string;
}

const isTerminal = (render: Render): boolean => render.status === 'completed' || render.status === 'failed';

export class Renders extends APIResource {
  /**
   * Renders a template. Synchronous by default for stills/PDFs (waits up to
   * 30s and returns the finished render); a `gif`, or setting
   * `output.mode: "async"` / `output.webhook_url`, returns immediately with
   * `status: "processing"` — poll {@link retrieve} or use {@link createAndPoll}.
   */
  async create(params: CreateRenderParams, opts: IdempotentRequestOpts = {}): Promise<Render> {
    const { data } = await this.http.request<Render>({
      method: 'POST',
      path: '/renders',
      body: params,
      idempotencyKey: opts.idempotencyKey,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return data;
  }

  /**
   * Like {@link create}, but if the render comes back still `processing`
   * (either because it was asynchronous, or a sync request's 30s wait ran
   * out), keeps polling {@link retrieve} until it reaches `completed` or
   * `failed`.
   */
  async createAndPoll(params: CreateRenderParams, opts: IdempotentRequestOpts & PollOptions = {}): Promise<Render> {
    const render = await this.create(params, opts);
    if (isTerminal(render)) return render;
    return this.poll(render.id!, opts);
  }

  /** Retrieves a render. Records are kept for 90 days. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<Render> {
    const { data } = await this.http.request<Render>({ method: 'GET', path: `/renders/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Polls a render until it reaches `completed` or `failed`. */
  async poll(id: string, opts: PollOptions & RequestOpts = {}): Promise<Render> {
    return poll(() => this.retrieve(id, opts), isTerminal, opts);
  }

  /** Lists renders, newest first. */
  list(params: ListRendersParams = {}, opts: RequestOpts = {}): PagePromise<Render> {
    return paginate<Render, ListRendersParams>(this.http, '/renders', params, opts);
  }
}
