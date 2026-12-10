import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createTestClient } from '../helpers/test-client.js';

describe('assets', () => {
  it('create() uploads a Buffer as multipart/form-data with the right filename and metadata', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({
      status: 201,
      body: { id: 'ast_1', object: 'asset', name: 'logo.png', url: 'https://x/logo.png', content_type: 'image/png', size_bytes: 3 },
    });

    const asset = await client.assets.create({
      file: Buffer.from([1, 2, 3]),
      filename: 'logo.png',
      contentType: 'image/png',
      metadata: { team: 'marketing' },
      external_id: 'logo-ext-1',
    });

    expect(asset.id).toBe('ast_1');
    const body = calls[0]!.body;
    expect(body).toBeInstanceOf(FormData);
    const form = body as FormData;
    expect(form.get('metadata')).toBe(JSON.stringify({ team: 'marketing' }));
    expect(form.get('external_id')).toBe('logo-ext-1');
    const file = form.get('file') as File;
    expect(file.name).toBe('logo.png');
    expect(file.type).toBe('image/png');
  });

  it('create() does not set a JSON content-type header for multipart uploads', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 201, body: { id: 'ast_1', object: 'asset' } });

    await client.assets.create({ file: Buffer.from([1]), filename: 'a.png' });

    expect(calls[0]!.headers.get('content-type')).not.toBe('application/json');
  });

  it('create() buffers a Node Readable stream before upload', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 201, body: { id: 'ast_2', object: 'asset' } });

    const stream = Readable.from([Buffer.from([1, 2]), Buffer.from([3, 4])]);
    const asset = await client.assets.create({ file: stream, filename: 'from-stream.png' });

    expect(asset.id).toBe('ast_2');
  });

  it('retrieve() returns a freshly presigned url', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 200, body: { id: 'ast_1', object: 'asset', url: 'https://fresh/url' } });

    const asset = await client.assets.retrieve('ast_1');

    expect(asset.url).toBe('https://fresh/url');
  });

  it('delete() sends DELETE to /assets/{id}', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 204 });

    await client.assets.delete('ast_1');

    expect(calls[0]!.method).toBe('DELETE');
    expect(calls[0]!.url).toMatch(/\/assets\/ast_1$/);
  });
});
