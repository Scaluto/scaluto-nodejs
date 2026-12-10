import { describe, expect, it, vi } from 'vitest';
import { Scaluto } from '../../src/client.js';
import { createTestClient } from '../helpers/test-client.js';

describe('Scaluto client initialization', () => {
  it('throws a clear error when no API key is given or set in the environment', () => {
    const previous = process.env.SCALUTO_API_KEY;
    delete process.env.SCALUTO_API_KEY;
    try {
      expect(() => new Scaluto({ fetch: vi.fn() as unknown as typeof fetch })).toThrow(/Missing API key/);
    } finally {
      if (previous !== undefined) process.env.SCALUTO_API_KEY = previous;
    }
  });

  it('falls back to the SCALUTO_API_KEY environment variable', () => {
    const previous = process.env.SCALUTO_API_KEY;
    process.env.SCALUTO_API_KEY = 'scl_test_from_env';
    try {
      expect(() => new Scaluto({ fetch: vi.fn() as unknown as typeof fetch })).not.toThrow();
    } finally {
      if (previous === undefined) delete process.env.SCALUTO_API_KEY;
      else process.env.SCALUTO_API_KEY = previous;
    }
  });

  it('exposes every documented resource namespace', () => {
    const { client } = createTestClient();
    for (const key of [
      'account',
      'renders',
      'documents',
      'templates',
      'assets',
      'workflows',
      'bulkJobs',
      'connections',
      'projects',
      'folders',
      'fonts',
      'events',
      'webhooks',
      'files',
    ]) {
      expect(client).toHaveProperty(key);
    }
  });
});

describe('request construction', () => {
  it('attaches a Bearer Authorization header built from the API key', async () => {
    const { client, mockResponseOnce, calls } = createTestClient({ apiKey: 'scl_test_super_secret' });
    mockResponseOnce({ status: 200, body: { object: 'account', plan: 'pro', credits_remaining: 10 } });

    await client.account.me();

    expect(calls[0]!.headers.get('authorization')).toBe('Bearer scl_test_super_secret');
  });

  it('never puts the API key anywhere except the Authorization header', async () => {
    const { client, mockResponseOnce, calls } = createTestClient({ apiKey: 'scl_test_super_secret' });
    mockResponseOnce({ status: 200, body: { object: 'account' } });

    await client.account.me();

    const call = calls[0]!;
    expect(call.url).not.toContain('scl_test_super_secret');
    expect(JSON.stringify(call.body ?? '')).not.toContain('scl_test_super_secret');
  });

  it('sends JSON content-type and body for a write', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 201, body: { id: 'rnd_1', object: 'render', status: 'completed' } });

    await client.renders.create({ template_id: 12, modifications: { title: { text: 'hi' } } });

    expect(calls[0]!.headers.get('content-type')).toBe('application/json');
    expect(calls[0]!.body).toEqual({ template_id: 12, modifications: { title: { text: 'hi' } } });
  });

  it('serializes array query parameters by repeating the key (events `type` filter)', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 200, body: { object: 'list', data: [], has_more: false, next_cursor: null } });

    await client.events.list({ type: ['render.completed', 'render.failed'] });

    const url = new URL(calls[0]!.url);
    expect(url.searchParams.getAll('type')).toEqual(['render.completed', 'render.failed']);
  });

  it('omits undefined/null query parameters', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 200, body: { object: 'list', data: [], has_more: false, next_cursor: null } });

    await client.templates.list({ q: undefined, external_id: undefined });

    expect(new URL(calls[0]!.url).search).toBe('');
  });
});
