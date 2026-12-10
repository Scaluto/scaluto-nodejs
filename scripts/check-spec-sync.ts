#!/usr/bin/env -S npx tsx
/**
 * Checks whether the vendored openapi/openapi.json is stale relative to the
 * Scaluto backend's own copy (internal/openapi/openapi_test.go enforces that
 * *that* copy matches the live routes — this script only checks that our
 * vendored copy matches the backend's, not that either matches production).
 *
 * Usage:
 *   SCALUTO_BACKEND_OPENAPI_PATH=../scaluto/docs/openapi.json npm run spec:sync-check
 *
 * With no path set, it just prints the vendored spec's version and a content
 * hash so a maintainer can compare by hand against the backend repo.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const VENDORED_PATH = join(__dirname, '..', 'openapi/openapi.json');

function hash(content: string): string {
  return createHash('sha256').update(content).digest('hex').slice(0, 12);
}

const vendored = readFileSync(VENDORED_PATH, 'utf8');
const vendoredSpec = JSON.parse(vendored);
const backendPath = process.env.SCALUTO_BACKEND_OPENAPI_PATH;

console.log(`Vendored spec: version ${vendoredSpec.info.version}, sha256:${hash(vendored)}`);

if (!backendPath) {
  console.log("Set SCALUTO_BACKEND_OPENAPI_PATH to the backend repo's docs/openapi.json to diff automatically. Skipping.");
  process.exit(0);
}

if (!existsSync(backendPath)) {
  console.error(`SCALUTO_BACKEND_OPENAPI_PATH does not exist: ${backendPath}`);
  process.exit(1);
}

const backend = readFileSync(backendPath, 'utf8');
if (hash(backend) === hash(vendored)) {
  console.log('In sync.');
  process.exit(0);
}

console.error(
  [
    'Out of sync with the backend OpenAPI spec.',
    '',
    `  vendored: sha256:${hash(vendored)}`,
    `  backend:  sha256:${hash(backend)}`,
    '',
    'Run:',
    `  cp "${backendPath}" openapi/openapi.json`,
    '  npm run generate:types',
    '  git diff --stat src/generated',
    '',
    'Then review the diff, update any handwritten resource code the new/changed',
    'fields affect, and bump the package version according to semver before releasing.',
  ].join('\n'),
);
process.exit(1);
