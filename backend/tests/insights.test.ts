import assert from "node:assert/strict";
import { test } from "node:test";
import { buildTimeline, findFrequentTerms, type InsightPost } from "../src/services/insights.service";

const post = (title: string, postedAt: string): InsightPost => ({
  platform: "reddit", title, text: "", community: "", likes: 0, comments: 0, postedAt: new Date(postedAt),
});

test("timeline buckets recent months and counts older posts separately", () => {
  const timeline = buildTimeline([post("a", "2026-12-01"), post("b", "2020-01-01"), post("c", "1970-01-01")], new Date("2026-12-09"));
  assert.equal(timeline.months.length, 12);
  assert.equal(timeline.months[0].month, "2026-01");
  assert.equal(timeline.months[11].reddit, 1);
  assert.equal(timeline.olderCount, 1);
  assert.equal(timeline.undatedCount, 1);
});

test("terms skip the searched name, common words and redaction placeholders", () => {
  const posts = [post("Acme billing delay [user]", "2026-12-01"), post("The billing at Acme [user]", "2026-12-02")];
  assert.deepEqual(findFrequentTerms(posts, "Acme"), [{ label: "billing", count: 2 }]);
});
