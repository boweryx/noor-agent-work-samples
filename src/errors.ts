/**
 * Typed errors for the Hacker News client.
 *
 * Every failure mode is a distinct class so callers can branch on
 * `instanceof` instead of parsing message strings.
 */

/** Base class for every error this client throws. */
export class HackerNewsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** The server answered with a non-2xx status. */
export class HttpError extends HackerNewsError {
  readonly status: number;
  readonly url: string;
  readonly bodySnippet: string;

  constructor(status: number, url: string, bodySnippet: string) {
    super(`HTTP ${status} from ${url}: ${bodySnippet}`);
    this.status = status;
    this.url = url;
    this.bodySnippet = bodySnippet;
  }
}

/** The request never produced an HTTP response (DNS, TLS, reset, ...). */
export class NetworkError extends HackerNewsError {
  readonly url: string;
  readonly cause: unknown;

  constructor(url: string, cause: unknown) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    super(`Network failure requesting ${url}: ${detail}`);
    this.url = url;
    this.cause = cause;
  }
}

/** The request exceeded the configured timeout and was aborted. */
export class TimeoutError extends HackerNewsError {
  readonly url: string;
  readonly timeoutMs: number;

  constructor(url: string, timeoutMs: number) {
    super(`Request to ${url} timed out after ${timeoutMs} ms`);
    this.url = url;
    this.timeoutMs = timeoutMs;
  }
}

/** The response body was not valid JSON, or not the shape documented. */
export class ResponseShapeError extends HackerNewsError {
  readonly url: string;

  constructor(url: string, detail: string) {
    super(`Unexpected response shape from ${url}: ${detail}`);
    this.url = url;
  }
}
