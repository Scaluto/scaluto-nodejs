import type { HttpClient } from './http.js';

/** Base class every resource namespace (`client.renders`, `client.templates`, …) extends. */
export abstract class APIResource {
  protected readonly http: HttpClient;

  constructor(http: HttpClient) {
    this.http = http;
  }
}
