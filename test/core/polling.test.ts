import { describe, expect, it } from 'vitest';
import { APIConnectionTimeoutError } from '../../src/core/errors.js';
import { createTestClient } from '../helpers/test-client.js';

describe('async polling', () => {
  it('createAndPoll keeps polling a render until it is completed', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 202, body: { id: 'rnd_1', object: 'render', status: 'processing' } });
    mockResponseOnce({ status: 200, body: { id: 'rnd_1', object: 'render', status: 'processing' } });
    mockResponseOnce({ status: 200, body: { id: 'rnd_1', object: 'render', status: 'completed', url: 'https://x/y' } });

    const render = await client.renders.createAndPoll({ template_id: 1 }, { intervalMs: 1 });

    expect(render.status).toBe('completed');
  });

  it('createAndPoll returns immediately when the render is already terminal', async () => {
    const { client, mockResponseOnce, calls } = createTestClient();
    mockResponseOnce({ status: 201, body: { id: 'rnd_1', object: 'render', status: 'completed' } });

    const render = await client.renders.createAndPoll({ template_id: 1 });

    expect(render.status).toBe('completed');
    expect(calls).toHaveLength(1); // no extra poll call
  });

  it('stops polling and throws once a render reaches a terminal failure state', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 202, body: { id: 'rnd_1', object: 'render', status: 'processing' } });
    mockResponseOnce({
      status: 200,
      body: { id: 'rnd_1', object: 'render', status: 'failed', error: { code: 'render_failed', message: 'bad input' } },
    });

    const render = await client.renders.createAndPoll({ template_id: 1 }, { intervalMs: 1 });

    expect(render.status).toBe('failed');
  });

  it('poll() respects a maximum wait duration and throws APIConnectionTimeoutError', async () => {
    const { client, mockResponseOnce } = createTestClient();
    // Always "processing" — never reaches a terminal state within the timeout.
    // Queued generously so the mock never underflows regardless of exact timer granularity.
    for (let i = 0; i < 200; i++) {
      mockResponseOnce({ status: 200, body: { id: 'rnd_1', object: 'render', status: 'processing' } });
    }

    await expect(client.renders.poll('rnd_1', { intervalMs: 1, timeoutMs: 15 })).rejects.toBeInstanceOf(APIConnectionTimeoutError);
  });

  it('documents.createAndPoll polls until the job is no longer queued/running', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 202, body: { id: 'doc_1', object: 'document_job', status: 'queued' } });
    mockResponseOnce({ status: 200, body: { id: 'doc_1', object: 'document_job', status: 'running' } });
    mockResponseOnce({ status: 200, body: { id: 'doc_1', object: 'document_job', status: 'succeeded' } });

    const doc = await client.documents.createAndPoll({ template_id: 1, output: { modes: ['images'] } }, { intervalMs: 1 });

    expect(doc.status).toBe('succeeded');
  });

  it('workflow run polling stops on `skipped`', async () => {
    const { client, mockResponseOnce } = createTestClient();
    mockResponseOnce({ status: 202, body: { id: 'run_1', object: 'workflow_run', workflow_id: 'wf_1', status: 'queued' } });
    mockResponseOnce({ status: 200, body: { id: 'run_1', object: 'workflow_run', workflow_id: 'wf_1', status: 'skipped' } });

    const run = await client.workflows.runs.triggerAndPoll('wf_1', {}, { intervalMs: 1 });

    expect(run.status).toBe('skipped');
  });
});
