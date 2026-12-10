# Changelog

All notable changes to this package will be documented in this file. The
format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] - Unreleased

Initial release.

### Added

- Full coverage of the `/v1` API surface documented in `openapi/openapi.json`:
  account, renders, documents, templates (+ versions, import, generate),
  assets, workflows (+ runs), bulk jobs, connections, projects, folders,
  fonts, events, and webhooks (+ deliveries).
- Cursor-based pagination with both manual (`getNextPage()`) and automatic
  (`for await`, `.toArray()`) iteration.
- `Idempotency-Key` support on every creating `POST` the API documents.
- `createAndPoll` / `poll` helpers for renders, documents, and workflow runs.
- Typed errors for every documented error code, plus connection and timeout
  errors for network failures.
- `verifyRenderWebhookSignature` and `verifyWebhookEndpointSignature` for
  verifying both of the API's webhook signing schemes.
- Dual ESM/CommonJS build with bundled TypeScript types.
