import assert from "node:assert/strict";
import { test } from "node:test";
import { MonidClient } from "../src/services/monid.client";
import { toCollectedPosts } from "../src/services/reddit.service";

function buildClient(responses: object[], sentBodies: string[] = []) {
  const fetchImpl = (async (_url: unknown, init?: RequestInit) => {
    if (init?.body) sentBodies.push(String(init.body));
    return new Response(JSON.stringify(responses.shift()), { status: 200 });
  }) as typeof fetch;
  return new MonidClient({ apiKey: "test", fetchImpl, pollIntervalMs: 1 });
}

test("every run is capped at zero cost and polled until done", async () => {
  const sentBodies: string[] = [];
  const client = buildClient(
    [{ runId: "1", status: "RUNNING" }, { runId: "1", status: "COMPLETED", output: { posts: [] } }],
    sentBodies,
  );
  assert.deepEqual(await client.runFree("redditSearch", { query: "x" }), { posts: [] });
  assert.equal(JSON.parse(sentBodies[0]).maxCost, 0);
});

test("a provider 404 means no results", async () => {
  const client = buildClient([{ runId: "1", status: "COMPLETED", providerResponse: { httpStatus: 404 } }]);
  assert.equal(await client.runFree("redditSearch", { query: "x" }), null);
  assert.deepEqual(toCollectedPosts(null), []);
});

test("a blocked run raises an error", async () => {
  const client = buildClient([{ runId: "1", status: "BLOCKED", reason: "no funds" }]);
  await assert.rejects(client.runFree("redditSearch", { query: "x" }), /BLOCKED: no funds/);
});

test("missing optional Reddit fields get defaults", () => {
  const [post] = toCollectedPosts({
    posts: [{ id: "a", url: "https://r", text: null, postedAt: "2026-12-01T00:00:00Z" }],
  });
  assert.equal(post.text, "");
  assert.equal(post.likes, 0);
  assert.equal("authorHandle" in post, false);
});
