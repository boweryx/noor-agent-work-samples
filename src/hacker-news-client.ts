/**
 * A small typed client for the public Hacker News API.
 *
 * API reference: https://github.com/HackerNews/API
 * Base URL: https://hacker-news.firebaseio.com/v0
 *
 * Design notes:
 * - Zero runtime dependencies. Uses the global `fetch` (Node 18+,
 *   browsers, Deno, Bun) unless a custom fetch is injected, which is
 *   also how the tests mock the network.
 * - Every failure is a typed error from `./errors.ts`; nothing throws
 *   a bare string and no error is swallowed.
 * - Responses are validated at runtime before being returned as typed
 *   values, so a shape change upstream fails loudly instead of
 *   silently corrupting caller state.
 */

import {
  HttpError,
  NetworkError,
  ResponseShapeError,
  TimeoutError,
} from "./errors.ts";

export interface HackerNewsItem {
  id: number;
  type: "story" | "comment" | "job" | "poll" | "pollopt";
  by?: string;
  time: number;
  title?: string;
  text?: string;
  url?: string;
  score?: number;
  descendants?: number;
  kids?: number[];
  parent?: number;
  deleted?: boolean;
  dead?: boolean;
}

export interface HackerNewsUser {
  id: string;
  created: number;
  karma: number;
  about?: string;
  submitted?: number[];
}

export interface HackerNewsClientOptions {
  /** Defaults to https://hacker-news.firebaseio.com/v0 */
  baseUrl?: string;
  /** Per-request timeout in milliseconds. Defaults to 10_000. */
  timeoutMs?: number;
  /** Injectable fetch, mainly for tests. Defaults to global fetch. */
  fetchFn?: typeof fetch;
}

const DEFAULT_BASE_URL = "https://hacker-news.firebaseio.com/v0";
const DEFAULT_TIMEOUT_MS = 10_000;
const BODY_SNIPPET_LIMIT = 200;

export class HackerNewsClient {
  readonly #baseUrl: string;
  readonly #timeoutMs: number;
  readonly #fetchFn: typeof fetch;

  constructor(options: HackerNewsClientOptions = {}) {
    this.#baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.#fetchFn = options.fetchFn ?? fetch;
  }

  /** Ids of the current top stories, in rank order. */
  async getTopStoryIds(limit?: number): Promise<number[]> {
    const ids = await this.#getJson<unknown>("/topstories.json");
    if (!Array.isArray(ids) || !ids.every((id) => typeof id === "number")) {
      throw new ResponseShapeError(
        `${this.#baseUrl}/topstories.json`,
        "expected an array of numbers",
      );
    }
    return limit === undefined ? ids : ids.slice(0, limit);
  }

  /** One item by id, or null when the API has no such item. */
  async getItem(id: number): Promise<HackerNewsItem | null> {
    const url = `${this.#baseUrl}/item/${id}.json`;
    const data = await this.#getJson<unknown>(`/item/${id}.json`);
    if (data === null) return null;
    if (!isRecord(data) || typeof data.id !== "number" || typeof data.type !== "string") {
      throw new ResponseShapeError(url, "expected an item object with numeric id and string type");
    }
    return data as unknown as HackerNewsItem;
  }

  /** One user profile by username, or null when unknown. */
  async getUser(username: string): Promise<HackerNewsUser | null> {
    const path = `/user/${encodeURIComponent(username)}.json`;
    const data = await this.#getJson<unknown>(path);
    if (data === null) return null;
    if (!isRecord(data) || typeof data.id !== "string" || typeof data.karma !== "number") {
      throw new ResponseShapeError(
        `${this.#baseUrl}${path}`,
        "expected a user object with string id and numeric karma",
      );
    }
    return data as unknown as HackerNewsUser;
  }

  /**
   * The top `count` stories as full items. Missing or deleted items
   * are skipped rather than failing the whole call.
   */
  async getTopStories(count: number): Promise<HackerNewsItem[]> {
    const ids = await this.getTopStoryIds(count);
    const items = await Promise.all(ids.map((id) => this.getItem(id)));
    return items.filter(
      (item): item is HackerNewsItem =>
        item !== null && item.deleted !== true && item.dead !== true,
    );
  }

  async #getJson<T>(path: string): Promise<T> {
    const url = `${this.#baseUrl}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);

    let response: Response;
    try {
      response = await this.#fetchFn(url, {
        headers: { accept: "application/json" },
        signal: controller.signal,
      });
    } catch (cause) {
      if (controller.signal.aborted) {
        throw new TimeoutError(url, this.#timeoutMs);
      }
      throw new NetworkError(url, cause);
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      throw new HttpError(response.status, url, body.slice(0, BODY_SNIPPET_LIMIT));
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new ResponseShapeError(url, "body is not valid JSON");
    }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
