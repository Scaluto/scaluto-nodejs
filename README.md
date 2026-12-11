# Scaluto Node.js SDK

The official Node.js / TypeScript SDK for [Scaluto](https://scaluto.com): render images from templates, manage templates and assets, run workflows and bulk jobs, read usage and billing, and subscribe to webhooks — all from your own server.

[![CI](https://github.com/Scaluto/scaluto-nodejs/actions/workflows/ci.yml/badge.svg)](https://github.com/Scaluto/scaluto-nodejs/actions/workflows/ci.yml)
[![npm version](https://img.shields.io/npm/v/scaluto.svg)](https://www.npmjs.com/package/scaluto)

Full API reference: **[scaluto.com/docs](https://scaluto.com/docs)**

## Quick start

```bash
npm install scaluto
```

```ts
import Scaluto from 'scaluto';

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });

const render = await client.renders.create({
  template_id: 12, // the number shown in the editor's API tab, or the template's UUID
  modifications: {
    title: { text: 'Launch day', color: '#ffffff', font_size: 64 },
  },
});

console.log(render.url); // https://api.scaluto.com/v1/files/...
```

## Table of contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Authentication](#authentication)
- [Client initialization and configuration](#client-initialization-and-configuration)
- [Rendering images](#rendering-images)
- [Generating documents](#generating-documents)
- [Template management](#template-management)
- [Asset management](#asset-management)
- [Workflows](#workflows)
- [Bulk generation](#bulk-generation)
- [Pagination](#pagination)
- [Async operations and polling](#async-operations-and-polling)
- [Idempotency](#idempotency)
- [Error handling](#error-handling)
- [Webhook signature verification](#webhook-signature-verification)
- [Other resources](#other-resources)
- [TypeScript](#typescript)
- [Examples](#examples)
- [Contributing](#contributing)
- [License](#license)
- [Support](#support)

## Requirements

- Node.js **22 or later** (the SDK itself only needs the global `fetch`, `FormData`, `Headers` and `AbortController` that Node has provided since v18 — no HTTP client dependency is installed — but this is the oldest version this package is tested and published against).
- Works in both ESM (`import`) and CommonJS (`require`) projects.

## Installation

```bash
npm install scaluto
# or
pnpm add scaluto
# or
yarn add scaluto
```

The package ships both an ESM and a CommonJS build plus TypeScript declarations, so it works as-is with either `"type": "module"` or the CommonJS default — no config changes needed in your project.

**ES Modules:**

```js
import Scaluto from 'scaluto';

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });
```

**CommonJS:**

```js
const Scaluto = require('scaluto');

const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });
```

**TypeScript:** the same `import Scaluto from 'scaluto'` form works, with full type inference for constructor options, method parameters and response shapes (see [TypeScript](#typescript) below).

## Authentication

Create an API key under **API keys** in the Scaluto app. A key belongs to one workspace and, unless restricted, can call everything this SDK exposes for that workspace — keep it on your server, never in client-side code.

```ts
import Scaluto from 'scaluto';

// Pass it explicitly...
const client = new Scaluto({ apiKey: 'scl_live_...' });

// ...or let it fall back to process.env.SCALUTO_API_KEY
const client2 = new Scaluto();
```

The SDK never logs your API key and never includes it in an error message — it only ever appears in the `Authorization: Bearer ...` header.

## Client initialization and configuration

```ts
const client = new Scaluto({
  apiKey: process.env.SCALUTO_API_KEY,
  baseURL: 'https://api.scaluto.com/v1', // override if you self-host
  timeout: 60_000, // ms; a sync render can itself wait up to 30s server-side
  maxRetries: 2, // automatic retries — see "Error handling" below
  defaultHeaders: { 'X-My-App': 'checkout-service' },
});
```

| Option | Default | Description |
| --- | --- | --- |
| `apiKey` | `process.env.SCALUTO_API_KEY` | Your `scl_live_…`/`scl_test_…` key. |
| `baseURL` | `https://api.scaluto.com/v1` | Point this at `API_BASE_URL` if you self-host. |
| `timeout` | `60000` | Per-request timeout, in milliseconds. Override per-call too (see below). |
| `maxRetries` | `2` | Automatic retries for `GET`s and idempotent writes. See [Error handling](#error-handling). |
| `defaultHeaders` | — | Extra headers sent on every request. |
| `fetch` | global `fetch` | Override the HTTP implementation — mainly for tests. |

Every resource method also takes a trailing options object for per-call overrides:

```ts
await client.renders.retrieve('rnd_123', { timeoutMs: 5000, signal: myAbortController.signal });
```

## Rendering images

```ts
// Synchronous by default for stills/PDFs — waits up to 30s and returns the finished render.
const render = await client.renders.create({
  template_id: 12,
  modifications: {
    title: { text: 'Launch day', color: '#ffffff', font_size: 64, font_family: 'Inter' },
    logo: { image_url: 'https://example.com/logo.png', href: 'https://example.com' },
  },
  output: { format: 'png' },
  metadata: { order_id: '8841' },
  external_id: 'order-8841',
});

render.status; // "completed" | "processing" | "failed"
render.url; // null until completed; a stable link, valid for 30 days
render.ignored_modifications; // names/properties the template didn't recognize — check this if a render looks off

// Retrieve one later:
await client.renders.retrieve(render.id);

// List, with filters:
for await (const r of client.renders.list({ status: 'completed', created_after: '2026-01-01T00:00:00Z' })) {
  console.log(r.id, r.url);
}
```

A `gif`, or setting `output.mode: "async"` / `output.webhook_url`, makes a render asynchronous — see [Async operations and polling](#async-operations-and-polling).

## Generating documents

Documents render a multi-page template as PDF and/or per-page images — always asynchronously:

```ts
const document = await client.documents.createAndPoll(
  {
    template_id: 45,
    variables: {
      global: { brand: 'Acme Co.' },
      pages: { pg_cover: { title: 'Q4 Report' } },
    },
    output: { modes: ['pdf', 'images'] },
  },
  { intervalMs: 2000, timeoutMs: 120_000 },
);

document.status; // "succeeded" | "partial" | "failed"
document.outputs?.pdf_url;
document.pages; // per-page status, image_url, error

// Re-queue only the pages that failed:
if (document.status === 'partial') {
  await client.documents.retry(document.id!);
}
```

## Template management

```ts
const template = await client.templates.create({
  name: 'Promo banner',
  html_structure: '<div>...</div>',
});

const detail = await client.templates.retrieve(template.id); // includes elements + the full page list
await client.templates.update(template.id, { name: 'Promo banner v2' });
await client.templates.delete(template.id);

for await (const t of client.templates.list({ q: 'promo' })) { /* ... */ }

// Save pasted HTML as a template:
await client.templates.import({ name: 'Imported', html_structure: '<div>...</div>' });

// Turn a brief into an unsaved draft (costs credits), then save it:
const draft = await client.templates.generate({ description: 'A birthday banner for a bakery' });
await client.templates.create({ name: draft.name!, schema: draft.doc });

// Version history:
for await (const v of client.templates.versions.list(template.id)) { /* ... */ }
```

## Asset management

Uploads are capped at 10 MB by the API (`413 payload_too_large` beyond that), so this SDK buffers an upload in memory rather than streaming it — there's no practical reason to stream something this small, and native `fetch`/`FormData` has no streaming `Blob` source to hand it anyway.

```ts
import { readFileSync } from 'node:fs';

const asset = await client.assets.create({
  file: readFileSync('./logo.png'), // Buffer, Uint8Array, Blob, or a Readable/async-iterable stream
  filename: 'logo.png',
  contentType: 'image/png',
  metadata: { team: 'marketing' },
});

asset.url; // use with image_url: `asset://${asset.id}` in a render's modifications

await client.assets.retrieve(asset.id); // freshly presigned url
await client.assets.delete(asset.id);
for await (const a of client.assets.list()) { /* ... */ }
```

## Workflows

```ts
const workflow = await client.workflows.create({
  name: 'Daily leaderboard image',
  template_id: 'tpl_abc123',
  trigger: 'schedule',
  schedule: { cron: '0 9 * * *' },
  destination_webhook_url: 'https://example.com/hooks/leaderboard',
});

await client.workflows.retrieve(workflow.id!); // includes `inputs`
await client.workflows.update(workflow.id!, { enabled: false });
await client.workflows.pause(workflow.id!);
await client.workflows.resume(workflow.id!);
await client.workflows.delete(workflow.id!);

// Run it now and wait for that run to finish:
const run = await client.workflows.runs.triggerAndPoll(workflow.id!, { data: { player: 'ada' } });

for await (const r of client.workflows.runs.list(workflow.id!, { limit: 10 })) { /* ... */ }
```

Creating a workflow here is deliberately narrower than the app's own editor: one webhook destination, no spreadsheet source.

## Bulk generation

```ts
import { readFileSync } from 'node:fs';

const job = await client.bulkJobs.create({
  template_id: 'tpl_abc123',
  file_name: 'rows.csv',
  csv: readFileSync('./rows.csv', 'utf8'), // 1–500 data rows
});

await client.bulkJobs.retrieve(job.id!); // rendered_count / failed_count / status
await client.bulkJobs.update(job.id!, { status: 'stopped' });
await client.bulkJobs.complete(job.id!);
await client.bulkJobs.delete(job.id!);
for await (const j of client.bulkJobs.list()) { /* ... */ }
```

Per-row CSV/image/zip downloads aren't in the API yet — see [docs/api.md#not-in-the-api-yet](https://scaluto.com/docs) upstream for the current list of app-only features.

## Pagination

Every list endpoint shares the same cursor convention. Resource `.list()` methods return something that is **both** an awaitable first page and an async iterator over every page — use whichever fits:

```ts
// Await the first page, paginate manually:
const page = await client.templates.list({ limit: 25 });
page.data; // this page's items
page.hasMore;
const page2 = await page.getNextPage(); // null once hasMore is false

// Or iterate every item across every page, fetched lazily:
for await (const template of client.templates.list()) {
  console.log(template.id);
}

// Or collect everything (make sure the collection is actually bounded):
const all = await (await client.templates.list()).toArray();
```

A handful of endpoints (`connections.list`, `webhooks.list`, `fonts.list`) aren't paginated in the API — they return a plain array.

## Async operations and polling

Renders, documents, and workflow runs can all be asynchronous. Each has a `createAndPoll`/`triggerAndPoll` convenience, and a bare `poll` for a resource you already have the id of:

```ts
const render = await client.renders.createAndPoll(
  { template_id: 12, output: { format: 'gif' } },
  { intervalMs: 1000, timeoutMs: 60_000 }, // both optional — default 1s / 120s
);

// Already have an id? Poll it directly:
await client.renders.poll(render.id!, { intervalMs: 500 });
await client.documents.poll(documentId);
await client.workflows.runs.poll(workflowId, runId);
```

Polling stops the moment the resource reaches *any* terminal state — success or failure — and throws `APIConnectionTimeoutError` if `timeoutMs` elapses first. It never polls faster than `intervalMs`, so it won't turn a slow render into a request storm.

## Idempotency

Pass `idempotencyKey` on any of the creating `POST`s the API documents support — a retry with the same key and body within 24 hours replays the original response instead of doing the work again:

```ts
await client.renders.create({ template_id: 12 }, { idempotencyKey: 'order-8841-render' });
```

Supported on: `renders.create`, `templates.create`, `templates.import`, `templates.generate`, `assets.create`, `workflows.create`, `bulkJobs.create`, `documents.create`. The SDK never adds one on your behalf, and never retries any other write automatically — see [Error handling](#error-handling).

## Error handling

Every documented API error becomes a typed, `instanceof`-checkable error, carrying the original HTTP status, Scaluto's `code`, `message`, `param` and `request_id`:

```ts
import {
  InsufficientCreditsError,
  InvalidRequestError,
  NotFoundError,
  RateLimitError,
  ScalutoError,
  APIConnectionError,
  APIConnectionTimeoutError,
} from 'scaluto';

try {
  await client.renders.create({ template_id: 'does-not-exist' });
} catch (err) {
  if (err instanceof NotFoundError) {
    // ...
  } else if (err instanceof InvalidRequestError) {
    console.error(`Invalid "${err.param}": ${err.message}`);
  } else if (err instanceof InsufficientCreditsError) {
    // nothing was charged
  } else if (err instanceof RateLimitError) {
    console.error(`retry after ${err.retryAfter}s`);
  } else if (err instanceof ScalutoError) {
    // any other documented error — branch on err.code for anything specific
  } else if (err instanceof APIConnectionTimeoutError) {
    // the request itself timed out
  } else if (err instanceof APIConnectionError) {
    // a network failure — never reached the API at all
  }
}
```

| Class | HTTP | Scaluto `code` |
| --- | --- | --- |
| `InvalidRequestError` | 400 | `invalid_request` |
| `AuthenticationError` | 401 | `unauthorized` |
| `InsufficientCreditsError` | 402 | `insufficient_credits` |
| `PermissionError` | 403 | `forbidden` |
| `NotFoundError` | 404 | `not_found` |
| `ConflictError` | 409 | `conflict` |
| `PayloadTooLargeError` | 413 | `payload_too_large` |
| `RateLimitError` | 429 | `rate_limited` |
| `InternalServerError` | 500/502/503/504 | `internal_error`, `render_failed` |
| `APIConnectionError` | — | network failure, no HTTP response |
| `APIConnectionTimeoutError` | — | request exceeded its timeout |

An error `code` this SDK doesn't recognize (the API only ever *adds* codes within `/v1`) still throws a correctly-typed error for its HTTP status — the unrecognized `code` string is preserved on `err.code` either way.

**Automatic retries:** the client retries a failed request up to `maxRetries` times (default 2), but *only* when doing so is safe — a `GET`, or a write sent with `idempotencyKey`. It never silently retries a write that could duplicate it. Retries apply to network failures and `429`/`500`/`502`/`503`/`504` responses, backing off (honoring `Retry-After` when the server sends one).

## Webhook signature verification

Scaluto has **two independent** webhook signing schemes — verify each with its matching function:

- **Render webhooks** (`output.webhook_url` on a render/document) are signed with **the API key that created it**.
- **Webhook endpoint deliveries** (from `client.webhooks.create(...)`) are signed with that endpoint's own `whsec_...` secret.

```ts
import { verifyRenderWebhookSignature, verifyWebhookEndpointSignature, WebhookSignatureError } from 'scaluto';

// In your HTTP handler, using the EXACT raw request body (not JSON.parse'd and re-stringified):
try {
  verifyRenderWebhookSignature(rawBody, req.headers['x-scaluto-signature'], process.env.SCALUTO_API_KEY!);
} catch (err) {
  if (err instanceof WebhookSignatureError) return res.status(401).end();
  throw err;
}

// For a webhook endpoint, during a secret rotation's 24h grace window pass both secrets —
// a match against either is accepted:
verifyWebhookEndpointSignature(rawBody, header, [currentSecret, previousSecret]);
```

Both functions check the signature's timestamp against a 5-minute tolerance by default (replay protection), matching the API's own reference implementation — override with `{ toleranceSeconds }`. See [`examples/webhook-server.ts`](examples/webhook-server.ts) for a complete handler.

## Other resources

```ts
await client.account.me(); // who's calling, in which workspace — also the Zapier/n8n/Make connection test
await client.account.getPlan();
await client.account.getUsage({ from: '2026-11-01', to: '2026-11-30' });
for await (const entry of client.account.getCreditsLedger()) { /* ... */ }
for await (const member of client.account.listMembers()) { /* ... */ } // needs the sensitive members:manage scope
for await (const event of client.account.listAuditLog()) { /* ... */ } // needs the sensitive audit:read scope

for await (const project of client.projects.list()) { /* ... */ }
await client.projects.analytics(projectId, { days: 30 });
for await (const folder of client.folders.list({ project_id: projectId })) { /* ... */ }

const fonts = await client.fonts.list(); // for `font_family` in render modifications

for await (const conn of await client.connections.list()) { /* ... */ } // read/test only — creating one needs a browser
await client.connections.test(connectionId);

for await (const event of client.events.list({ type: ['render.completed'] })) { /* ... */ }

const endpoint = await client.webhooks.create({ url: 'https://example.com/hooks', events: ['render.*'] });
// endpoint.secret (whsec_...) is only ever returned here and from rotateSecret — store it now.
await client.webhooks.rotateSecret(endpoint.id!);
await client.webhooks.test(endpoint.id!);
for await (const delivery of client.webhooks.deliveries.list(endpoint.id!)) { /* ... */ }
await client.webhooks.deliveries.redeliver(endpoint.id!, deliveryId);
```

## TypeScript

Every request and response shape ships as a type, generated directly from the OpenAPI spec (`Render`, `Template`, `Workflow`, `CreateRenderRequest`, …) — import them alongside the client:

```ts
import type { Render, Template } from 'scaluto';

function logRender(render: Render) {
  console.log(render.id, render.status);
}
```

## Examples

Runnable, fully-typed examples live in [`examples/`](examples):

- [`render-image.ts`](examples/render-image.ts)
- [`generate-document.ts`](examples/generate-document.ts)
- [`list-templates.ts`](examples/list-templates.ts)
- [`bulk-generation.ts`](examples/bulk-generation.ts)
- [`workflows.ts`](examples/workflows.ts)
- [`error-handling.ts`](examples/error-handling.ts)
- [`webhook-server.ts`](examples/webhook-server.ts)

## Contributing

Bug reports and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for the dev setup, the generated-vs-handwritten code split, and how to regenerate types when the API changes.

## License

[MIT](LICENSE)

## Support

- API reference: [scaluto.com/docs](https://scaluto.com/docs)
- Issues and feature requests: [github.com/Scaluto/scaluto-nodejs/issues](https://github.com/Scaluto/scaluto-nodejs/issues)
- Account/billing support: support@scaluto.com
