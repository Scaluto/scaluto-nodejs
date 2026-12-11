// Verifies the packed npm artifact works for CommonJS consumers via `require`.
// No real network calls are made.
const assert = require('node:assert/strict');
const Scaluto = require('scaluto');
const { ScalutoError, Page } = require('scaluto');

assert.equal(typeof Scaluto, 'function', 'require("scaluto") should be the client constructor');

const client = new Scaluto({ apiKey: 'test-api-key' });
assert.equal(typeof client.renders.create, 'function', 'client.renders.create should exist');
assert.equal(typeof client.templates.list, 'function', 'client.templates.list should exist');
assert.equal(typeof Scaluto.ScalutoError, 'function', 'named exports should be attached to the constructor');
assert.equal(ScalutoError, Scaluto.ScalutoError, 'destructured named export should match');
assert.equal(typeof Page, 'function', 'Page export should exist');

console.log('OK: CommonJS compatibility verified');
