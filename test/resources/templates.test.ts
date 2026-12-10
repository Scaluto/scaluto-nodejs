import { describe, expect, it } from 'vitest';
import { createTestClient } from '../helpers/test-client.js';

describe('templates', () => {
  it('create() posts to /templates', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 201, body: { id: 'tpl_1', object: 'template', name: 'Promo' } });

    const template = await client.templates.create({ name: 'Promo', html_structure: '<div></div>' });

    expect(calls[0]!.method).toBe('POST');
    expect(template.name).toBe('Promo');
  });

  it('retrieve() returns elements and the full page list', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({
      status: 200,
      body: {
        id: 'tpl_1',
        object: 'template',
        name: 'Promo',
        elements: [{ name: 'title', type: 'text' }],
        elements_known: true,
        pages: [{ id: 'pg_1', position: 0, visible: true }],
      },
    });

    const template = await client.templates.retrieve('tpl_1');

    expect(template.elements).toHaveLength(1);
    expect(template.pages?.[0]!.id).toBe('pg_1');
  });

  it('update() sends a PATCH', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 200, body: { id: 'tpl_1', object: 'template', name: 'New name' } });

    await client.templates.update('tpl_1', { name: 'New name' });

    expect(calls[0]!.method).toBe('PATCH');
    expect(calls[0]!.body).toEqual({ name: 'New name' });
  });

  it('delete() sends a DELETE and resolves with no body', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 204 });

    await client.templates.delete('tpl_1');

    expect(calls[0]!.method).toBe('DELETE');
  });

  it('import() posts to /templates/import', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 201, body: { id: 'tpl_2', object: 'template', name: 'Imported' } });

    await client.templates.import({ name: 'Imported', html_structure: '<div></div>' });

    expect(calls[0]!.url).toMatch(/\/templates\/import$/);
  });

  it('generate() posts to /templates/generate and returns an unsaved draft with no id', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 200, body: { name: 'Draft', doc: {}, width: 1200, height: 630, credits_used: 1, credits_remaining: 99 } });

    const draft = await client.templates.generate({ description: 'A birthday banner' });

    expect(draft).not.toHaveProperty('id');
    expect(draft.credits_used).toBe(1);
  });

  it('versions.list() lists a template’s versions', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({
      status: 200,
      body: { object: 'list', data: [{ id: 'tpv_1', object: 'template_version', version: 1 }], has_more: false, next_cursor: null },
    });

    const page = await client.templates.versions.list('tpl_1');

    expect(calls[0]!.url).toMatch(/\/templates\/tpl_1\/versions$/);
    expect(page.data[0]!.version).toBe(1);
  });
});
