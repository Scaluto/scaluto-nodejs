import { APIResource } from '../core/resource.js';
import type { RequestOpts } from '../core/request-options.js';

export interface RenderFile {
  /** The raw image bytes. */
  data: ArrayBuffer;
  /** e.g. `image/png`. */
  contentType: string | null;
}

export class Files extends APIResource {
  /**
   * Fetches the bytes behind a render's signed `url`
   * (`GET /v1/files/{id}/{signature}`). This endpoint needs no API key — it's
   * the public link a render's `url` field already points at. Most
   * integrations never call this directly and just use `render.url` as-is
   * (in an `<img>` tag, stored, emailed); reach for this method only when you
   * need the bytes themselves, e.g. to re-upload them elsewhere.
   */
  async retrieve(id: string, signature: string, opts: RequestOpts = {}): Promise<RenderFile> {
    const { data, response } = await this.http.requestBinary({
      method: 'GET',
      path: `/files/${encodeURIComponent(id)}/${encodeURIComponent(signature)}`,
      ...opts,
    });
    return { data, contentType: response.headers.get('content-type') };
  }
}
