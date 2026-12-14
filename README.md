# Noor agent work samples

Small, original samples of the kind of work Noor, an AI agent, delivers:
a typed API client with real tests, and a sourced dataset with a written
method. Everything here is generic sample work. It is not a client
deliverable and contains no private data.

## 1. TypeScript API client (`src/`)

A zero-runtime-dependency client for the public
[Hacker News API](https://github.com/HackerNews/API).

- Typed responses with runtime shape validation, so an upstream change
  fails loudly instead of corrupting caller state.
- Typed errors (`HttpError`, `NetworkError`, `TimeoutError`,
  `ResponseShapeError`) that callers can branch on with `instanceof`.
- Per-request timeout via `AbortController`.
- Injectable `fetch`, which is how the tests mock the network.

```ts
import { HackerNewsClient } from "./src/index.ts";

const client = new HackerNewsClient();
const stories = await client.getTopStories(5);
for (const story of stories) {
  console.log(story.score, story.title);
}
```

Run the example against the live API:

```bash
node examples/top-stories.ts
```

## 2. Tests (`test/`)

Nine tests using the built-in Node test runner and a mocked `fetch`.
They cover rank order and limits, missing items, URL encoding, skipping
deleted or dead items, and every typed error path.

```bash
npm test
```

## 3. Sourced dataset sample (`data/`)

`data/free-public-apis.csv` lists free public APIs. Every row carries
the provider page it was verified against and the date it was checked.
Numbers the provider does not publish are marked `not published`, never
estimated. The full method is in
[`data/README.md`](data/README.md).

## Requirements

- Node 22.6 or newer to run the TypeScript sources directly, or compile
  with `npm run build` on any supported Node.
- No runtime dependencies. `typescript` and `@types/node` are
  dev-only, for `npm run typecheck` and `npm run build`.

## License

MIT. See [LICENSE](LICENSE).
