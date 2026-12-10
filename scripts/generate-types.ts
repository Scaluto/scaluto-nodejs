#!/usr/bin/env -S npx tsx
/**
 * Regenerates src/generated/schemas.ts from openapi/openapi.json.
 *
 * This is a small, purpose-built generator for Scaluto's OpenAPI 3.1 document —
 * not a general-purpose OpenAPI codegen tool. It understands exactly the subset
 * of JSON Schema the spec actually uses ($ref, allOf, enum, const, nullable via
 * `type: [T, "null"]`, arrays, objects, additionalProperties) and nothing more.
 * If the spec starts using oneOf/anyOf/discriminators, extend `schemaToType`
 * below rather than reaching for a dependency.
 *
 * Usage: npm run generate:types
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SPEC_PATH = join(ROOT, 'openapi/openapi.json');
const OUT_PATH = join(ROOT, 'src/generated/schemas.ts');

type JsonSchema = Record<string, any>;

const spec = JSON.parse(readFileSync(SPEC_PATH, 'utf8'));
const schemas: Record<string, JsonSchema> = spec.components.schemas;

function refName(ref: string): string {
  return ref.replace('#/components/schemas/', '');
}

// A couple of schema names collide with TS/JS globals or are purely internal
// plumbing (the `_ListOf_X` family). Rename them on the way out so consumers
// never have to think about the spec's own naming scheme.
const RENAMES: Record<string, string> = {
  Error: 'ErrorObject',
  // Collides with the handwritten pagination.ts `Page<T>` class, which every
  // list method actually returns — this one is a template's page, per the spec.
  Page: 'TemplatePage',
};

function tsIdentifier(name: string): string {
  if (RENAMES[name]) return RENAMES[name];
  return name.replace(/[^A-Za-z0-9_]/g, '_');
}

function isListOfRef(name: string): string | null {
  const m = name.match(/^_ListOf_(.+)$/);
  return m ? m[1]! : null;
}

function jsType(type: string): string {
  switch (type) {
    case 'string':
      return 'string';
    case 'integer':
    case 'number':
      return 'number';
    case 'boolean':
      return 'boolean';
    case 'object':
      return 'Record<string, unknown>';
    case 'null':
      return 'null';
    default:
      return 'unknown';
  }
}

/** Renders a JSON Schema fragment as a TypeScript type expression. */
function schemaToType(schema: JsonSchema, indent = ''): string {
  if (!schema) return 'unknown';

  if (schema.$ref) {
    const name = refName(schema.$ref);
    const listInner = isListOfRef(name);
    if (listInner) return `ListResponse<${tsIdentifier(listInner)}>`;
    return tsIdentifier(name);
  }

  if (schema.const !== undefined) {
    return typeof schema.const === 'string' ? JSON.stringify(schema.const) : String(schema.const);
  }

  if (schema.enum) {
    return schema.enum.map((v: unknown) => (typeof v === 'string' ? JSON.stringify(v) : String(v))).join(' | ');
  }

  if (schema.allOf) {
    const parts = schema.allOf.map((s: JsonSchema) => schemaToType(s, indent));
    return `(${parts.join(' & ')})`;
  }

  if (Array.isArray(schema.type)) {
    // e.g. ["string", "null"] -> "string | null"; ["object", "null"] with
    // sibling `properties` -> the real object shape | null (not a bare Record).
    const parts = schema.type.map((t: string) => schemaToType({ ...schema, type: t }, indent));
    const unique = [...new Set(parts)];
    return unique.length > 1 ? unique.join(' | ') : unique[0]!;
  }

  if (schema.type === 'array') {
    return arrayType(schema, indent);
  }

  // Properties/additionalProperties only imply "this is an object" when no
  // explicit `type` says otherwise — needed because the array-type branch
  // above clones the whole schema (properties included) onto each member of
  // a `type: ["object", "null"]` pair, and the "null" member must stay null.
  if (schema.type === 'object' || (!schema.type && (schema.properties || schema.additionalProperties))) {
    return objectType(schema, indent);
  }

  if (schema.type) {
    return jsType(schema.type);
  }

  return 'unknown';
}

function arrayType(schema: JsonSchema, indent: string): string {
  const itemType = schema.items ? schemaToType(schema.items, indent) : 'unknown';
  return `Array<${itemType}>`;
}

function objectType(schema: JsonSchema, indent: string): string {
  const nextIndent = indent + '  ';
  const lines: string[] = [];
  const required: string[] = schema.required ?? [];

  if (schema.properties) {
    for (const [key, propSchemaRaw] of Object.entries(schema.properties)) {
      const propSchema = propSchemaRaw as JsonSchema;
      const optional = required.includes(key) ? '' : '?';
      const propType = schemaToType(propSchema, nextIndent);
      const comment = propSchema.description ? `${nextIndent}/** ${propSchema.description.replace(/\s+/g, ' ')} */\n` : '';
      lines.push(`${comment}${nextIndent}${JSON.stringify(key)}${optional}: ${propType};`);
    }
  }

  let indexSignature = '';
  if (schema.additionalProperties === true) {
    indexSignature = `${nextIndent}[key: string]: unknown;`;
  } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
    const valueType = schemaToType(schema.additionalProperties, nextIndent);
    indexSignature = `${nextIndent}[key: string]: ${valueType};`;
  }

  const body = [...lines, indexSignature].filter(Boolean).join('\n');
  if (!body) return '{\n' + nextIndent + '[key: string]: unknown;\n' + indent + '}';
  return `{\n${body}\n${indent}}`;
}

/** The generic list envelope every /v1 list endpoint returns. */
const LIST_RESPONSE_GENERIC = `export interface ListResponse<T> {
  object: 'list';
  data: Array<T>;
  has_more: boolean;
  next_cursor: string | null;
}
`;

function main() {
  const out: string[] = [];
  out.push('// Generated by scripts/generate-types.ts from openapi/openapi.json.');
  out.push('// Do not hand-edit — run `npm run generate:types` to regenerate.');
  out.push('/* eslint-disable */');
  out.push('');
  out.push(LIST_RESPONSE_GENERIC);

  for (const [name, schemaRaw] of Object.entries(schemas)) {
    if (name === '_ListEnvelope') continue; // folded into ListResponse<T> above
    if (isListOfRef(name)) continue; // every reference to _ListOf_X inlines to ListResponse<X> instead

    const schema = schemaRaw as JsonSchema;
    const id = tsIdentifier(name);
    const description = schema.description ? `/** ${schema.description.replace(/\s+/g, ' ')} */\n` : '';

    if (schema.allOf) {
      // Prefer `interface X extends Y { ... }` when every allOf branch but the
      // last is a $ref and the last is an inline object — matches how this
      // spec actually composes schemas (e.g. TemplateDetail, WorkflowDetail).
      const refs = schema.allOf.filter((s: JsonSchema) => s.$ref);
      const extensions = schema.allOf.filter((s: JsonSchema) => !s.$ref);
      if (refs.length && extensions.length) {
        const parents = refs.map((s: JsonSchema) => tsIdentifier(refName(s.$ref))).join(', ');
        const bodyParts = extensions.map((s: JsonSchema) => schemaToType(s));
        out.push(`${description}export interface ${id} extends ${parents} ${bodyParts.join(' ')}`);
        out.push('');
        continue;
      }
    }

    if (schema.type === 'object' || schema.properties || schema.allOf) {
      const type = schemaToType(schema);
      if (type.startsWith('{')) {
        out.push(`${description}export interface ${id} ${type}`);
      } else {
        out.push(`${description}export type ${id} = ${type};`);
      }
      out.push('');
      continue;
    }

    out.push(`${description}export type ${id} = ${schemaToType(schema)};`);
    out.push('');
  }

  writeFileSync(OUT_PATH, out.join('\n'));
  console.log(`Wrote ${OUT_PATH} (${Object.keys(schemas).length} schemas processed)`);
}

main();
