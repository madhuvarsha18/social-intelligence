import assert from "node:assert/strict";
import { test } from "node:test";
import { buildComparison, type BrandMetrics } from "../src/services/comparison.summary";
import { summariseComplaints, type ComplaintItem } from "../src/services/complaint.summary";
import { toNewsItems } from "../src/services/news.collectors";
import { summariseNews } from "../src/services/news.summary";

const brand = (id: string, positive: number, negative: number, complaints: Record<string, number>): BrandMetrics => ({
  id, name: id, isClient: id === "you", posts: 10, sentiment: { positive, neutral: 10, negative }, complaints,
  eligibleItems: positive + negative + 12, sentimentByPlatform: [], platforms: [], timeline: [], engagement: {},
  evidence: { positive: [], negative: [], complaints: {} },
});

const complaint = (category: ComplaintItem["category"], likes: number): ComplaintItem => ({
  category, platform: "youtube", kind: "comment", text: "t", url: "u", likes, postedAt: new Date(),
});

test("complaints are grouped by theme, biggest first, and unrelated items are left out", () => {
  const summary = summariseComplaints([complaint("wait_time", 1), complaint("wait_time", 5), complaint("quality", 2), complaint("unrelated", 9)]);
  assert.equal(summary.total, 3);
  assert.deepEqual(summary.categories.map((c) => [c.id, c.count, c.share]), [["wait_time", 2, 67], ["quality", 1, 33]]);
  assert.equal(summary.categories[0].examples[0].likes, 5);
});

test("news is newest first with undated last, unrelated hidden, and counted by category", () => {
  const summary = summariseNews([
    { title: "old", url: "1", publisher: "p", snippet: "", publishedAt: new Date("2026-01-01"), category: "launch" },
    { title: "undated", url: "2", publisher: "p", snippet: "", category: "event" },
    { title: "new", url: "3", publisher: "p", snippet: "", publishedAt: new Date("2026-11-01"), category: "launch" },
    { title: "other org", url: "4", publisher: "p", snippet: "", category: "unrelated" },
  ]);
  assert.deepEqual(summary.items.map((item) => item.title), ["new", "old", "undated"]);
  assert.deepEqual(summary.categories.map((c) => [c.id, c.count]), [["launch", 2], ["event", 1]]);
});

test("news results keep readable dates and drop unreadable ones", () => {
  const [a, b] = toNewsItems({ results: [{ title: "A", url: "u1", date: "Jun 16, 2026" }, { title: "B", url: "u2", date: "soon" }] });
  assert.equal(a.publishedAt?.getUTCFullYear(), 2026);
  assert.equal(b.publishedAt, undefined);
  assert.deepEqual(toNewsItems(null), []);
});

test("gap analysis compares you with the competitor average", () => {
  const result = buildComparison(
    brand("you", 5, 20, { staff_behaviour: 8, wait_time: 2 }),
    [brand("a", 30, 15, { wait_time: 8, staff_behaviour: 1 }), brand("b", 30, 15, { wait_time: 8 })],
  );
  const row = (metric: string) => result.gaps.sentiment.find((r) => r.metric === metric)!;
  assert.equal(row("Positive public sentiment").verdict, "behind");
  assert.equal(row("Negative public sentiment").verdict, "behind");
  assert.equal(row("Positive public sentiment").sample.peerCount, 2);
  assert.equal(result.gaps.complaints.find(({ id }) => id === "staff_behaviour")?.verdict, "worse");
  assert.equal(result.hasEnoughData, true);
});

test("too little data gives no verdict instead of a guess", () => {
  const sparse = (id: string) => ({ ...brand(id, 1, 1, {}), sentiment: { positive: 1, neutral: 0, negative: 1 } });
  const result = buildComparison(sparse("you"), [sparse("a")]);
  assert.equal(result.gaps.sentiment[0].verdict, "unknown");
  assert.deepEqual(result.gaps.complaints, []);
});
