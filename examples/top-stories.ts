/**
 * Print the current top 5 Hacker News stories.
 * Run with: node examples/top-stories.ts
 * Requires Node 22.6+ for built-in TypeScript support, or compile first.
 */
import { HackerNewsClient, HackerNewsError } from "../src/index.ts";

const client = new HackerNewsClient();

try {
  const stories = await client.getTopStories(5);
  for (const story of stories) {
    console.log(`${story.score ?? 0} points | ${story.title ?? "(untitled)"}`);
    console.log(`  https://news.ycombinator.com/item?id=${story.id}`);
  }
} catch (error) {
  if (error instanceof HackerNewsError) {
    console.error(`Hacker News request failed: ${error.message}`);
    process.exitCode = 1;
  } else {
    throw error;
  }
}
