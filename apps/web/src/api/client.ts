import type { ApiError as ApiErrorBody, ErrorCode } from "@roster/shared";
import axios, { type AxiosRequestConfig, isAxiosError } from "axios";

/** Not an API code: the request never got an answer (offline, DNS, CORS). */
export const NETWORK_ERROR = "NETWORK" as const;

/**
 * Every failed request becomes one of these. Callers branch on `code`, never on
 * `message`, so wording can change without breaking behaviour.
 */
export class RequestError extends Error {
  readonly status: number;
  readonly code: ErrorCode | typeof NETWORK_ERROR;
  readonly fieldErrors: Record<string, string>;
  readonly requestId: string | undefined;
  /** The whole error body, for extras such as the 412's `current` and `changes`. */
  readonly body: Record<string, unknown>;

  constructor(
    status: number,
    body: Partial<ApiErrorBody> & Record<string, unknown>,
  ) {
    super(body.message ?? "Request failed");
    this.name = "RequestError";
    this.status = status;
    this.code = body.code ?? NETWORK_ERROR;
    this.fieldErrors = body.fieldErrors ?? {};
    this.requestId = body.requestId;
    this.body = body;
  }
}

/**
 * True when the API never answered: offline, a timeout, or a proxy's own error
 * page. A write may still have been saved. The API's errors carry a code, and
 * it rolls the write back before it sends one.
 */
export function isUnconfirmed(error: unknown): boolean {
  return !(error instanceof RequestError) || error.code === NETWORK_ERROR;
}

/**
 * The only HTTP client in the app.
 *
 * - `baseURL` is VITE_API_URL, because the API is another origin.
 * - `withCredentials` sends the session cookie on that cross-origin call.
 * - `indexes: null` writes an array as `?tag=VIP&tag=Lead`, the form the API
 *   reads. Axios's default, `tag[]=VIP`, would arrive as a key named "tag[]".
 */
export const http = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL}/api`,
  withCredentials: true,
  timeout: 15_000,
  headers: { Accept: "application/json" },
  paramsSerializer: { indexes: null },
});

// One place turns every failure into our own error type, so no caller ever
// sees an AxiosError or has to know which client we use.
http.interceptors.response.use(undefined, (error: unknown) => {
  if (isAxiosError(error) && error.response) {
    const body = error.response.data;
    throw new RequestError(
      error.response.status,
      body && typeof body === "object" ? (body as Record<string, unknown>) : {},
    );
  }
  // No response at all: offline, DNS, CORS or the timeout.
  throw new RequestError(0, { message: "Network error" });
});

/** Shorthands for the common case where only the body matters. */
export const api = {
  get: async <T>(path: string, config?: AxiosRequestConfig) =>
    (await http.get<T>(path, config)).data,
  post: async <T>(path: string, body?: unknown) =>
    (await http.post<T>(path, body)).data,
  patch: async <T>(path: string, body: unknown, config?: AxiosRequestConfig) =>
    (await http.patch<T>(path, body, config)).data,
  delete: async (path: string) => {
    await http.delete(path);
  },
};
