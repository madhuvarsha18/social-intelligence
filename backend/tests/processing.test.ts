import assert from "node:assert/strict";
import { test } from "node:test";
import { redactText } from "../src/services/processing.service";
import { toVideoPosts } from "../src/services/youtube.service";

test("contact details and user mentions are removed", () => {
  const cleaned = redactText("Ask @john or u/jane, mail a.b@x.co.in or call +91 98765 43210");
  assert.equal(cleaned, "Ask [user] or [user], mail [email] or call [phone]");
});

test("ordinary numbers and years are kept", () => {
  assert.equal(redactText("Opened in 2019 with 450 beds"), "Opened in 2019 with 450 beds");
});

test("YouTube videos map to posts without the channel or author", () => {
  const [post] = toVideoPosts({
    videos: [{ id: "v1", url: "https://y", title: "T", views: 5, postedAt: "2026-11-01T00:00:00Z", author: { handle: "x" } }],
  });
  assert.equal(post.views, 5);
  assert.equal("authorHandle" in post, false);
});
