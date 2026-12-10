import { describe, expect, it } from 'vitest';
import { createTestClient } from '../helpers/test-client.js';

describe('pagination', () => {
  it('awaiting a list call returns the first page directly', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({
      status: 200,
      body: { object: 'list', data: [{ id: 'tpl_1' }, { id: 'tpl_2' }], has_more: false, next_cursor: null },
    });

    const page = await client.templates.list();

    expect(page.data).toHaveLength(2);
    expect(page.hasMore).toBe(false);
    expect(page.nextCursor).toBeNull();
  });

  it('getNextPage() fetches the next page using next_cursor as starting_after', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 200, body: { object: 'list', data: [{ id: 'tpl_1' }], has_more: true, next_cursor: 'cursor_abc' } });
    mockResponseOnce({ status: 200, body: { object: 'list', data: [{ id: 'tpl_2' }], has_more: false, next_cursor: null } });

    const page1 = await client.templates.list({ limit: 1 });
    const page2 = await page1.getNextPage();

    expect(page2).not.toBeNull();
    expect(page2!.data).toEqual([{ id: 'tpl_2' }]);
    const secondCallUrl = new URL(calls[1]!.url);
    expect(secondCallUrl.searchParams.get('starting_after')).toBe('cursor_abc');
    expect(secondCallUrl.searchParams.get('limit')).toBe('1');
  });

  it('getNextPage() returns null once has_more is false', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 200, body: { object: 'list', data: [{ id: 'tpl_1' }], has_more: false, next_cursor: null } });

    const page = await client.templates.list();
    expect(await page.getNextPage()).toBeNull();
  });

  it('for-await iterates every item across every page without awaiting the call first', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({
      status: 200,
      body: { object: 'list', data: [{ id: 'tpl_1' }, { id: 'tpl_2' }], has_more: true, next_cursor: 'c1' },
    });
    mockResponseOnce({ status: 200, body: { object: 'list', data: [{ id: 'tpl_3' }], has_more: false, next_cursor: null } });

    const ids: Array<string> = [];
    for await (const template of client.templates.list()) {
      ids.push(template.id!);
    }

    expect(ids).toEqual(['tpl_1', 'tpl_2', 'tpl_3']);
  });

  it('toArray() collects every item across every page', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 200, body: { object: 'list', data: [{ id: 'tpl_1' }], has_more: true, next_cursor: 'c1' } });
    mockResponseOnce({ status: 200, body: { object: 'list', data: [{ id: 'tpl_2' }], has_more: false, next_cursor: null } });

    const page = await client.templates.list();
    const all = await page.toArray();

    expect(all.map((t) => t.id)).toEqual(['tpl_1', 'tpl_2']);
  });
});
