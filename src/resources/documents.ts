import { APIResource } from '../core/resource.js';
import { poll, type PollOptions } from '../core/polling.js';
import type { IdempotentRequestOpts, RequestOpts } from '../core/request-options.js';
import type { CreateDocumentRequest, Document } from '../generated/schemas.js';

export interface CreateDocumentParams extends Omit<CreateDocumentRequest, 'template_id'> {
  template_id: string | number;
}

const isTerminal = (doc: Document): boolean => doc.status === 'succeeded' || doc.status === 'failed' || doc.status === 'partial';

export class Documents extends APIResource {
  /**
   * Renders a multi-page template as an async document job. Always
   * asynchronous — poll {@link retrieve} or use {@link createAndPoll}.
   */
  async create(params: CreateDocumentParams, opts: IdempotentRequestOpts = {}): Promise<Document> {
    const { data } = await this.http.request<Document>({
      method: 'POST',
      path: '/documents',
      body: params,
      idempotencyKey: opts.idempotencyKey,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return data;
  }

  /** Like {@link create}, but polls until the job reaches a terminal status. */
  async createAndPoll(params: CreateDocumentParams, opts: IdempotentRequestOpts & PollOptions = {}): Promise<Document> {
    const doc = await this.create(params, opts);
    if (isTerminal(doc)) return doc;
    return this.poll(doc.id!, opts);
  }

  /** Polls a document job. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<Document> {
    const { data } = await this.http.request<Document>({ method: 'GET', path: `/documents/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Polls a document job until it reaches `succeeded`, `partial` or `failed`. */
  async poll(id: string, opts: PollOptions & RequestOpts = {}): Promise<Document> {
    return poll(() => this.retrieve(id, opts), isTerminal, opts);
  }

  /**
   * Re-queues only the pages still in a failed state; pages that already
   * succeeded are left exactly as they are. `409` if there are none to retry.
   */
  async retry(id: string, opts: RequestOpts = {}): Promise<Document> {
    const { data } = await this.http.request<Document>({ method: 'POST', path: `/documents/${encodeURIComponent(id)}/retry`, ...opts });
    return data;
  }
}
