import type { Readable } from 'node:stream';
import { APIResource } from '../core/resource.js';
import { paginate, type PagePromise } from '../core/pagination.js';
import type { IdempotentRequestOpts, RequestOpts } from '../core/request-options.js';
import type { Asset } from '../generated/schemas.js';

export interface ListAssetsParams {
  limit?: number;
  starting_after?: string;
  external_id?: string;
}

export type UploadableFile = Buffer | Uint8Array | Blob | Readable | AsyncIterable<Uint8Array>;

export interface CreateAssetParams {
  file: UploadableFile;
  /** The upload's file name. Required unless `file` is already a `Blob`/`File` that carries one. */
  filename?: string;
  /** Defaults to `application/octet-stream` when it can't be inferred. */
  contentType?: string;
  /** A JSON object of string values. */
  metadata?: Record<string, string>;
  external_id?: string;
}

/** The upload limit the API itself enforces (`413 payload_too_large` beyond this). */
export const MAX_ASSET_UPLOAD_BYTES = 10 * 1024 * 1024;

async function toBlob(file: UploadableFile, contentType: string | undefined): Promise<Blob> {
  if (file instanceof Blob) return file;
  if (file instanceof Uint8Array) return new Blob([file], contentType ? { type: contentType } : {});

  // Streams are buffered: the API caps uploads at 10 MB (see
  // MAX_ASSET_UPLOAD_BYTES), so holding one upload in memory is bounded and
  // deliberate — there is no streaming multipart encoder in this SDK because
  // native fetch/FormData has no streaming Blob source to hand it.
  const chunks: Array<Uint8Array> = [];
  for await (const chunk of file as AsyncIterable<Uint8Array>) chunks.push(chunk);
  return new Blob(chunks, contentType ? { type: contentType } : {});
}

export class Assets extends APIResource {
  /** Uploads an image asset. 10 MB limit; `413 payload_too_large` beyond that. */
  async create(params: CreateAssetParams, opts: IdempotentRequestOpts = {}): Promise<Asset> {
    const blob = await toBlob(params.file, params.contentType);
    const form = new FormData();
    const fileName = (params.file as { name?: unknown }).name;
    const filename = params.filename ?? (typeof fileName === 'string' ? fileName : undefined);
    form.set('file', blob, filename);
    if (params.metadata) form.set('metadata', JSON.stringify(params.metadata));
    if (params.external_id) form.set('external_id', params.external_id);

    const { data } = await this.http.request<Asset>({
      method: 'POST',
      path: '/assets',
      body: form,
      idempotencyKey: opts.idempotencyKey,
      timeoutMs: opts.timeoutMs,
      maxRetries: opts.maxRetries,
      signal: opts.signal,
    });
    return data;
  }

  /** Retrieves an asset, with a freshly presigned url. */
  async retrieve(id: string, opts: RequestOpts = {}): Promise<Asset> {
    const { data } = await this.http.request<Asset>({ method: 'GET', path: `/assets/${encodeURIComponent(id)}`, ...opts });
    return data;
  }

  /** Deletes an asset. */
  async delete(id: string, opts: RequestOpts = {}): Promise<void> {
    await this.http.request<void>({ method: 'DELETE', path: `/assets/${encodeURIComponent(id)}`, ...opts });
  }

  /** Lists assets. */
  list(params: ListAssetsParams = {}, opts: RequestOpts = {}): PagePromise<Asset> {
    return paginate<Asset, ListAssetsParams>(this.http, '/assets', params, opts);
  }
}
