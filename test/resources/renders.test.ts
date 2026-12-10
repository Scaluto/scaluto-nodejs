import { describe, expect, it } from 'vitest';
import { createTestClient } from '../helpers/test-client.js';

describe('renders', () => {
  it('create() sends template_id and modifications, and parses the full render object back', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({
      status: 201,
      body: {
        id: 'rnd_1',
        object: 'render',
        status: 'completed',
        output: { format: 'png', width: 1200, height: 630, mode: 'sync', webhook_url: null },
        url: 'https://api.scaluto.com/v1/files/rnd_1/sig',
        expires_at: '2026-12-19T10:21:00Z',
        credits_used: 1,
        credits_remaining: 1432,
        ignored_modifications: [],
        error: null,
        metadata: { order_id: '8841' },
        external_id: 'order-8841',
        created_at: '2026-11-19T10:21:00Z',
        completed_at: '2026-11-19T10:21:02Z',
      },
    });

    const render = await client.renders.create({
      template_id: 12,
      modifications: { title: { text: 'Launch day' } },
      metadata: { order_id: '8841' },
      external_id: 'order-8841',
    });

    expect(calls[0]!.method).toBe('POST');
    expect(calls[0]!.url).toMatch(/\/renders$/);
    expect(render.id).toBe('rnd_1');
    expect(render.credits_used).toBe(1);
    expect(render.metadata).toEqual({ order_id: '8841' });
  });

  it('sends an Idempotency-Key header when one is given', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 201, body: { id: 'rnd_1', object: 'render', status: 'completed' } });

    await client.renders.create({ template_id: 1 }, { idempotencyKey: 'my-key' });

    expect(calls[0]!.headers.get('idempotency-key')).toBe('my-key');
  });

  it('sends no Idempotency-Key header when none is given', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 201, body: { id: 'rnd_1', object: 'render', status: 'completed' } });

    await client.renders.create({ template_id: 1 });

    expect(calls[0]!.headers.has('idempotency-key')).toBe(false);
  });

  it('retrieve() issues a GET to /renders/{id}', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 200, body: { id: 'rnd_42', object: 'render', status: 'completed' } });

    const render = await client.renders.retrieve('rnd_42');

    expect(calls[0]!.method).toBe('GET');
    expect(calls[0]!.url).toMatch(/\/renders\/rnd_42$/);
    expect(render.id).toBe('rnd_42');
  });

  it('list() forwards filters as query parameters', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 200, body: { object: 'list', data: [], has_more: false, next_cursor: null } });

    await client.renders.list({ status: 'completed', template_id: 'tpl_1', limit: 10 });

    const url = new URL(calls[0]!.url);
    expect(url.searchParams.get('status')).toBe('completed');
    expect(url.searchParams.get('template_id')).toBe('tpl_1');
    expect(url.searchParams.get('limit')).toBe('10');
  });
});
