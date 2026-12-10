export { Scaluto, Scaluto as default } from './client.js';
export type { ScalutoClientOptions } from './client.js';

export {
  ScalutoError,
  AuthenticationError,
  PermissionError,
  InvalidRequestError,
  NotFoundError,
  ConflictError,
  InsufficientCreditsError,
  PayloadTooLargeError,
  RateLimitError,
  InternalServerError,
  APIConnectionError,
  APIConnectionTimeoutError,
} from './core/errors.js';

export { Page, PagePromise } from './core/pagination.js';
export type { CursorParams } from './core/pagination.js';
export type { RequestOpts, IdempotentRequestOpts } from './core/request-options.js';
export type { PollOptions } from './core/polling.js';

export { verifyRenderWebhookSignature, verifyWebhookEndpointSignature, WebhookSignatureError } from './webhooks/signature.js';
export type { VerifySignatureOptions } from './webhooks/signature.js';

export { MAX_ASSET_UPLOAD_BYTES } from './resources/assets.js';
export type { UploadableFile, CreateAssetParams, ListAssetsParams } from './resources/assets.js';
export type { CreateRenderParams, ListRendersParams } from './resources/renders.js';
export type { CreateDocumentParams } from './resources/documents.js';
export type { ListTemplatesParams } from './resources/templates.js';
export type { ListWorkflowsParams, ListWorkflowRunsParams, TriggerWorkflowParams } from './resources/workflows.js';
export type { ListBulkJobsParams, UpdateBulkJobParams } from './resources/bulk-jobs.js';
export type { ListProjectsParams, ProjectAnalyticsParams } from './resources/projects.js';
export type { ListFoldersParams } from './resources/folders.js';
export type { ListEventsParams } from './resources/events.js';
export type { ListWebhookDeliveriesParams, TestWebhookResult, DeleteWebhookResult } from './resources/webhooks.js';
export type { ConnectionTestResult } from './resources/connections.js';
export type { GetUsageParams, ListParams as ListAccountParams } from './resources/account.js';
export type { RenderFile } from './resources/files.js';

// Every generated schema type (Render, Template, Workflow, …) — the shapes
// the API actually returns and accepts, straight from openapi/openapi.json.
export * from './generated/schemas.js';
