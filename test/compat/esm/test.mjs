// Verifies the packed npm artifact works for ES Module consumers via `import`.
// No real network calls are made.
import assert from 'node:assert/strict';
import Scaluto, { ScalutoError, Page } from 'scaluto';

assert.equal(typeof Scaluto, 'function', 'default import should be the client constructor');

const client = new Scaluto({ apiKey: 'test-api-key' });
assert.equal(typeof client.renders.create, 'function', 'client.renders.create should exist');
assert.equal(typeof client.templates.list, 'function', 'client.templates.list should exist');
assert.equal(typeof ScalutoError, 'function', 'named export ScalutoError should exist');
assert.equal(typeof Page, 'function', 'named export Page should exist');

console.log('OK: ES Modules compatibility verified');
