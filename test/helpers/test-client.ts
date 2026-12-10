import { Scaluto, type ScalutoClientOptions } from '../../src/client.js';
import { createMockFetch } from './mock-fetch.js';

export function createTestClient(options: Partial<ScalutoClientOptions> = {}) {
  const mock = createMockFetch();
  const client = new Scaluto({
    apiKey: 'scl_test_123',
    maxRetries: 0,
    timeout: 5000,
    fetch: mock.fetchFn,
    ...options,
  });
  return { client, ...mock };
}
