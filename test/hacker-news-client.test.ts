import assert from "node:assert/strict";
import { test } from "node:test";

import {
  HackerNewsClient,
  HttpError,
  NetworkError,
  ResponseShapeError,
  TimeoutError,
} from "../src/index.ts";

/** Build a fetch stub that records calls and replies from a route map. */
function mockFetch(routes: Record<string, () => Response>) {
  const calls: string[] = [];
  const fetchFn = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    const path = new URL(url).pathname.replace(/^\/v0/, "");
    const handler = routes[path];
    if (!handler) return new Response("not found", { status: 404 });
    return handler();
  }) as typeof fetch;
  return { fetchFn, calls };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("getTopStoryIds returns ids in rank order and honors limit", async () => {
  const { fetchFn, calls } = mockFetch({
    "/topstories.json": () => jsonResponse([101, 102, 103]),
  });
  const client = new HackerNewsClient({ fetchFn });

  assert.deepEqual(await client.getTopStoryIds(), [101, 102, 103]);
  assert.deepEqual(await client.getTopStoryIds(2), [101, 102]);
  assert.equal(calls[0], "https://hacker-news.firebaseio.com/v0/topstories.json");
});

test("getItem returns a typed item and null for a missing item", async () => {
  const { fetchFn } = mockFetch({
    "/item/8863.json": () =>
      jsonResponse({ id: 8863, type: "story", by: "dhouston", time: 1175714200, score: 104 }),
    "/item/1.json": () => jsonResponse(null),
  });
  const client = new HackerNewsClient({ fetchFn });

  const item = await client.getItem(8863);
  assert.equal(item?.by, "dhouston");
  assert.equal(item?.score, 104);
  assert.equal(await client.getItem(1), null);
});

test("getUser URL-encodes the username", async () => {
  const { fetchFn, calls } = mockFetch({
    "/user/a%20b.json": () => jsonResponse({ id: "a b", created: 1, karma: 7 }),
  });
  const client = new HackerNewsClient({ fetchFn });

  const user = await client.getUser("a b");
  assert.equal(user?.karma, 7);
  assert.ok(calls[0]?.endsWith("/user/a%20b.json"));
});

test("getTopStories skips missing, deleted, and dead items", async () => {
  const { fetchFn } = mockFetch({
    "/topstories.json": () => jsonResponse([1, 2, 3, 4]),
    "/item/1.json": () => jsonResponse({ id: 1, type: "story", time: 1, title: "kept" }),
    "/item/2.json": () => jsonResponse(null),
    "/item/3.json": () => jsonResponse({ id: 3, type: "story", time: 1, deleted: true }),
    "/item/4.json": () => jsonResponse({ id: 4, type: "story", time: 1, dead: true }),
  });
  const client = new HackerNewsClient({ fetchFn });

  const stories = await client.getTopStories(4);
  assert.deepEqual(stories.map((story) => story.id), [1]);
});

test("non-2xx responses throw HttpError with status and body snippet", async () => {
  const { fetchFn } = mockFetch({
    "/topstories.json": () => new Response("service overloaded", { status: 503 }),
  });
  const client = new HackerNewsClient({ fetchFn });

  await assert.rejects(client.getTopStoryIds(), (error: unknown) => {
    assert.ok(error instanceof HttpError);
    assert.equal(error.status, 503);
    assert.match(error.bodySnippet, /overloaded/);
    return true;
  });
});

test("transport failures throw NetworkError with the original cause", async () => {
  const cause = new TypeError("fetch failed");
  const fetchFn = (async () => {
    throw cause;
  }) as typeof fetch;
  const client = new HackerNewsClient({ fetchFn });

  await assert.rejects(client.getTopStoryIds(), (error: unknown) => {
    assert.ok(error instanceof NetworkError);
    assert.equal(error.cause, cause);
    return true;
  });
});

test("slow responses throw TimeoutError", async () => {
  const fetchFn = ((_input: string | URL | Request, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () =>
        reject(new DOMException("aborted", "AbortError")),
      );
    })) as typeof fetch;
  const client = new HackerNewsClient({ fetchFn, timeoutMs: 20 });

  await assert.rejects(client.getTopStoryIds(), (error: unknown) => {
    assert.ok(error instanceof TimeoutError);
    assert.equal(error.timeoutMs, 20);
    return true;
  });
});

test("malformed JSON and wrong shapes throw ResponseShapeError", async () => {
  const badJson = new HackerNewsClient({
    fetchFn: mockFetch({ "/topstories.json": () => new Response("<html>oops</html>") }).fetchFn,
  });
  await assert.rejects(badJson.getTopStoryIds(), ResponseShapeError);

  const wrongShape = new HackerNewsClient({
    fetchFn: mockFetch({ "/topstories.json": () => jsonResponse({ ids: [1, 2] }) }).fetchFn,
  });
  await assert.rejects(wrongShape.getTopStoryIds(), ResponseShapeError);

  const wrongItem = new HackerNewsClient({
    fetchFn: mockFetch({ "/item/9.json": () => jsonResponse({ id: "9", type: "story" }) })
      .fetchFn,
  });
  await assert.rejects(wrongItem.getItem(9), ResponseShapeError);
});

test("custom baseUrl is used and trailing slashes are trimmed", async () => {
  const { fetchFn, calls } = mockFetch({
    "/topstories.json": () => jsonResponse([]),
  });
  const client = new HackerNewsClient({ fetchFn, baseUrl: "https://example.test/v0/" });

  await client.getTopStoryIds();
  assert.equal(calls[0], "https://example.test/v0/topstories.json");
});
