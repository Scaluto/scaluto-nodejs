import { APIResource } from '../core/resource.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import type { IdempotentRequestOpts, RequestOpts } from '../core/request-options.js';
import type {
  CreateTemplateRequest,
  GenerateTemplateRequest,
  ImportTemplateRequest,
  Template,
  TemplateDetail,
  TemplateDraft,
  TemplateVersion,
  UpdateTemplateRequest,
} from '../generated/schemas.js';

export interface ListTemplatesParams {
  limit?: number;
  starting_after?: string;
  /** Filter by name (substring match). */
  q?: string;
  external_id?: string;
}

class TemplateVersions extends APIResource {
  /** Lists a template's versions. */
  list(templateId: string, params: { limit?: number; starting_after?: string } = {}, opts: RequestOpts = {}): PagePromise<TemplateVersion> {
    return paginate(this.http, `/templates/${encodeURIComponent(templateId)}/versions`, params, opts);
  }
}

export class Templates extends APIResource {
  readonly versions: TemplateVersions;

  constructor(...args: ConstructorParameters<typeof APIResource>) {
    super(...args);
    this.versions = new TemplateVersions(...args);
  }

  /**
   * Creates a template. `pages`, when non-empty, replaces `html_structure`/
   * `schema` as the page source for a multi-page document.
   */
  async create(params: CreateTemplateRequest, opts: IdempotentRequestOpts = {}): Promise<Template> {
    const { data } = await this.http.request<Template>({
      method: 'POST',
      path: '/templates',
      body: params,
      idempotencyKey: opts.idempotencyKey,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return data;
  }

  /** Retrieves a template, with its elements (page 0 only) and its full page list. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<TemplateDetail> {
    const { data } = await this.http.request<TemplateDetail>({ method: 'GET', path: `/templates/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Updates a template. Unset fields are left unchanged. */
  async update(id: string, params: UpdateTemplateRequest, opts: RequestOpts = {}): Promise<Template> {
    const { data } = await this.http.request<Template>({
      method: 'PATCH',
      path: `/templates/${encodeURIComponent(id)}`,
      body: params,
      ...opts,
    });
    return data;
  }

  /** Deletes a template. */
  async delete(id: string, opts: RequestOpts = {}): Promise<void> {
    await this.http.request<void>({ method: 'DELETE', path: `/templates/${encodeURIComponent(id)}`, ...opts });
  }

  /** Lists templates. */
  list(params: ListTemplatesParams = {}, opts: RequestOpts = {}): PagePromise<Template> {
    return paginate<Template, ListTemplatesParams>(this.http, '/templates', params, opts);
  }

  /** Saves a pasted HTML document as a new template. */
  async import(params: ImportTemplateRequest, opts: IdempotentRequestOpts = {}): Promise<Template> {
    const { data } = await this.http.request<Template>({
      method: 'POST',
      path: '/templates/import',
      body: params,
      idempotencyKey: opts.idempotencyKey,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return data;
  }

  /**
   * Turns a written brief into an unsaved design document. Costs credits;
   * the result has no `id` — save it with {@link create} to keep it.
   */
  async generate(params: GenerateTemplateRequest, opts: IdempotentRequestOpts = {}): Promise<TemplateDraft> {
    const { data } = await this.http.request<TemplateDraft>({
      method: 'POST',
      path: '/templates/generate',
      body: params,
      idempotencyKey: opts.idempotencyKey,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return data;
  }
}
