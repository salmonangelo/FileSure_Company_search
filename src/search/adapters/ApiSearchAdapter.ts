import { API_CONFIG } from "../../config/ranking";
import type {
  CompanyDisplay,
  CompanySearchAdapter,
  CorpusFile,
  FacetDefinitions,
  SearchQueryInput,
  SearchResponse,
} from "../../contracts/search";

/**
 * Configuration seam for swapping the local in-memory adapter to the live
 * FileSure Search HTTP API without changing any UI or hook code.
 */
export interface ApiSearchAdapterOptions {
  /** Override base URL (defaults to `API_CONFIG.baseUrl`). */
  baseUrl?: string;
  /** Request timeout in milliseconds (defaults to `API_CONFIG.timeoutMs`). */
  timeoutMs?: number;
  /**
   * Optional async bearer-token provider invoked before each request.
   * Attach as `Authorization: Bearer <token>` when wired to auth middleware.
   */
  getAuthToken?: () => string | null | Promise<string | null>;
  /**
   * Optional caller AbortSignal for cancelling stale typeahead requests.
   * Combine with timeout signal via `AbortSignal.any` when implemented.
   */
  signal?: AbortSignal;
  /** Optional fetch implementation override for SSR or testing. */
  fetchImpl?: typeof fetch;
}

/**
 * Typed error thrown by placeholder ApiSearchAdapter methods until the
 * backend service at `API_CONFIG.baseUrl` is wired into this client.
 */
export class ApiSearchNotImplementedError extends Error {
  readonly baseUrl: string;
  readonly endpoint: string;

  constructor(method: keyof CompanySearchAdapter, endpoint: string, baseUrl: string) {
    super(
      `ApiSearchAdapter.${method} is not yet implemented (target: ${baseUrl}${endpoint}). Use LocalSearchAdapter for client-side search.`
    );
    this.name = "ApiSearchNotImplementedError";
    this.baseUrl = baseUrl;
    this.endpoint = endpoint;
  }
}

/**
 * Placeholder remote CompanySearchAdapter targeting `API_CONFIG`
 * (`https://api.filesure.in/v1`).
 *
 * Swap into the application in one line inside `createSearchAdapter()`:
 * `return new ApiSearchAdapter(options);`
 *
 * Integration seams to implement when backend endpoints are deployed:
 * - Auth header via `options.getAuthToken()`
 * - Request cancellation via `options.signal` + `options.timeoutMs`
 * - Response schema validation matching `SearchResponse` / `FacetDefinitions`
 */
export class ApiSearchAdapter implements CompanySearchAdapter {
  private readonly baseUrl: string;
  protected readonly options: ApiSearchAdapterOptions;

  constructor(options: ApiSearchAdapterOptions = {}) {
    this.options = options;
    this.baseUrl = options.baseUrl ?? API_CONFIG.baseUrl;
  }

  /**
   * Expected remote call:
   * `POST ${baseUrl}${API_CONFIG.searchEndpoint}` with `SearchQueryInput` JSON body.
   */
  async search(_input: SearchQueryInput): Promise<SearchResponse> {
    throw new ApiSearchNotImplementedError(
      "search",
      API_CONFIG.searchEndpoint,
      this.baseUrl
    );
  }

  /**
   * Expected remote call:
   * `GET ${baseUrl}${API_CONFIG.facetsEndpoint}` returning `FacetDefinitions`.
   */
  async getFacets(): Promise<FacetDefinitions> {
    throw new ApiSearchNotImplementedError(
      "getFacets",
      API_CONFIG.facetsEndpoint,
      this.baseUrl
    );
  }

  /**
   * Expected remote call:
   * `GET ${baseUrl}${API_CONFIG.detailEndpoint}/${encodeURIComponent(cin)}`.
   */
  async getByCin(_cin: string): Promise<CompanyDisplay | null> {
    throw new ApiSearchNotImplementedError(
      "getByCin",
      API_CONFIG.detailEndpoint,
      this.baseUrl
    );
  }

  /**
   * Expected remote call:
   * `GET ${baseUrl}${API_CONFIG.facetsEndpoint}` (stats metadata header/body).
   */
  async getCorpusStats(): Promise<{
    recordCount: number;
    schemaVersion: CorpusFile["schemaVersion"];
    generatedAt: string;
  }> {
    throw new ApiSearchNotImplementedError(
      "getCorpusStats",
      API_CONFIG.facetsEndpoint,
      this.baseUrl
    );
  }
}
