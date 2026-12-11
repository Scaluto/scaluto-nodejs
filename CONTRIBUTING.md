# Contributing

Thanks for considering a contribution to the Scaluto Node.js SDK.

## Setup

```bash
git clone https://github.com/Scaluto/scaluto-nodejs.git
cd scaluto-nodejs
npm install
```

The published package supports Node.js 18+, but running `npm test` locally requires Node.js **22 or later** — vitest 5.x itself won't start on older versions. CI reflects this split: lint/typecheck/unit tests run on Node 22/24, while a separate `compat` job builds, packs, and installs the real tarball on Node 18/20/22/24 to verify it still works for consumers on 18+.

## Project layout

```
openapi/openapi.json     Vendored copy of Scaluto's OpenAPI 3.1 spec — the source of truth.
src/generated/            Generated from openapi/openapi.json. Never hand-edit.
src/core/                 Transport, errors, pagination, polling — shared plumbing.
src/resources/            The ergonomic, hand-written public interface (client.renders, client.templates, …).
src/webhooks/             Webhook signature verification.
scripts/                  The type generator and the spec-sync checker.
test/                     Unit tests (mocked HTTP — no real API key needed).
examples/                 Runnable usage examples.
```

`src/generated/schemas.ts` and everything under `src/resources/`,
`src/core/`, `src/webhooks/` are a deliberate split: generated code never
carries hand-written logic, and hand-written code never duplicates a type the
spec already defines. If you need to add a field, fix the spec (upstream, in
the backend repo) and regenerate — don't hand-edit the generated file.

## Common tasks

```bash
npm run build          # Compile to dist/esm and dist/cjs
npm test               # Run the unit test suite (mocked HTTP, no credentials needed)
npm run test:coverage  # With coverage
npm run lint           # ESLint
npm run format         # Prettier, writing changes
npm run typecheck      # tsc --noEmit
```

## Updating the SDK when the API changes

The vendored spec at `openapi/openapi.json` is a copy of the backend's
`docs/openapi.json`. When the backend adds or changes an endpoint:

1. Copy the updated spec in:
   ```bash
   cp ../scaluto/docs/openapi.json openapi/openapi.json
   # or, to check first whether it's actually out of date:
   SCALUTO_BACKEND_OPENAPI_PATH=../scaluto/docs/openapi.json npm run spec:sync-check
   ```
2. Regenerate the types:
   ```bash
   npm run generate:types
   ```
3. Review the diff in `src/generated/schemas.ts`. A genuinely new field or
   endpoint needs matching hand-written support in `src/resources/` — the
   generator only produces types, never resource methods, so a brand-new
   endpoint needs a new method added by hand (following the pattern of the
   existing resource files).
4. Run `npm test` and `npm run typecheck`. A removed/renamed field will
   surface as a type error in whichever resource file used it.
5. Update `CHANGELOG.md` and bump the version per semver (see below).

Per the API's own compatibility promise, `/v1` only ever adds fields,
endpoints, and enum values — it never removes or renames anything. That
means a regenerate should, in practice, only ever be additive; if a diff
looks like a removal, double-check the spec before assuming it's correct.

## Versioning and releases

This package follows [Semantic Versioning](https://semver.org/):

- **Patch** (`0.1.x`): bug fixes, doc fixes, internal refactors.
- **Minor** (`0.x.0`): new resources, new optional parameters, new
  non-breaking fields — including routine spec regenerations.
- **Major** (`x.0.0`): anything that changes a public method's signature or
  removes something. Given the API's own `/v1` compatibility promise, this
  should be rare and SDK-side (e.g. dropping support for an old Node version).

Maintainers: releases are **not** automated from every merge. Tagging a
GitHub Release triggers `.github/workflows/release.yml`, which builds, tests,
and publishes to npm — nothing publishes without that explicit step.

## Pull requests

- Add or update tests for any behavior change.
- Run `npm run lint && npm run typecheck && npm test && npm run build` before
  opening a PR — CI runs the same checks.
- Keep hand-written code in `src/resources/`, `src/core/` and `src/webhooks/`;
  never commit edits to `src/generated/schemas.ts` directly — regenerate it
  instead, so it never drifts from `openapi/openapi.json`.
