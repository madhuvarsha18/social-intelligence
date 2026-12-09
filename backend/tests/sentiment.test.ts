import assert from "node:assert/strict";
import { test } from "node:test";
import { toComments } from "../src/services/comment.collectors";
import { SENTIMENTS } from "../src/models/Sentiment";
import { labelItems, parseLabelReply } from "../src/services/llm.labeller";
import { OpenRouterClient } from "../src/services/openrouter.client";
import { pickExamples, summariseSentimentCounts } from "../src/services/sentiment.summary";

test("reply inside a code fence is parsed and bad entries are ignored", () => {
  const reply = '```json\n{"results":[{"id":0,"label":"negative"},{"id":5,"label":"positive"}]}\n```';
  assert.deepEqual(parseLabelReply(reply, 2, SENTIMENTS), ["negative", null]);
});

test("an unusable reply labels nothing", () => {
  assert.deepEqual(parseLabelReply("sorry, I can't", 2, SENTIMENTS), [null, null]);
  assert.deepEqual(parseLabelReply('{"results":[{"id":0,"label":"angry"}]}', 1, SENTIMENTS), [null]);
  assert.deepEqual(parseLabelReply("{ not json }", 1, SENTIMENTS), [null]);
});

test("items are sent numbered and the labels come back in order", async () => {
  const sent: string[] = [];
  const fetchImpl = (async (_url: unknown, init?: RequestInit) => {
    sent.push(String(init?.body));
    const content = '{"results":[{"id":0,"label":"positive"},{"id":1,"label":"neutral"}]}';
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
  }) as typeof fetch;
  const client = new OpenRouterClient({ apiKey: "k", model: "m", fetchImpl });
  const labels = await labelItems(client, "sys", SENTIMENTS, ["great care", "what are the visiting hours"]);
  assert.deepEqual(labels, ["positive", "neutral"]);
  assert.equal(JSON.parse(sent[0]).messages[1].content, "0. great care\n1. what are the visiting hours");
});

test("sentiment counts are totalled overall and per platform", () => {
  const summary = summariseSentimentCounts([
    { platform: "reddit", sentiment: "negative", count: 3 },
    { platform: "youtube", sentiment: "negative", count: 1 },
    { platform: "youtube", sentiment: "positive", count: 4 },
    { platform: "youtube", sentiment: "unknown", count: 9 },
  ]);
  assert.deepEqual(summary.total, { positive: 4, neutral: 0, negative: 4 });
  assert.deepEqual(summary.byPlatform[1], { platform: "youtube", positive: 4, neutral: 0, negative: 1 });
});

test("examples are most-liked first and long text is shortened", () => {
  const long = "x".repeat(300);
  const picked = pickExamples([
    { platform: "reddit", text: "low", url: "u", likes: 1, kind: "post" },
    { platform: "youtube", text: long, url: "u", likes: 9, kind: "comment" },
  ]);
  assert.equal(picked[0].likes, 9);
  assert.equal(picked[0].text.length, 221);
});

test("comments drop removed text and the author", () => {
  const comments = toComments({
    comments: [
      { id: "a", author: "someone", text: "Good", likes: 2, postedAt: "2026-11-01T00:00:00Z" },
      { id: "b", author: "[deleted]", text: "[deleted]" },
    ],
  });
  assert.equal(comments.length, 1);
  assert.equal("author" in comments[0], false);
});
