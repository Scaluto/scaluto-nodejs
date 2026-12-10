import { HttpClient } from './core/http.js';
import { Account } from './resources/account.js';
import { Assets } from './resources/assets.js';
import { BulkJobs } from './resources/bulk-jobs.js';
import { Connections } from './resources/connections.js';
import { Documents } from './resources/documents.js';
import { Events } from './resources/events.js';
import { Files } from './resources/files.js';
import { Folders } from './resources/folders.js';
import { Fonts } from './resources/fonts.js';
import { Projects } from './resources/projects.js';
import { Renders } from './resources/renders.js';
import { Templates } from './resources/templates.js';
import { Webhooks } from './resources/webhooks.js';
import { Workflows } from './resources/workflows.js';

export interface ScalutoClientOptions {
  /**
   * Your `scl_live_…` or `scl_test_…` API key. Defaults to the
   * `SCALUTO_API_KEY` environment variable. Create keys under **API keys**
   * in the app; a key belongs to one workspace.
   */
  apiKey?: string;
  /** Defaults to `https://api.scaluto.com/v1`. Point this at `API_BASE_URL` if you self-host. */
  baseURL?: string;
  /** Request timeout in milliseconds. Default 60_000 (a sync render can itself wait up to 30s server-side). */
  timeout?: number;
  /**
   * How many times to automatically retry a request. Default 2. Only ever
   * applied to `GET`s, or to a write that was sent with an `Idempotency-Key`
   * — retrying any other write automatically would risk duplicating it.
   */
  maxRetries?: number;
  /** Extra headers sent on every request. */
  defaultHeaders?: Record<string, string>;
  /** Override the `fetch` implementation (mainly for testing). Defaults to the global `fetch`. */
  fetch?: typeof fetch;
}

const DEFAULT_BASE_URL = 'https://api.scaluto.com/v1';
const DEFAULT_TIMEOUT_MS = 60_000;
const DEFAULT_MAX_RETRIES = 2;

/**
 * The Scaluto API client. One instance per API key; safe to share and reuse
 * across requests (it holds no per-request state).
 *
 * ```ts
 * import Scaluto from 'scaluto';
 *
 * const client = new Scaluto({ apiKey: process.env.SCALUTO_API_KEY });
 * const render = await client.renders.create({ template_id: 12 });
 * ```
 */
export class Scaluto {
  readonly account: Account;
  readonly renders: Renders;
  readonly documents: Documents;
  readonly templates: Templates;
  readonly assets: Assets;
  readonly workflows: Workflows;
  readonly bulkJobs: BulkJobs;
  readonly connections: Connections;
  readonly projects: Projects;
  readonly folders: Folders;
  readonly fonts: Fonts;
  readonly events: Events;
  readonly webhooks: Webhooks;
  readonly files: Files;

  private readonly http: HttpClient;

  constructor(options: ScalutoClientOptions = {}) {
    const apiKey = options.apiKey ?? globalThis.process?.env?.SCALUTO_API_KEY;
    if (!apiKey) {
      throw new Error(
        'Missing API key. Pass { apiKey } to `new Scaluto(...)`, or set the SCALUTO_API_KEY environment variable. ' +
          'Create a key under API keys in the Scaluto app.',
      );
    }

    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (!fetchImpl) {
      throw new Error('No `fetch` implementation found. Pass one via `new Scaluto({ fetch })`, or run on Node 18+.');
    }

    this.http = new HttpClient({
      apiKey,
      baseURL: options.baseURL ?? DEFAULT_BASE_URL,
      timeoutMs: options.timeout ?? DEFAULT_TIMEOUT_MS,
      maxRetries: options.maxRetries ?? DEFAULT_MAX_RETRIES,
      defaultHeaders: options.defaultHeaders,
      fetch: fetchImpl.bind(globalThis),
    });

    this.account = new Account(this.http);
    this.renders = new Renders(this.http);
    this.documents = new Documents(this.http);
    this.templates = new Templates(this.http);
    this.assets = new Assets(this.http);
    this.workflows = new Workflows(this.http);
    this.bulkJobs = new BulkJobs(this.http);
    this.connections = new Connections(this.http);
    this.projects = new Projects(this.http);
    this.folders = new Folders(this.http);
    this.fonts = new Fonts(this.http);
    this.events = new Events(this.http);
    this.webhooks = new Webhooks(this.http);
    this.files = new Files(this.http);
  }
}

export default Scaluto;
