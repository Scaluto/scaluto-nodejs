import { APIResource } from '../core/resource.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import type { RequestOpts } from '../core/request-options.js';
import type { CreateWebhookRequest, UpdateWebhookRequest, WebhookDelivery, WebhookEndpoint } from '../generated/schemas.js';

export interface ListWebhookDeliveriesParams {
  limit?: number;
  starting_after?: string;
}

export interface TestWebhookResult {
  ok: boolean;
  status_code?: number;
  message?: string;
}

export interface DeleteWebhookResult {
  id: string;
  object: 'webhook_endpoint';
  deleted: true;
}

class WebhookDeliveries extends APIResource {
  /** A webhook endpoint's delivery log. Kept 14 days. */
  list(webhookId: string, params: ListWebhookDeliveriesParams = {}, opts: RequestOpts = {}): PagePromise<WebhookDelivery> {
    return paginate(this.http, `/webhooks/${encodeURIComponent(webhookId)}/deliveries`, params, opts);
  }

  /** Sends the same event again, as a new delivery. */
  async redeliver(webhookId: string, deliveryId: string, opts: RequestOpts = {}): Promise<WebhookDelivery> {
    const { data } = await this.http.request<WebhookDelivery>({
      method: 'POST',
      path: `/webhooks/${encodeURIComponent(webhookId)}/deliveries/${encodeURIComponent(deliveryId)}/redeliver`,
      ...opts,
    });
    return data;
  }
}

export class Webhooks extends APIResource {
  readonly deliveries: WebhookDeliveries;

  constructor(...args: ConstructorParameters<typeof APIResource>) {
    super(...args);
    this.deliveries = new WebhookDeliveries(...args);
  }

  /**
   * Subscribes a webhook endpoint. Uniqueness key is `(workspace, url)`: a
   * retry with the same `url` returns the existing endpoint with `200`, its
   * `events` untouched, rather than creating a duplicate — so this is safe
   * to call again without an idempotency key (the API doesn't document one
   * for this endpoint).
   *
   * `secret` (`whsec_...`) is present on the response only when this call
   * actually created the endpoint — store it immediately; it is not shown
   * again until you {@link rotateSecret}.
   */
  async create(params: CreateWebhookRequest, opts: RequestOpts = {}): Promise<WebhookEndpoint> {
    const { data } = await this.http.request<WebhookEndpoint>({ method: 'POST', path: '/webhooks', body: params, ...opts });
    return data;
  }

  /** Lists webhook endpoints. */
  async list(opts: RequestOpts = {}): Promise<Array<WebhookEndpoint>> {
    const { data } = await this.http.request<{ data: Array<WebhookEndpoint> }>({ method: 'GET', path: '/webhooks', ...opts });
    return data.data;
  }

  /** Changes a webhook endpoint's url, events, status or description. */
  async update(id: string, params: UpdateWebhookRequest, opts: RequestOpts = {}): Promise<WebhookEndpoint> {
    const { data } = await this.http.request<WebhookEndpoint>({
      method: 'PATCH',
      path: `/webhooks/${encodeURIComponent(id)}`,
      body: params,
      ...opts,
    });
    return data;
  }

  /** Unsubscribes a webhook endpoint. Idempotent: deleting an already-gone id still answers `200`. */
  async delete(id: string, opts: RequestOpts = {}): Promise<DeleteWebhookResult> {
    const { data } = await this.http.request<DeleteWebhookResult>({
      method: 'DELETE',
      path: `/webhooks/${encodeURIComponent(id)}`,
      ...opts,
    });
    return data;
  }

  /** Issues a new signing secret; the old one keeps signing for 24 hours. Returns the new secret once. */
  async rotateSecret(id: string, opts: RequestOpts = {}): Promise<WebhookEndpoint> {
    const { data } = await this.http.request<WebhookEndpoint>({
      method: 'POST',
      path: `/webhooks/${encodeURIComponent(id)}/rotate-secret`,
      ...opts,
    });
    return data;
  }

  /** Sends a sample `ping` event now, outside the queue. Check `ok`, not just the HTTP status. */
  async test(id: string, opts: RequestOpts = {}): Promise<TestWebhookResult> {
    const { data } = await this.http.request<TestWebhookResult>({
      method: 'POST',
      path: `/webhooks/${encodeURIComponent(id)}/test`,
      ...opts,
    });
    return data;
  }
}
